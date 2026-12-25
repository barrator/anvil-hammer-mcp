/**
 * Safe writes (stage B). Every path follows the same order:
 *   read current state → resolve world → check access level → validate →
 *   check references → check conflicts → (dry run stops here) → back up →
 *   write → read back and compare.
 */
import { type Json, WorldAnvilApiError } from "../api/client.js";
import type { AccessLevel } from "../config/access.js";
import { RESPONSE_FLAGS } from "../output/compact.js";
import { REGISTRY, getType, scopeOf } from "../registry/index.js";
import type { TypeDef } from "../registry/types.js";
import { refId } from "../resolver.js";
import { type SessionState, normalizeUpdateDate } from "../session.js";
import { type ToolContext, ToolError, currentTool, notFound } from "../tools/context.js";
import { resolveAuthor } from "./author.js";
import { type Backup, BackupError } from "./backups.js";
import type { WriteCap } from "./cap.js";
import { type Approval, requireApproval, risksOf } from "./risk.js";
import {
  type ChangeJournal,
  type JournalAction,
  type JournalEntry,
  fieldChanges,
} from "./journal.js";
import {
  type TextOptions,
  mentionTargetType,
  newMentions,
  prepareText,
  removeSidebarLines,
} from "./text.js";
import { learnFrom, resolveInternalNames } from "../ids/resolve.js";
import {
  type Comparison,
  ValidationError,
  applyCreateDefaults,
  compareReadBack,
  isTextField,
  knownFields,
  outgoingLinks,
  referencesIn,
  restoreBody,
  sameValue,
  validateFields,
} from "./fields.js";

export interface WriteContext extends ToolContext {
  backups: import("./backups.js").BackupStore;
  /** One line per write sent, whatever its outcome. */
  journal: ChangeJournal;
  /** Single writes per rolling hour, shared by every session. */
  writeCap: WriteCap;
  /** Writes of batches confirmed by their dry run, per rolling hour: a budget of its own. */
  batchCap: WriteCap;
  /** Operations in one batch, at most (WA_BATCH_MAX_OPERATIONS). */
  batchMaxOperations: number;
  /** Ask the user through elicitation before a batch or a delete, when the client offers it. */
  confirmWithUser: "auto" | "off";
  confirmTimeoutMs: number;
  enableDelete: boolean;
}

/** A write made as one operation of a batch: counted in the batch budget, journaled with the batch. */
export interface BatchRef {
  batch: string;
  /** 1-based rank of the operation in the batch. */
  op: number;
}

export interface PlannedCall {
  method: "PUT" | "PATCH" | "DELETE";
  route: string;
  query: Record<string, string>;
  body?: Json;
}

export interface WriteOutcome {
  action: "created" | "updated" | "restored" | "recreated" | "deleted" | "dry_run";
  type: string;
  id?: string;
  worldId: string;
  planned: PlannedCall;
  warnings: string[];
  defaultsApplied: string[];
  comparison?: Comparison;
  /** Read-back element (untrusted world content). */
  after?: Json;
  backup?: Backup;
  extra?: Json;
  /** Created from a model article: its ID and the fields copied from it. */
  copied?: { from: string; fields: string[] };
  /** Risky fields in what is sent, with what may happen; the user was asked before they were sent. */
  risks: string[];
}

const WRITE_LEVELS: AccessLevel[] = ["full_edit", "edit_only"];

/** Not found for blocked worlds; explicit refusal for read_only and others. */
function assertCanWrite(
  ctx: WriteContext,
  worldId: string,
  type: string,
  id: string,
  verb: "write" | "delete",
) {
  const level = ctx.access.levelFor(worldId);
  if (level === "blocked") throw notFound(type, id);
  if (verb === "delete") {
    if (level !== "full_edit") {
      throw new ToolError(
        `Refused: deleting requires a full_edit world; this element's world is ${level}.`,
      );
    }
    return;
  }
  if (!WRITE_LEVELS.includes(level)) {
    throw new ToolError(
      `Refused: this element's world is ${level}; writes need full_edit or edit_only.`,
    );
  }
}

/** Refuse writes to types this server keeps read-only, with the reason. */
function assertWritableType(def: TypeDef, verb: "create" | "update" | "delete") {
  const scope = scopeOf(def);
  if (scope === "account")
    throw new ToolError(
      `Refused: ${def.name} is data of your account, not of a world; this server keeps it read-only.`,
    );
  if (scope === "catalog")
    throw new ToolError(`Refused: ${def.name} is a shared World Anvil list; it is read-only here.`);
  if (def.verbs.length === 0)
    throw new ToolError(
      `Refused: World Anvil has no route for ${def.name}; it can only be read inside its parent.`,
    );
  const reason = def.refusals?.[verb];
  if (!def.verbs.includes(verb) && reason) throw new ToolError(`Refused: ${reason}`);
  if (!def.verbs.includes(verb))
    throw new ToolError(
      verb === "create" && def.name === "image"
        ? "Refused: images cannot be created through the API (no upload); upload them on the site."
        : `Refused: ${def.name} cannot be ${verb === "create" ? "created" : verb === "update" ? "updated" : "deleted"}.`,
    );
}

/**
 * An account or catalog element linked from a write (a block's template, a
 * marker's type): it must be readable, and if it names a world, that world.
 */
async function checkSharedReference(
  ctx: WriteContext,
  field: string,
  type: string,
  id: string,
  worldId: string,
) {
  const def = getType(type);
  let el: Json | undefined;
  try {
    el = await ctx.client.request<Json>("GET", def.path, {
      id,
      granularity: def.defaultGranularity,
    });
  } catch (err) {
    if (!(err instanceof WorldAnvilApiError && err.kind === "not_found")) throw err;
  }
  const named = el ? refId(el.world) : undefined;
  if (!el || (named !== undefined && named !== worldId)) {
    throw new ToolError(
      `Refused: field "${field}" links to ${type} "${id}", which is not readable (or belongs to another world). Nothing was sent.`,
    );
  }
}

export async function readCurrent(
  ctx: WriteContext,
  def: TypeDef,
  id: string,
): Promise<Json | undefined> {
  try {
    return await ctx.client.request<Json>("GET", def.path, {
      id,
      granularity: def.backupGranularity,
    });
  } catch (err) {
    if (err instanceof WorldAnvilApiError && err.kind === "not_found") return undefined;
    throw err;
  }
}

async function worldOf(
  ctx: WriteContext,
  state: SessionState,
  def: TypeDef,
  id: string,
  element: Json,
): Promise<string> {
  const world = await ctx.resolver.resolve(state, def.name, id, {
    element,
    granularity: def.backupGranularity,
  });
  if (!world) {
    throw new ToolError(
      `Refused: could not determine which world ${def.name} "${id}" belongs to, so access cannot be checked.`,
    );
  }
  return world;
}

/** Every referenced element must belong to the target world. */
async function checkReferences(
  ctx: WriteContext,
  state: SessionState,
  def: TypeDef,
  body: Json,
  worldId: string,
  template?: string,
  current?: Json,
) {
  // Mentions added to text fields must point to the same world (each target read once per session).
  for (const m of newMentions(def, template, body, current)) {
    const type = mentionTargetType(m.type);
    if (!type) {
      throw new ToolError(
        `Refused: the mention of ${m.type} "${m.id}" in "${m.field}" cannot be checked against the world (unknown type). Nothing was sent.`,
      );
    }
    const w = await ctx.resolver.resolve(state, type, m.id);
    if (w !== worldId) {
      throw new ToolError(
        `Refused: "${m.field}" mentions ${m.type} "${m.id}", which is not in the same world (or not accessible). Nothing was sent.`,
      );
    }
  }
  for (const ref of referencesIn(def, body, template)) {
    if (ref.unsupported) {
      throw new ToolError(
        `Refused: field "${ref.field}" links to "${ref.id}", but ${ref.unsupported}. Nothing was sent.`,
      );
    }
    if (ref.type === "user") continue; // a member of the world, checked by resolveAuthor
    const target = ref.type ? REGISTRY[ref.type] : undefined;
    if (target && scopeOf(target) !== "world") {
      await checkSharedReference(ctx, ref.field, target.name, ref.id, worldId);
      continue;
    }
    const w = ref.type ? await ctx.resolver.resolve(state, ref.type, ref.id) : undefined;
    if (w !== worldId) {
      throw new ToolError(
        `Refused: field "${ref.field}" links to ${ref.type} "${ref.id}", which is not in the same world (or not accessible). Nothing was sent.`,
      );
    }
  }
}

/**
 * Refuse if the element changed since this session last read it (or since
 * expected_update_date). Elements without an updateDate (seen live on
 * subscriber groups) are compared by content instead: every field seen at the
 * last read must still have the same value.
 */
function checkConflict(
  state: SessionState,
  type: string,
  id: string,
  current: Json,
  expected?: string,
  /** Content seen by a batch's dry run, for elements without updateDate (instead of the session's last read). */
  baselineContent?: Json,
) {
  const now = normalizeUpdateDate(current.updateDate);
  if (now === undefined) {
    if (expected !== undefined) {
      throw new ToolError(
        `Refused: ${type} "${id}" has no updateDate, so expected_update_date cannot be checked. Read it again with wa_get, then retry without it.`,
      );
    }
    const seen = baselineContent ?? state.lastContent(type, id);
    if (!seen) {
      throw new ToolError(
        `Refused: ${type} "${id}" has not been read in this session. Read it first with wa_get, then retry.`,
      );
    }
    const changed = Object.keys(seen).filter(
      (k) => !RESPONSE_FLAGS.has(k) && k in current && !sameValue(seen[k], current[k]),
    );
    if (changed.length) {
      throw new ToolError(
        `Refused: ${type} "${id}" was changed by someone else since you last read it (changed: ${changed.join(", ")}). ` +
          "Read it again with wa_get, check the changes, then retry.",
      );
    }
    return;
  }
  const reference =
    expected !== undefined
      ? normalizeUpdateDate(expected)
      : state.lastUpdateDate(type, id)?.updateDate;
  if (reference === undefined) {
    throw new ToolError(
      `Refused: ${type} "${id}" has not been read in this session. Read it first with wa_get, then retry.`,
    );
  }
  if (now !== reference) {
    throw new ToolError(
      `Refused: ${type} "${id}" was changed by someone else since you last read it ` +
        `(last read: ${reference}; now: ${now}). Read it again with wa_get, check the changes, then retry.`,
    );
  }
}

function takeBackup(
  ctx: WriteContext,
  def: TypeDef,
  id: string,
  worldId: string,
  reason: Backup["reason"],
  element: Json,
): Backup {
  try {
    return ctx.backups.save(
      { type: def.name, id, worldId, reason, granularity: def.backupGranularity },
      element,
    );
  } catch (err) {
    const msg = err instanceof BackupError ? err.message : String(err);
    throw new ToolError(`Refused: ${msg} Nothing was written.`);
  }
}

async function readBack(
  ctx: WriteContext,
  state: SessionState,
  def: TypeDef,
  id: string,
  worldId: string,
): Promise<Json> {
  const after = await ctx.client.request<Json>("GET", def.path, {
    id,
    granularity: def.backupGranularity,
  });
  state.rememberRead(def.name, id, after);
  state.worlds.set(`${def.name}:${id}`, worldId);
  learnFrom(ctx.ids, def.name, after);
  ctx.search.afterWrite(def.name, worldId, after);
  return after;
}

/** Fields passed through `links` must be link fields (checked after access, so nothing leaks). */
function checkLinkFields(def: TypeDef, template: string | undefined, names: string[] | undefined) {
  if (!names?.length) return;
  const known = knownFields(def, template);
  for (const n of names) {
    const f = known[n];
    if (f && (f.kind === "ref" || f.kind === "refs") && f.writable !== false) continue;
    const linkable = Object.entries(known)
      .filter(([, d]) => (d.kind === "ref" || d.kind === "refs") && d.writable !== false)
      .map(([k]) => k)
      .sort();
    throw new ToolError(
      `"${n}" is not a link field for ${template ?? def.name}. Nothing was sent. Link fields: ${linkable.join(", ")}.`,
    );
  }
}

function asToolError(err: unknown): never {
  if (err instanceof ValidationError) throw new ToolError(err.message);
  throw err;
}

/** What the journal keeps of an error: its kind, never its message. */
const errorKind = (err: unknown) => (err instanceof WorldAnvilApiError ? err.kind : "unexpected");

/**
 * Before anything is backed up or sent: the write cap, and a journal that can
 * be appended to (every write sent is journaled). Neither counts the write.
 */
function preflight(ctx: WriteContext, via?: BatchRef) {
  (via ? ctx.batchCap : ctx.writeCap).check();
  assertJournalWritable(ctx);
}

/** Every write is journaled: refuse when today's journal file cannot be opened for appending. */
export function assertJournalWritable(ctx: WriteContext) {
  const reason = ctx.journal.cannotWrite();
  if (reason)
    throw new ToolError(
      `Refused: the change journal cannot be written in the logs folder (WA_LOG_DIR): ${reason}. ` +
        "Every write is journaled, so nothing was sent. Fix the folder, then retry.",
    );
}

/**
 * Count one write against the hourly cap, right before it is sent (nothing is
 * awaited in between), and return what journals its outcome. Every write sent
 * gets exactly one journal line, whatever happens next.
 */
function startWrite(
  ctx: WriteContext,
  warnings: string[],
  draft: {
    action: JournalAction;
    type: string;
    world: string;
    id?: string;
    backup?: Backup;
    sent?: Json;
    before?: Json;
    via?: BatchRef;
  },
) {
  (draft.via ? ctx.batchCap : ctx.writeCap).take();
  const write = (e: Pick<JournalEntry, "result"> & Partial<JournalEntry>) => {
    const ok = ctx.journal.record({
      tool: currentTool(),
      ...(draft.via ? { batch: draft.via.batch, op: draft.via.op } : {}),
      action: draft.action,
      type: draft.type,
      ...(draft.id ? { id: draft.id } : {}),
      world: draft.world,
      ...(draft.backup ? { backup: draft.backup.backupId } : {}),
      ...e,
    });
    if (!ok)
      warnings.push(
        "WARNING: the change journal could not be written (see the server's log); the write itself was sent.",
      );
  };
  const sentFields = () => (draft.sent ? { fields: fieldChanges(draft.sent, draft.before) } : {});
  return {
    /** World Anvil refused the write, or the call failed. */
    failed(err: unknown) {
      write({ result: "failed", error: errorKind(err), ...sentFields() });
    },
    /** Accepted, but not read back (an error, or an error kind such as "no_id"). */
    unverified(err: unknown, id?: string) {
      write({
        result: "unverified",
        error: typeof err === "string" ? err : errorKind(err),
        ...(id ? { id } : {}),
        ...sentFields(),
      });
    },
    /** Accepted, and read back when `after` is given. */
    done(id?: string, after?: Json, comparison?: Comparison) {
      write({
        result: "ok",
        ...(id ? { id } : {}),
        ...(draft.sent ? { fields: fieldChanges(draft.sent, draft.before, after) } : {}),
        ...(comparison?.ignored.length ? { ignored: comparison.ignored } : {}),
        ...(comparison?.different.length ? { different: comparison.different } : {}),
      });
    },
  };
}

/**
 * The new text of each field that loses sidebar lines (`--Key::Value--`),
 * computed from the element as it is now. A field given another change too,
 * or a key not found, refuses the write.
 */
function sidebarRemovals(
  def: TypeDef,
  template: string | undefined,
  current: Json,
  body: Json,
  removals: Record<string, string[]>,
  append: Record<string, string> | undefined,
): Json {
  const out: Json = {};
  for (const [field, keys] of Object.entries(removals)) {
    if (!isTextField(def, template, field))
      throw new ToolError(
        `Refused: "${field}" is not a text field of ${template ?? def.name}, so it has no sidebar lines. Nothing was sent.`,
      );
    if (field in body || append?.[field] !== undefined)
      throw new ToolError(
        `Refused: "${field}" is both changed and given sidebar lines to remove; do one, then the other. Nothing was sent.`,
      );
    const r = removeSidebarLines(typeof current[field] === "string" ? current[field] : "", keys);
    if (r.missing.length)
      throw new ToolError(
        `Refused: "${field}" has no sidebar line for ${r.missing.map((k) => `"${k}"`).join(", ")} (a line --Key::Value-- alone on its line). Nothing was sent.`,
      );
    out[field] = r.text;
  }
  return out;
}

/** The read-back refused after the element was given an author that locks the owner out: expected, said plainly. */
const LOCKED_OUT =
  "World Anvil accepted the write and now refuses this account any access to the element: only its new author can open it. It could not be read back.";
function lockedOut(err: unknown, def: TypeDef, template: string | undefined, sent: Json): boolean {
  const known = knownFields(def, template);
  return (
    err instanceof WorldAnvilApiError &&
    err.kind === "forbidden" &&
    Object.keys(sent).some((k) => known[k]?.mayLockOwner)
  );
}

// ---------- create ----------

export interface CreateInput {
  type: string;
  body: Json;
  /** Article tools validate template fields strictly. */
  strictTemplates: boolean;
  dryRun: boolean;
  /** Restore of a deleted element: keep the backup's own state instead of defaults. */
  noDefaults?: boolean;
  /** Fields given through `links`: must be link fields of the type/template. */
  linkFields?: string[];
  /** Text fields: Markdown from the tools, raw BBCode from internal callers. Default "bbcode". */
  text?: Omit<TextOptions, "isRestore">;
  /** One operation of a confirmed batch. */
  via?: BatchRef;
  /** Create an article from a model article of the same world: its structure is copied (stage G). */
  model?: { id: string; copyText?: string[] };
  /** How the user approves a risky field (write/risk.ts). */
  approval?: Approval;
}

/** Fields a model article gives a new article, besides its internal types and the texts asked for. */
const MODEL_FIELDS = ["templateType", "category", "subscribergroups", "tags", "icon"] as const;

const isPlaceholder = (v: unknown) => !!v && typeof v === "object" && (v as Json).id === -1;
const asRef = (v: unknown) => {
  const id = v && typeof v === "object" ? (v as Json).id : undefined;
  return id === undefined || id === null || id === -1 || id === "" ? undefined : { id };
};

/**
 * What a model article gives a new one: template, category, subscriber
 * groups, internal types (an organization's type…), tags and icon, and the
 * text fields listed in copyText (raw BBCode). The model must be an article of
 * the new article's world; it is only read. The call's own values win.
 */
async function modelFields(
  ctx: WriteContext,
  state: SessionState,
  model: { id: string; copyText?: string[] },
  body: Json,
): Promise<{ fields: Json; text: Json; names: string[] }> {
  const def = getType("article");
  const target = refId(body.world);
  const el = await readCurrent(ctx, def, model.id);
  if (!el) throw notFound("article", model.id);
  const world = await worldOf(ctx, state, def, model.id, el);
  if (!ctx.access.canRead(world)) throw notFound("article", model.id);
  // Like any read after its access check, the model teaches its internal types.
  learnFrom(ctx.ids, "article", el);
  if (target !== undefined && world !== target)
    throw new ToolError(
      `Refused: the model article "${model.id}" is in another world; a model must be in the new article's world. Nothing was sent.`,
    );
  const template = typeof el.templateType === "string" ? el.templateType.toLowerCase() : "article";
  const given = typeof body.templateType === "string" ? body.templateType.toLowerCase() : undefined;
  if (given !== undefined && given !== template)
    throw new ToolError(
      `Refused: the model is a ${template} article, and the call asks for template ${given}. Give the model's template, or none. Nothing was sent.`,
    );
  const fields: Json = {};
  for (const k of MODEL_FIELDS) {
    const v = el[k];
    if (v === undefined || v === null || v === "" || isPlaceholder(v)) continue;
    if (k === "category") {
      const r = asRef(v);
      if (r) fields[k] = r;
    } else if (k === "subscribergroups") {
      const list = (Array.isArray(v) ? v : []).map(asRef).filter(Boolean);
      if (list.length) fields[k] = list;
    } else fields[k] = v;
  }
  fields.templateType = template;
  const tpl = def.templates?.[template];
  for (const [k, f] of Object.entries(tpl?.fields ?? {})) {
    if (f.refType !== "internal") continue;
    const r = asRef(el[k]);
    if (r) fields[k] = r;
  }
  const text: Json = {};
  for (const k of model.copyText ?? []) {
    if (!isTextField(def, template, k))
      throw new ToolError(
        `Refused: copy_text lists "${k}", which is not a text field of ${template}. Nothing was sent.`,
      );
    if (body[k] !== undefined)
      throw new ToolError(
        `Refused: "${k}" is both given and listed in copy_text; give one or the other. Nothing was sent.`,
      );
    if (typeof el[k] === "string" && el[k] !== "") text[k] = el[k];
  }
  // The call's own values win over the model's.
  const kept = Object.fromEntries(
    Object.entries(fields).filter(([k]) => k === "templateType" || body[k] === undefined),
  );
  return { fields: kept, text, names: [...Object.keys(kept), ...Object.keys(text)] };
}

export async function createElement(
  ctx: WriteContext,
  state: SessionState,
  input: CreateInput,
): Promise<WriteOutcome> {
  const def = getType(input.type);
  if (def.name === "world")
    throw new ToolError("Refused: worlds cannot be created through this server.");
  assertWritableType(def, "create");

  let fromModel: Awaited<ReturnType<typeof modelFields>> | undefined;
  if (input.model) {
    if (def.name !== "article")
      throw new ToolError(
        "Refused: a model is an article; it can only create an article. Nothing was sent.",
      );
    fromModel = await modelFields(ctx, state, input.model, input.body);
    input = { ...input, body: { ...fromModel.fields, ...input.body } };
  }

  const template =
    typeof input.body.templateType === "string" ? input.body.templateType : undefined;
  let validated;
  // An internal ID given by name (an organization's type…) becomes the learned ID.
  const named = resolveInternalNames(ctx.ids, def, template, input.body);
  try {
    validated = validateFields(def, named.body, {
      template,
      strictTemplates: input.strictTemplates,
    });
  } catch (err) {
    asToolError(err);
  }
  validated.warnings.push(...named.notes);
  const text = prepareText(def, template, validated.body, undefined, {
    textFormat: input.text?.textFormat ?? "bbcode",
  });
  // Texts copied from a model are its BBCode, as it is: never converted.
  let body = { ...text.body, ...(fromModel?.text ?? {}) };
  validated.warnings.push(...text.warnings);

  // Which world? Its own reference, else a parent in the body.
  let worldId = refId(body.world);
  if (!worldId) {
    for (const p of def.parents) {
      const pid = refId(body[p.field]);
      if (!pid) continue;
      worldId = await ctx.resolver.resolve(state, p.type, pid);
      if (worldId) break;
    }
  }
  if (!worldId) {
    throw new ToolError(
      `Refused: say which world the new ${def.name} belongs to ("world": {"id": ...}). Nothing was sent.`,
    );
  }
  assertCanWrite(ctx, worldId, "world", worldId, "write");
  checkLinkFields(def, template, input.linkFields);
  if ("world" in def.fields) body = { ...body, world: { id: worldId } };

  // Fields World Anvil requires on create (spec, or a 422 seen live): refuse before sending.
  if (!input.noDefaults) {
    const missing = Object.entries(knownFields(def, template))
      .filter(([, f]) => f.requiredOnCreate && f.writable !== false)
      .map(([k]) => k)
      .filter((k) => body[k] === undefined || body[k] === null || body[k] === "");
    if (missing.length)
      throw new ToolError(
        `Refused: a new ${def.name} needs ${missing.join(", ")}. Nothing was sent.`,
      );
  }

  const author = await resolveAuthor(ctx, state, def, template, body, worldId);
  body = author.body;
  validated.warnings.push(...author.notes);
  await checkReferences(ctx, state, def, body, worldId, template);

  const withDefaults = input.noDefaults ? { body, applied: [] } : applyCreateDefaults(def, body);
  body = withDefaults.body;
  const planned: PlannedCall = { method: "PUT", route: def.path, query: {}, body };
  const base = {
    type: def.name,
    worldId,
    planned,
    warnings: validated.warnings,
    defaultsApplied: withDefaults.applied,
    risks: risksOf(def, template, body),
    ...(input.model && fromModel
      ? { copied: { from: input.model.id, fields: fromModel.names } }
      : {}),
  };
  if (input.dryRun) return { action: "dry_run", ...base };

  preflight(ctx, input.via);
  // A batch was approved as a whole, with the risks of its operations.
  if (!input.via && base.risks.length) {
    const title = typeof body.title === "string" ? body.title : undefined;
    const what = { type: def.name, title, worldId, risks: base.risks };
    await requireApproval(state, input.approval, planned, what, ctx.now);
    preflight(ctx, input.via);
  }
  const write = startWrite(ctx, base.warnings, {
    action: input.noDefaults ? "recreate" : "create",
    type: def.name,
    world: worldId,
    sent: body,
    via: input.via,
  });
  let created: Json;
  try {
    created = await ctx.client.request<Json>("PUT", def.path, {}, body);
  } catch (err) {
    write.failed(err);
    throw err;
  }
  const id =
    typeof created.id === "string"
      ? created.id
      : typeof created.id === "number"
        ? String(created.id)
        : undefined;
  if (!id) {
    write.unverified("no_id");
    throw new ToolError(
      "World Anvil did not return the new element's ID; check the world before retrying.",
    );
  }
  let after: Json;
  try {
    after = await readBack(ctx, state, def, id, worldId);
  } catch (err) {
    write.unverified(err, id);
    if (lockedOut(err, def, template, body))
      return { action: "created", ...base, id, warnings: [...base.warnings, LOCKED_OUT] };
    throw err;
  }
  const comparison = compareReadBack(body, after);
  write.done(id, after, comparison);
  return { action: "created", ...base, id, after, comparison };
}

// ---------- update ----------

export interface UpdateInput {
  type: string;
  id: string;
  body: Json;
  strictTemplates: boolean;
  dryRun: boolean;
  expectedUpdateDate?: string;
  /** Internal: restore uses the update path with its own backup reason. */
  reason?: "update" | "restore";
  linkFields?: string[];
  /** Text fields: format, append, replace confirmation. Default: raw BBCode, no append. */
  text?: Omit<TextOptions, "isRestore">;
  /** Extra fields computed from the current element, run after the access check. */
  prepare?: (current: Json) => Json;
  /** Sidebar lines to remove, by key, per text field (`--Key::Value--`); the rest is kept byte for byte. */
  removeSidebarLines?: Record<string, string[]>;
  /** The element as a batch's dry run just read it (no second read). */
  current?: Json;
  /** For elements without updateDate: the content a batch's dry run saw (the conflict reference). */
  baselineContent?: Json;
  /** One operation of a confirmed batch. */
  via?: BatchRef;
  /** How the user approves a risky field (write/risk.ts). */
  approval?: Approval;
}

export async function updateElement(
  ctx: WriteContext,
  state: SessionState,
  input: UpdateInput,
): Promise<WriteOutcome> {
  const def = getType(input.type);
  assertWritableType(def, "update");

  const current = input.current ?? (await readCurrent(ctx, def, input.id));
  if (!current) throw notFound(def.name, input.id);
  const worldId =
    def.name === "world" ? input.id : await worldOf(ctx, state, def, input.id, current);
  assertCanWrite(ctx, worldId, def.name, input.id, "write");
  // Fields computed from the current element (e.g. an event's lane), only once access is checked.
  if (input.prepare) input = { ...input, body: { ...input.body, ...input.prepare(current) } };

  const template = typeof current.templateType === "string" ? current.templateType : undefined;
  checkLinkFields(def, template, input.linkFields);
  // Names of internal IDs are resolved, except when restoring (a backup holds IDs).
  const named =
    input.reason === "restore"
      ? { body: input.body, notes: [] }
      : resolveInternalNames(ctx.ids, def, template, input.body);
  let validated;
  try {
    validated = validateFields(def, named.body, {
      template,
      strictTemplates: input.strictTemplates,
    });
  } catch (err) {
    asToolError(err);
  }
  validated.warnings.push(...named.notes);
  const text = prepareText(def, template, { ...validated.body }, current, {
    textFormat: input.text?.textFormat ?? "bbcode",
    replaceFields: input.text?.replaceFields,
    append: input.text?.append,
    isRestore: input.reason === "restore",
  });
  const author = await resolveAuthor(ctx, state, def, template, text.body, worldId, current);
  const body = author.body;
  validated.warnings.push(...text.warnings, ...author.notes);
  if (input.removeSidebarLines)
    Object.assign(
      body,
      sidebarRemovals(def, template, current, body, input.removeSidebarLines, input.text?.append),
    );

  if ("world" in body) {
    const target = refId(body.world);
    if (def.name === "world" || target !== worldId) {
      throw new ToolError(
        "Refused: an element cannot be moved to another world. Nothing was sent.",
      );
    }
    delete body.world;
  }
  if (
    "templateType" in body &&
    String(body.templateType).toLowerCase() !== String(template ?? "").toLowerCase()
  ) {
    throw new ToolError(
      "Refused: changing an article's template is not supported. Nothing was sent.",
    );
  }
  if (Object.keys(body).length === 0)
    throw new ToolError(["Nothing to update: no field to send.", ...author.notes].join(" "));

  checkConflict(
    state,
    def.name,
    input.id,
    current,
    input.expectedUpdateDate,
    input.baselineContent,
  );
  await checkReferences(ctx, state, def, body, worldId, template, current);

  const planned: PlannedCall = { method: "PATCH", route: def.path, query: { id: input.id }, body };
  const base = {
    type: def.name,
    id: input.id,
    worldId,
    planned,
    warnings: validated.warnings,
    defaultsApplied: [],
    risks: risksOf(def, template, body),
  };
  if (input.dryRun) return { action: "dry_run", ...base };

  // Over the cap, or no journal: refuse before the backup. The count is taken right before sending.
  preflight(ctx, input.via);
  if (!input.via && base.risks.length) {
    const title = typeof current.title === "string" ? current.title : undefined;
    const what = { type: def.name, id: input.id, title, worldId, risks: base.risks };
    await requireApproval(state, input.approval, planned, what, ctx.now);
    preflight(ctx, input.via);
  }
  const backup = takeBackup(ctx, def, input.id, worldId, input.reason ?? "update", current);
  const write = startWrite(ctx, base.warnings, {
    action: input.reason === "restore" ? "restore" : "update",
    type: def.name,
    id: input.id,
    world: worldId,
    backup,
    sent: body,
    before: current,
    via: input.via,
  });
  try {
    await ctx.client.request<Json>("PATCH", def.path, { id: input.id }, body);
  } catch (err) {
    write.failed(err);
    throw err;
  }
  let after: Json;
  try {
    after = await readBack(ctx, state, def, input.id, worldId);
  } catch (err) {
    write.unverified(err);
    if (lockedOut(err, def, template, body)) {
      state.forget(def.name, input.id);
      return { action: "updated", ...base, backup, warnings: [...base.warnings, LOCKED_OUT] };
    }
    throw err;
  }
  const comparison = compareReadBack(body, after, current);
  write.done(input.id, after, comparison);
  for (const [k, prefix] of Object.entries(text.appendedPrefixes)) {
    const stored = typeof after[k] === "string" ? (after[k] as string) : "";
    if (!stored.startsWith(prefix)) {
      validated.warnings.push(
        `WARNING: the existing text of "${k}" was not kept intact by World Anvil; check it and restore from the backup if needed.`,
      );
    }
  }
  return {
    action: input.reason === "restore" ? "restored" : "updated",
    ...base,
    backup,
    after,
    comparison,
  };
}

// ---------- delete ----------

export async function deleteElement(
  ctx: WriteContext,
  state: SessionState,
  input: {
    type: string;
    id: string;
    expectedUpdateDate?: string;
    dryRun: boolean;
    /** Asks the user (elicitation) once every check passed; throws a ToolError when they do not approve. */
    confirm?: (what: {
      type: string;
      id: string;
      title?: string;
      worldId: string;
    }) => Promise<void>;
  },
): Promise<WriteOutcome> {
  const def = getType(input.type);
  if (!ctx.enableDelete)
    throw new ToolError("Refused: delete is disabled in this server's configuration.");
  if (def.name === "world")
    throw new ToolError("Refused: worlds cannot be deleted through this server.");
  assertWritableType(def, "delete");

  const current = await readCurrent(ctx, def, input.id);
  if (!current) throw notFound(def.name, input.id);
  const worldId = await worldOf(ctx, state, def, input.id, current);
  assertCanWrite(ctx, worldId, def.name, input.id, "delete");
  checkConflict(state, def.name, input.id, current, input.expectedUpdateDate);

  const planned: PlannedCall = { method: "DELETE", route: def.path, query: { id: input.id } };
  const base = {
    type: def.name,
    id: input.id,
    worldId,
    planned,
    warnings: [],
    defaultsApplied: [],
    risks: [],
  };
  if (input.dryRun) return { action: "dry_run", ...base };

  preflight(ctx);
  if (input.confirm) {
    await input.confirm({
      type: def.name,
      id: input.id,
      title: typeof current.title === "string" ? current.title : undefined,
      worldId,
    });
    // The user may have taken a while: check the cap and the journal again.
    preflight(ctx);
  }
  const backup = takeBackup(ctx, def, input.id, worldId, "delete", current);
  const write = startWrite(ctx, base.warnings, {
    action: "delete",
    type: def.name,
    id: input.id,
    world: worldId,
    backup,
  });
  try {
    await ctx.client.request<Json>("DELETE", def.path, { id: input.id });
  } catch (err) {
    write.failed(err);
    throw err;
  }
  write.done(input.id);
  state.forget(def.name, input.id);
  ctx.search.afterDelete(def.name, input.id, worldId);
  return { action: "deleted", ...base, backup };
}

// ---------- restore ----------

/** Cap for scan_links: at ~750 ms per call, 100 articles take about 1.5 minutes. */
export const SCAN_LINKS_MAX_ARTICLES = 100;

export async function restoreElement(
  ctx: WriteContext,
  state: SessionState,
  input: {
    type: string;
    id: string;
    backupId: string;
    dryRun: boolean;
    scanLinks: boolean;
    expectedUpdateDate?: string;
    /** Explicit request to make the element public again when the backup was public. */
    restorePublic?: boolean;
    approval?: Approval;
  },
): Promise<WriteOutcome> {
  const def = getType(input.type);
  let backup: Backup | undefined;
  try {
    backup = ctx.backups.get(def.name, input.id, input.backupId);
  } catch (err) {
    throw new ToolError(err instanceof Error ? err.message : String(err));
  }
  if (!backup || !ctx.access.canRead(backup.worldId)) {
    throw new ToolError(
      `No backup "${input.backupId}" for ${def.name} "${input.id}". Call wa_restore without backup_id to list them.`,
    );
  }
  assertCanWrite(ctx, backup.worldId, def.name, input.id, "write");

  const notes: string[] = [];
  /** Nothing becomes public through a restore unless the call asks for it explicitly. */
  const keepPrivate = (body: Json, publicNow: boolean) => {
    if (body.state === "public" && !publicNow && !input.restorePublic) {
      body.state = "private";
      notes.push(
        "The backup was public; it was restored as PRIVATE. Pass restore_public: true only if the user asks to make it public again.",
      );
    }
  };
  /** An image reference is restored only if the image is readable and in the same world. */
  const checkImages = async (body: Json, images: string[]): Promise<Json> => {
    const dropped: string[] = [];
    for (const field of images) {
      const id = refId(body[field]);
      const w = id ? await ctx.resolver.resolve(state, "image", id) : undefined;
      if (w !== backup.worldId) dropped.push(field);
    }
    if (dropped.length) {
      notes.push(
        `Not restored: ${dropped.join(", ")} (the image is no longer readable or not in the same world).`,
      );
    }
    return Object.fromEntries(Object.entries(body).filter(([k]) => !dropped.includes(k)));
  };

  /** Links to elements since deleted (or moved out of reach) are left out: one must not block the restore. */
  const dropDeadLinks = async (body: Json): Promise<Json> => {
    const tpl = backup.element.templateType;
    const dead = new Map<string, Set<string>>();
    for (const r of referencesIn(def, body, typeof tpl === "string" ? tpl : undefined)) {
      const target = r.type ? REGISTRY[r.type] : undefined;
      if (r.unsupported || !target || scopeOf(target) !== "world" || r.type === "image") continue;
      if ((await ctx.resolver.resolve(state, target.name, r.id)) === backup.worldId) continue;
      dead.set(r.field, (dead.get(r.field) ?? new Set()).add(r.id));
    }
    if (!dead.size) return body;
    const out: Json = {};
    for (const [k, v] of Object.entries(body)) {
      const ids = dead.get(k);
      if (!ids) out[k] = v;
      else if (Array.isArray(v)) out[k] = v.filter((x) => !ids.has(refId(x) ?? ""));
    }
    notes.push(
      `Not restored: ${[...dead].map(([k, ids]) => `${ids.size} link(s) in ${k}`).join(", ")} (the linked elements no longer exist in this world).`,
    );
    return out;
  };

  const current = await readCurrent(ctx, def, input.id);
  // The author decides who may edit: a restore never changes it.
  const oldAuthor = refId(backup.element.author);
  if (
    def.fields.author &&
    def.fields.author.writable !== false &&
    oldAuthor &&
    oldAuthor !== refId(current?.author)
  )
    notes.push(
      current
        ? "Not restored: author. The element keeps its current author; change it explicitly if the user asks."
        : "Not restored: author. The recreated element belongs to your account; set its author explicitly if the user asks.",
    );
  if (current) {
    const restored = restoreBody(def, backup.element, current);
    const { skipped } = restored;
    keepPrivate(restored.body, current.state === "public");
    const body = await dropDeadLinks(await checkImages(restored.body, restored.images));
    if (Object.keys(body).length === 0) {
      throw new ToolError(
        `Nothing to restore: ${def.name} "${input.id}" already matches backup "${input.backupId}".${notes.length ? ` ${notes.join(" ")}` : ""}`,
      );
    }
    const out = await updateElement(ctx, state, {
      type: def.name,
      id: input.id,
      body,
      strictTemplates: false,
      dryRun: input.dryRun,
      expectedUpdateDate: input.expectedUpdateDate,
      reason: "restore",
      approval: input.approval,
    });
    out.warnings.push(...notes);
    if (skipped.length) {
      out.warnings.push(`Not restored (unknown to the registry): ${skipped.join(", ")}.`);
    }
    return { ...out, extra: { restoredFrom: input.backupId } };
  }

  // The element no longer exists: recreate it. World Anvil gives it a new ID.
  const restored = restoreBody(def, backup.element, undefined);
  const { skipped } = restored;
  keepPrivate(restored.body, false);
  const body = await dropDeadLinks(await checkImages(restored.body, restored.images));
  body.world = { id: backup.worldId };
  if (def.name === "article" && typeof backup.element.templateType === "string") {
    body.templateType = backup.element.templateType;
  }
  const out = await createElement(ctx, state, {
    type: def.name,
    body,
    strictTemplates: false,
    dryRun: input.dryRun,
    noDefaults: true,
    approval: input.approval,
  });
  out.warnings.push(...notes);
  if (skipped.length) {
    out.warnings.push(`Not restored (unknown to the registry): ${skipped.join(", ")}.`);
  }

  const extra: Json = {
    restoredFrom: input.backupId,
    oldId: input.id,
    outgoingLinks: outgoingLinks(def, backup.element),
    note: "The element was recreated with a NEW ID. Links elsewhere that pointed to the old ID are broken and must be fixed by hand.",
  };
  if (input.scanLinks && !input.dryRun) {
    extra.incomingLinks = await scanIncomingLinks(ctx, backup.worldId, input.id);
  }
  return { ...out, action: input.dryRun ? "dry_run" : "recreated", extra };
}

/** Slow: reads up to SCAN_LINKS_MAX_ARTICLES articles of the world looking for the old ID. */
async function scanIncomingLinks(ctx: WriteContext, worldId: string, oldId: string): Promise<Json> {
  const { items } = await ctx.client.listAll("world/articles", worldId);
  const ids = items.map((a) => a.id).filter((x): x is string => typeof x === "string");
  const scanned = ids.slice(0, SCAN_LINKS_MAX_ARTICLES);
  const found: Json[] = [];
  for (const id of scanned) {
    const a = await ctx.client.request<Json>("GET", "article", { id, granularity: "2" });
    if (JSON.stringify(a).includes(oldId)) found.push({ id, title: a.title });
  }
  return {
    articlesInWorld: ids.length,
    articlesScanned: scanned.length,
    complete: scanned.length === ids.length,
    articlesMentioningOldId: found,
  };
}

/** Backups of an element the caller may see (never those of a blocked world). */
export function listBackups(ctx: WriteContext, type: string, id: string): Backup[] {
  const def = getType(type);
  try {
    return ctx.backups.list(def.name, id).filter((b) => ctx.access.canRead(b.worldId));
  } catch (err) {
    throw new ToolError(err instanceof Error ? err.message : String(err));
  }
}
