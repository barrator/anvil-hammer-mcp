/**
 * Batch writes (stage G): several create, update and upsert operations on one
 * world, each going through the write service exactly like a single write.
 *
 * Always two calls. The dry run reads every element, checks each operation
 * and returns a confirmation token, valid for this exact list, in this
 * session, once, for a short time. The execution needs that token: each
 * element is checked against what the dry run saw, backed up, written, read
 * back, journaled with the batch's ID. Batch writes have an hourly budget of
 * their own (WA_MAX_BATCH_WRITES_PER_HOUR), checked for the whole batch before
 * its first write, so the cap on single writes is never used up by a batch.
 */
import { createHash, randomBytes } from "node:crypto";
import { type Json, WorldAnvilApiError } from "../api/client.js";
import { templateOf } from "../ids/resolve.js";
import { getType } from "../registry/index.js";
import {
  type PendingBatch,
  type PlannedOp,
  type SessionState,
  normalizeUpdateDate,
} from "../session.js";
import type { Confirm } from "../tools/confirm.js";
import { ToolError, notFound } from "../tools/context.js";
import {
  type BatchOperation,
  type WriteCall,
  createArticleCall,
  createCall,
  secretCall,
  timelineEventCall,
  updateArticleCall,
  updateCall,
} from "../tools/ops.js";
import {
  type WriteContext,
  type WriteOutcome,
  assertJournalWritable,
  createElement,
  readCurrent,
  updateElement,
} from "./service.js";

export const BATCH_TOKEN_TTL_MS = 10 * 60_000;
const SHOWN_VALUE = 300;
const WRITE_LEVELS = new Set(["full_edit", "edit_only"]);

export type OpResult = "would_create" | "would_update" | "done" | "ignored" | "refused" | "not_run";

/** What the report says of one operation (shown inside an untrusted block). */
export interface OpReport {
  op: number;
  operation: string;
  result: OpResult;
  type?: string;
  id?: string;
  title?: string;
  reason?: string;
  /** Dry run: what would be sent, and the current values of those fields. */
  send?: Json;
  before?: Json;
  defaults?: string[];
  /** Created from a model article: the fields copied from it. */
  copied?: string[];
  warnings?: string[];
  /** Execution: read-back comparison and backup. */
  stored?: string[];
  ignoredFields?: string[];
  different?: string[];
  backup?: string;
}

/** JSON with sorted keys: the same list gives the same digest whatever the key order. */
export function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (v && typeof v === "object")
    return `{${Object.keys(v)
      .sort()
      .filter((k) => (v as Json)[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${canonical((v as Json)[k])}`)
      .join(",")}}`;
  return JSON.stringify(v);
}

export const batchDigest = (worldId: string, ops: BatchOperation[]) =>
  createHash("sha256")
    .update(canonical({ world: worldId, ops }))
    .digest("hex");
const tokenKey = (token: string) => createHash("sha256").update(token).digest("hex");
/** The batch's ID in the journal: derived from the token, never the token itself. */
export const batchIdOf = (token: string) => tokenKey(token).slice(0, 12);

/** A value as the report shows it: whole when short, else its length. */
function shown(v: unknown): unknown {
  const t = typeof v === "string" ? v : JSON.stringify(v);
  if (t === undefined || t.length <= SHOWN_VALUE) return v;
  return `(${t.length} characters)`;
}
const shownAll = (o: Json) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, shown(v)]));

function assertWorldWritable(ctx: WriteContext, worldId: string) {
  const level = ctx.access.levelFor(worldId);
  if (level === "blocked") throw notFound("world", worldId);
  if (!WRITE_LEVELS.has(level))
    throw new ToolError(
      `Refused: this world is ${level}; batches need full_edit or edit_only. Nothing was sent.`,
    );
}

/** The element an operation targets, for duplicate checks. */
function targetOf(op: BatchOperation, match?: string): string | undefined {
  switch (op.op) {
    case "update_article":
      return `article:${op.id}`;
    case "update":
      return `${op.type}:${op.id}`;
    case "upsert_secret":
      return op.id ? `secret:${op.id}` : undefined;
    case "upsert_timeline_event":
      return op.id ? `history:${op.id}` : undefined;
    case "upsert_article":
      return match ? `article:${match}` : `new-article:${op.template.toLowerCase()}|${op.title}`;
    default:
      return undefined;
  }
}

/** The write call of an operation. For upsert_article, `match` is the article to update (none: create). */
function callOf(op: BatchOperation, worldId: string, match?: string): WriteCall {
  switch (op.op) {
    case "create_article":
      return createArticleCall(op, worldId);
    case "update_article":
      return updateArticleCall(op);
    case "upsert_article": {
      if (match) return updateArticleCall({ ...op, id: match, title: undefined });
      const given = (["append", "replace_fields", "remove_sidebar_lines"] as const).filter(
        (k) => op[k] !== undefined,
      );
      if (given.length)
        throw new ToolError(
          `Refused: ${given.join(", ")} apply to an existing article, and no ${op.template} titled "${op.title}" exists in this world. Nothing was sent.`,
        );
      return createArticleCall(op, worldId);
    }
    case "create":
      return createCall(op, worldId);
    case "update":
      return updateCall(op);
    case "upsert_secret":
      return secretCall(op, worldId);
    case "upsert_timeline_event":
      return timelineEventCall(op, worldId);
  }
}

/** Articles of the world by template and exact title (list entries carry the template in entityClass). */
async function articlesByTitle(ctx: WriteContext, worldId: string) {
  const { items } = await ctx.client.listAll("world/articles", worldId);
  const map = new Map<string, string[]>();
  for (const it of items) {
    const id = typeof it.id === "string" ? it.id : undefined;
    const title = typeof it.title === "string" ? it.title : undefined;
    if (!id || title === undefined) continue;
    const key = `${templateOf(it) ?? "article"}|${title}`;
    map.set(key, [...(map.get(key) ?? []), id]);
  }
  return map;
}
const templateKey = (t: string) => t.toLowerCase().replace(/\s+/g, "");
const upsertKey = (op: { template: string; title: string }) =>
  `${templateKey(op.template)}|${op.title}`;

const reasonOf = (err: unknown) =>
  err instanceof ToolError || err instanceof WorldAnvilApiError
    ? err.message
    : `Unexpected error: ${err instanceof Error ? err.message : String(err)}`;

// ---------- dry run ----------

export interface DryRunResult {
  worldTitle?: string;
  reports: OpReport[];
  /** Issued only when no operation was refused. */
  token?: string;
  expires?: number;
}

export async function dryRunBatch(
  ctx: WriteContext,
  state: SessionState,
  worldId: string,
  ops: BatchOperation[],
  now: number,
): Promise<DryRunResult> {
  for (const [k, b] of state.batches) if (b.expires <= now) state.batches.delete(k);
  assertWorldWritable(ctx, worldId);
  if (ops.length > ctx.batchMaxOperations)
    throw new ToolError(
      `Refused: ${ops.length} operations; a batch holds at most ${ctx.batchMaxOperations} (WA_BATCH_MAX_OPERATIONS). Split it. Nothing was sent.`,
    );
  let world: Json;
  try {
    world = await ctx.client.request<Json>("GET", "world", { id: worldId, granularity: "0" });
  } catch (err) {
    if (err instanceof WorldAnvilApiError && err.kind === "not_found")
      throw notFound("world", worldId);
    throw err;
  }
  const worldTitle = typeof world.title === "string" ? world.title : undefined;
  const titles = ops.some((o) => o.op === "upsert_article")
    ? await articlesByTitle(ctx, worldId)
    : undefined;

  const reports: OpReport[] = [];
  const plans: PlannedOp[] = [];
  const targets = new Map<string, number>();
  for (const [i, op] of ops.entries()) {
    const n = i + 1;
    const report: OpReport = { op: n, operation: op.op, result: "refused" };
    reports.push(report);
    try {
      let match: string | undefined;
      if (op.op === "upsert_article") {
        report.type = "article";
        report.title = op.title;
        const found = titles?.get(upsertKey(op)) ?? [];
        if (found.length > 1)
          throw new ToolError(
            `Refused: ${found.length} ${op.template} articles are titled "${op.title}" in this world (${found.join(", ")}); use update_article with the ID. Nothing was sent.`,
          );
        match = found[0];
      }
      const target = targetOf(op, match);
      if (target && targets.has(target))
        throw new ToolError(
          `Refused: operation ${targets.get(target)} already targets this element; one operation per element in a batch. Nothing was sent.`,
        );
      if (target) targets.set(target, n);
      const call = callOf(op, worldId, match);
      let plan: PlannedOp;
      try {
        plan = await dryRunOne(ctx, state, worldId, call, report);
      } catch (err) {
        // Nothing would change: not a refusal; the execution sends nothing for it.
        if (!(
          call.kind === "update" &&
          err instanceof ToolError &&
          /^Nothing to update/.test(err.message)
        ))
          throw err;
        Object.assign(report, {
          result: "ignored",
          type: call.input.type,
          id: call.input.id,
          reason: "Nothing to change: the element already holds these values.",
        });
        plan = { kind: "update", type: call.input.type, id: call.input.id, skip: true };
      }
      if (op.op === "upsert_article" && plan.kind === "create")
        plan.upsert = { title: op.title, template: templateKey(op.template) };
      if (op.op === "upsert_article" && match && (op.model_id || op.copy_text))
        (report.warnings ??= []).push(
          "model_id and copy_text apply only when the article is created; this one exists and is updated, so they are ignored.",
        );
      plans.push(plan);
    } catch (err) {
      if (!(err instanceof ToolError || err instanceof WorldAnvilApiError)) throw err;
      report.result = "refused";
      report.reason = err.message;
    }
  }
  if (reports.some((r) => r.result === "refused")) return { worldTitle, reports };
  // Nothing to write at all: no token.
  if (plans.every((p) => p.skip)) return { worldTitle, reports };

  const token = randomBytes(24).toString("base64url");
  const expires = now + BATCH_TOKEN_TTL_MS;
  state.batches.set(tokenKey(token), {
    world: worldId,
    worldTitle,
    digest: batchDigest(worldId, ops),
    expires,
    ops: plans,
  });
  return { worldTitle, reports, token, expires };
}

async function dryRunOne(
  ctx: WriteContext,
  state: SessionState,
  worldId: string,
  call: WriteCall,
  report: OpReport,
): Promise<PlannedOp> {
  let o: WriteOutcome;
  let plan: PlannedOp;
  if (call.kind === "update") {
    const def = getType(call.input.type);
    const current = await readCurrent(ctx, def, call.input.id);
    if (!current) throw notFound(def.name, call.input.id);
    const updateDate = normalizeUpdateDate(current.updateDate);
    // The dry run is the read: the conflict reference is what it sees now.
    o = await updateElement(ctx, state, {
      ...call.input,
      current,
      dryRun: true,
      ...(updateDate !== undefined
        ? { expectedUpdateDate: updateDate }
        : { baselineContent: current }),
    });
    const sent = o.planned.body ?? {};
    report.before = shownAll(
      Object.fromEntries(Object.keys(sent).map((k) => [k, current[k] ?? null])),
    );
    const title = typeof current.title === "string" ? current.title : undefined;
    plan = {
      kind: "update",
      type: def.name,
      id: call.input.id,
      title,
      ...(updateDate !== undefined ? { updateDate } : { content: current }),
      makesPublic: sent.state === "public" && current.state !== "public",
      setsAuthor: sent.author !== undefined,
    };
    Object.assign(report, { result: "would_update", type: def.name, id: call.input.id, title });
  } else {
    o = await createElement(ctx, state, { ...call.input, dryRun: true });
    const sent = o.planned.body ?? {};
    const title = typeof sent.title === "string" ? sent.title : undefined;
    plan = {
      kind: "create",
      type: o.type,
      title,
      makesPublic: sent.state === "public",
      setsAuthor: sent.author !== undefined,
    };
    Object.assign(report, { result: "would_create", type: o.type, title });
    if (o.defaultsApplied.length) report.defaults = o.defaultsApplied;
    if (o.copied) report.copied = o.copied.fields;
  }
  if (o.worldId !== worldId)
    throw new ToolError(
      `Refused: this ${o.type} belongs to world ${o.worldId}, not to the batch's world. Nothing was sent.`,
    );
  report.send = shownAll(o.planned.body ?? {});
  if (o.warnings.length) report.warnings = o.warnings;
  return plan;
}

// ---------- execution ----------

export interface RunResult {
  batchId: string;
  worldTitle?: string;
  reports: OpReport[];
  stopped: boolean;
}

/** The question asked to the user (elicitation): the world, what is created and updated, the titles. */
export function confirmationMessage(worldId: string, pending: PendingBatch): string {
  const count = (kind: PlannedOp["kind"]) => {
    const byType = new Map<string, number>();
    for (const p of pending.ops)
      if (p.kind === kind && !p.skip) byType.set(p.type, (byType.get(p.type) ?? 0) + 1);
    const total = [...byType.values()].reduce((a, b) => a + b, 0);
    return total
      ? `${total} to ${kind} (${[...byType].map(([t, n]) => `${n} ${t}`).join(", ")})`
      : undefined;
  };
  const titles = pending.ops.filter((p) => !p.skip).map((p) => p.title ?? p.id ?? p.type);
  const shownTitles = titles.slice(0, 20).map((t) => (t.length > 80 ? `${t.slice(0, 80)}…` : t));
  const pub = pending.ops.filter((p) => p.makesPublic).length;
  const authors = pending.ops.filter((p) => p.setsAuthor && !p.skip).length;
  const creates = count("create");
  const updates = count("update");
  return [
    `Write to the World Anvil world ${pending.worldTitle ? `"${pending.worldTitle}" ` : ""}(${worldId})?`,
    [creates, updates].filter(Boolean).join("; ") + ".",
    `Titles: ${shownTitles.join("; ")}${titles.length > 20 ? `; and ${titles.length - 20} more` : ""}.`,
    ...(pub ? [`${pub} of them will be made PUBLIC.`] : []),
    ...(authors
      ? [`${authors} of them will be given an author, who may then be able to edit them.`]
      : []),
    ...(creates && !pub ? ["New elements are private and draft."] : []),
    ...(updates ? ["A backup is saved before each update."] : []),
  ].join("\n");
}

export async function runBatch(
  ctx: WriteContext,
  state: SessionState,
  worldId: string,
  ops: BatchOperation[],
  token: string,
  onError: "stop" | "continue",
  now: number,
  confirm?: Confirm,
): Promise<RunResult> {
  // Single use: the token is gone before anything else happens.
  const key = tokenKey(token);
  const pending = state.batches.get(key);
  state.batches.delete(key);
  if (!pending)
    throw new ToolError(
      "Refused: this confirmation token is unknown, already used, or from another session. Run the dry run again (wa_batch without confirm). Nothing was written.",
    );
  if (pending.expires <= now)
    throw new ToolError(
      `Refused: the confirmation token expired (it is valid ${BATCH_TOKEN_TTL_MS / 60_000} minutes). Run the dry run again. Nothing was written.`,
    );
  if (pending.world !== worldId || pending.digest !== batchDigest(worldId, ops))
    throw new ToolError(
      "Refused: the world or the operations differ from the ones the dry run checked; the token is valid only for that exact list, and it is now invalid. Run the dry run again. Nothing was written.",
    );
  assertWorldWritable(ctx, worldId);
  // The whole batch must fit in the budget before its first write, and the journal must be writable.
  ctx.batchCap.checkRoom(pending.ops.filter((p) => !p.skip).length);
  assertJournalWritable(ctx);

  // An upsert that creates: refused if an article with that title and template appeared since.
  const early = new Map<number, string>();
  if (pending.ops.some((p) => p.upsert)) {
    const titles = await articlesByTitle(ctx, worldId);
    for (const [i, p] of pending.ops.entries())
      if (p.upsert && titles.get(`${p.upsert.template}|${p.upsert.title}`)?.length)
        early.set(
          i,
          `Refused: a ${p.upsert.template} titled "${p.upsert.title}" was created since the dry run. Run the dry run again: it will update it. Nothing was sent.`,
        );
  }

  if (confirm) {
    await confirm(confirmationMessage(worldId, pending));
    // The user may have taken a while: the budget and the journal are checked again before the first write.
    ctx.batchCap.checkRoom(pending.ops.filter((p) => !p.skip).length);
    assertJournalWritable(ctx);
  }

  const batchId = batchIdOf(token);
  const reports: OpReport[] = [];
  let stopped = false;
  for (const [i, op] of ops.entries()) {
    const plan = pending.ops[i] as PlannedOp;
    const report: OpReport = {
      op: i + 1,
      operation: op.op,
      result: "not_run",
      type: plan.type,
      ...(plan.id ? { id: plan.id } : {}),
      ...(plan.title ? { title: plan.title } : {}),
    };
    reports.push(report);
    if (stopped) continue;
    if (plan.skip) {
      report.result = "ignored";
      report.reason = "Nothing to change (found by the dry run): nothing was sent.";
      continue;
    }
    const refusal = early.get(i);
    if (refusal) {
      report.result = "refused";
      report.reason = refusal;
      if (onError === "stop") stopped = true;
      continue;
    }
    const via = { batch: batchId, op: i + 1 };
    try {
      const match = op.op === "upsert_article" && plan.kind === "update" ? plan.id : undefined;
      const call = callOf(op, worldId, match);
      const o =
        call.kind === "update"
          ? await updateElement(ctx, state, {
              ...call.input,
              dryRun: false,
              via,
              ...(plan.updateDate !== undefined
                ? { expectedUpdateDate: plan.updateDate }
                : { baselineContent: plan.content }),
            })
          : await createElement(ctx, state, { ...call.input, dryRun: false, via });
      report.result = "done";
      if (o.id) report.id = o.id;
      const c = o.comparison;
      if (c?.stored.length) report.stored = c.stored;
      if (c?.ignored.length) report.ignoredFields = c.ignored;
      if (c?.different.length) report.different = c.different;
      if (o.backup) report.backup = o.backup.backupId;
      if (o.warnings.length) report.warnings = o.warnings;
    } catch (err) {
      const reason = reasonOf(err)
        .replace("since you last read it", "since the batch's dry run")
        .replace(
          "Read it again with wa_get, check the changes, then retry.",
          "Run the dry run again to see the changes.",
        );
      if (err instanceof ToolError && /^Nothing to update/.test(err.message)) {
        report.result = "ignored";
        report.reason = "Nothing to change: the element already holds these values.";
        continue;
      }
      report.result = "refused";
      report.reason = reason;
      // An unexpected error always stops the batch.
      if (onError === "stop" || !(err instanceof ToolError || err instanceof WorldAnvilApiError))
        stopped = true;
    }
  }
  return { batchId, worldTitle: pending.worldTitle, reports, stopped };
}
