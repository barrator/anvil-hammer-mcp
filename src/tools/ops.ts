/**
 * Write operations shared by the single-write tools and wa_batch (stage G):
 * their input shapes, and how each one becomes a call to the write service.
 * A batch operation takes the same parameters as the tool it stands for,
 * without world_id (the batch's), dry_run and expected_update_date (the
 * batch's dry run is the read, and its token the conflict reference).
 */
import { z } from "zod";
import type { Json } from "../api/client.js";
import { TYPE_NAMES, getType } from "../registry/index.js";
import type { CreateInput, UpdateInput } from "../write/service.js";
import { ToolError } from "./context.js";

export const id = (what: string) => z.string().trim().min(1).max(100).describe(`The ${what} ID.`);
export const dryRun = z
  .boolean()
  .default(false)
  .describe("Show exactly what would be sent, without writing.");
export const expected = z
  .string()
  .trim()
  .min(1)
  .optional()
  .describe("The updateDate you expect the element to have; the write is refused if it differs.");
export const approve = z
  .string()
  .trim()
  .min(16)
  .max(100)
  .optional()
  .describe(
    "Only for a risky write: the code this tool returned, given back once the user has agreed in the conversation.",
  );
export const rawBbcode = z
  .boolean()
  .default(false)
  .describe("Text fields are given as raw World Anvil BBCode instead of Markdown.");
export const replaceFields = z
  .array(z.string().min(1))
  .max(50)
  .optional()
  .describe(
    "Text fields whose whole existing text you really mean to replace. Without it, replacing a non-empty text field is refused; prefer append.",
  );
export const appendSchema = z
  .record(z.string(), z.string().min(1))
  .optional()
  .describe(
    'Recommended way to edit text: Markdown added at the end of text fields, e.g. {"content": "A new paragraph."}. Existing text is kept byte for byte.',
  );
export const removeSidebarLines = z
  .record(z.string(), z.array(z.string().trim().min(1).max(200)).min(1).max(50))
  .optional()
  .describe(
    'Sidebar lines to remove, by key, per text field: {"sidebarcontent": ["Motto"]} removes the line --Motto::…--. The rest of the text is kept byte for byte.',
  );
export const stateSchema = z.enum(["private", "public"]).optional();
const linkValue = z.union([z.string().trim().min(1), z.array(z.string().trim().min(1))]);
export const links = z
  .record(z.string(), linkValue)
  .optional()
  .describe(
    'Links to other elements of the same world by ID, e.g. {"organization": "<id>"} or {"organizations": ["<id>", "<id>"]}. A list replaces the whole list; [] empties it.',
  );
export const data = z
  .record(z.string(), z.unknown())
  .describe(
    'Fields to send. Link other elements as {"id": "..."} objects. "author" takes a username (the world\'s owner or a co-author), only when the user explicitly asks.',
  );
export const articleFields = z
  .record(z.string(), z.unknown())
  .optional()
  .describe(
    "Article and template fields. Text fields in Markdown (or BBCode with raw_bbcode). Unknown fields of a probed template are refused; see wa_describe.",
  );

export const TEXT_NOTE =
  " Text fields take Markdown (paragraphs separated by a blank line, **bold**, *italic*, # headings, " +
  "mentions as @[Title](Article:id)); keep any ⟦…⟧ exactly as read. Replacing a non-empty text field needs replace_fields.";
export const CONFLICT_NOTE =
  " The element must have been read in this session (wa_get or a list); the write is refused if someone changed it since.";

export const textOptions = (raw: boolean, replace?: string[], append?: Record<string, string>) => ({
  textFormat: raw ? ("bbcode" as const) : ("markdown" as const),
  replaceFields: replace,
  append,
});

/** Turn `links` into {"field": {"id"}} / [{"id"}]. Field kinds are checked by the write service, after access checks. */
export function linkFields(input: Record<string, string | string[]> | undefined): Json {
  if (!input) return {};
  const out: Json = {};
  for (const [field, value] of Object.entries(input)) {
    out[field] = Array.isArray(value) ? value.map((x) => ({ id: x })) : { id: value };
  }
  return out;
}

// ---------- shapes ----------

const articleCommon = {
  author: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .optional()
    .describe(
      "Username (or user ID) of the article's author: the world's owner or one of its co-authors. Only when the user explicitly asks: it can decide who may edit the article.",
    ),
  fields: articleFields,
  links,
  category_id: z.string().trim().min(1).optional(),
  state: stateSchema,
  is_draft: z.boolean().optional(),
  raw_bbcode: rawBbcode,
};

const modelShape = {
  model_id: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .optional()
    .describe(
      "An article of the same world to copy the structure of: template, category, subscriber groups, type, tags and icon. Its content is not copied (see copy_text); the model is only read. Values given in the call win.",
    ),
  copy_text: z
    .array(z.string().trim().min(1))
    .max(20)
    .optional()
    .describe(
      'With model_id: text fields to copy from the model as they are (raw BBCode), e.g. ["sidebarcontent"] for a sidebar skeleton.',
    ),
};

export const createArticleShape = {
  title: z.string().trim().min(1).max(300),
  template: z
    .string()
    .trim()
    .min(1)
    .optional()
    .describe('Default "article", or the model\'s template with model_id.'),
  ...articleCommon,
  ...modelShape,
};

export const updateArticleShape = {
  id: id("article"),
  title: z.string().trim().min(1).max(300).optional(),
  ...articleCommon,
  append: appendSchema,
  replace_fields: replaceFields,
  remove_sidebar_lines: removeSidebarLines,
};

/** Batch only: create the article, or update the one with this exact title and template. */
export const upsertArticleShape = {
  title: z
    .string()
    .trim()
    .min(1)
    .max(300)
    .describe(
      "Exact title. An article of the same template with this title in the world is updated; none is created; several refuse the operation.",
    ),
  template: z.string().trim().min(1).default("article"),
  ...articleCommon,
  append: appendSchema,
  replace_fields: replaceFields,
  remove_sidebar_lines: removeSidebarLines,
  ...modelShape,
};

export const createShape = { type: z.enum(TYPE_NAMES), data, raw_bbcode: rawBbcode };

export const updateShape = {
  type: z.enum(TYPE_NAMES),
  id: id("element"),
  data,
  raw_bbcode: rawBbcode,
  replace_fields: replaceFields,
  remove_sidebar_lines: removeSidebarLines,
};

export const secretShape = {
  id: id("secret").optional().describe("Give it to update an existing secret."),
  title: z.string().trim().min(1).max(300).optional().describe("Required to create."),
  content: z.string().optional().describe("The secret's text, in Markdown."),
  article_id: z.string().trim().min(1).max(100).optional(),
  subscriber_group_ids: z.array(z.string().trim().min(1).max(100)).max(50).optional(),
  state: stateSchema,
  append: appendSchema,
  replace_fields: replaceFields,
  raw_bbcode: rawBbcode,
};

const int = (max: number) => z.number().int().min(0).max(max);

/** A date as World Anvil stores it: the year is text, the rest are integers (custom calendars allowed). */
export const dateSchema = z
  .object({
    year: z
      .string()
      .trim()
      .regex(/^-?\d{1,12}$/, "year: a whole number, possibly negative, written as text")
      .describe('Required: the year, as text (e.g. "1032" or "-50").'),
    month: int(10_000).optional(),
    day: int(10_000).optional(),
    hour: int(1_000).optional(),
    minute: int(1_000).optional(),
  })
  .strict();

const timelineEntry = z
  .object({
    id: z.string().trim().min(1).max(100),
    lane: int(100)
      .optional()
      .describe('Column of the event in a "parallel" timeline (the editor\'s "Select Column").'),
  })
  .strict();

const eventLinks = z
  .object({
    article: z.string().trim().min(1).max(100).optional(),
    characters: z.array(z.string().trim().min(1).max(100)).max(50).optional(),
    organizations: z.array(z.string().trim().min(1).max(100)).max(50).optional(),
    location: z.string().trim().min(1).max(100).optional(),
    species: z.string().trim().min(1).max(100).optional(),
    report: z.string().trim().min(1).max(100).optional(),
    militaryConflict: z.string().trim().min(1).max(100).optional(),
  })
  .strict()
  .optional()
  .describe("Articles of the same world the event is about (IDs).");

export const timelineEventShape = {
  id: id("event").optional().describe("Give it to update an existing event."),
  title: z.string().trim().min(1).max(300).optional().describe("Required to create."),
  timelines: z
    .array(timelineEntry)
    .min(1)
    .max(20)
    .optional()
    .describe(
      "Required to create: the timelines the event appears on, each with an optional lane.",
    ),
  start: dateSchema.optional().describe("Required to create."),
  end: dateSchema.optional(),
  significance: z.number().int().min(0).max(100).optional(),
  content: z.string().optional().describe("Short text, in Markdown."),
  fullcontent: z.string().optional().describe("Full text, in Markdown."),
  links: eventLinks,
  state: stateSchema,
  append: appendSchema,
  replace_fields: replaceFields,
  raw_bbcode: rawBbcode,
};

const obj = <S extends z.ZodRawShape>(shape: S) => z.object(shape).strict();
export type CreateArticleArgs = z.infer<ReturnType<typeof obj<typeof createArticleShape>>>;
export type UpdateArticleArgs = z.infer<ReturnType<typeof obj<typeof updateArticleShape>>>;
export type UpsertArticleArgs = z.infer<ReturnType<typeof obj<typeof upsertArticleShape>>>;
export type CreateArgs = z.infer<ReturnType<typeof obj<typeof createShape>>>;
export type UpdateArgs = z.infer<ReturnType<typeof obj<typeof updateShape>>>;
export type SecretArgs = z.infer<ReturnType<typeof obj<typeof secretShape>>>;
export type TimelineEventArgs = z.infer<ReturnType<typeof obj<typeof timelineEventShape>>>;

/** Operations of wa_batch: the tool each stands for, as `op`. */
export const batchOperation = z.discriminatedUnion("op", [
  obj({ op: z.literal("create_article"), ...createArticleShape }),
  obj({ op: z.literal("update_article"), ...updateArticleShape }),
  obj({ op: z.literal("upsert_article"), ...upsertArticleShape }),
  obj({ op: z.literal("create"), ...createShape }),
  obj({ op: z.literal("update"), ...updateShape }),
  obj({ op: z.literal("upsert_secret"), ...secretShape }),
  obj({ op: z.literal("upsert_timeline_event"), ...timelineEventShape }),
]);
export type BatchOperation = z.infer<typeof batchOperation>;

// ---------- calls ----------

export type WriteCall =
  | { kind: "create"; input: Omit<CreateInput, "dryRun"> }
  | { kind: "update"; input: Omit<UpdateInput, "dryRun"> };

function articleBody(a: {
  fields?: Record<string, unknown>;
  links?: Record<string, string | string[]>;
  author?: string;
  category_id?: string;
  state?: "private" | "public";
  is_draft?: boolean;
}): Json {
  const body: Json = { ...(a.fields ?? {}), ...linkFields(a.links) };
  if (a.author) body.author = { id: a.author };
  if (a.category_id) body.category = { id: a.category_id };
  if (a.state) body.state = a.state;
  if (a.is_draft !== undefined) body.isDraft = a.is_draft;
  return body;
}

export function createArticleCall(a: CreateArticleArgs, worldId: string): WriteCall {
  if (a.copy_text && !a.model_id)
    throw new ToolError(
      "copy_text needs model_id: it copies text from a model article. Nothing was sent.",
    );
  // With a model, the template is the model's unless the call names one (it must then be the same).
  const template = a.template?.toLowerCase() ?? (a.model_id ? undefined : "article");
  return {
    kind: "create",
    input: {
      type: "article",
      body: {
        ...articleBody(a),
        title: a.title,
        ...(template ? { templateType: template } : {}),
        world: { id: worldId },
      },
      strictTemplates: true,
      linkFields: Object.keys(a.links ?? {}),
      text: textOptions(a.raw_bbcode),
      ...(a.model_id ? { model: { id: a.model_id, copyText: a.copy_text } } : {}),
    },
  };
}

export function updateArticleCall(
  a: Omit<UpdateArticleArgs, "title"> & { title?: string },
): WriteCall {
  const body = articleBody(a);
  if (a.title) body.title = a.title;
  return {
    kind: "update",
    input: {
      type: "article",
      id: a.id,
      body,
      strictTemplates: true,
      linkFields: Object.keys(a.links ?? {}),
      text: textOptions(a.raw_bbcode, a.replace_fields, a.append),
      removeSidebarLines: a.remove_sidebar_lines,
    },
  };
}

export function createCall(a: CreateArgs, worldId?: string): WriteCall {
  const body: Json = { ...a.data };
  if (worldId !== undefined) {
    const given =
      a.data.world && typeof a.data.world === "object" ? (a.data.world as Json).id : undefined;
    if (given !== undefined && given !== worldId)
      throw new ToolError(
        "Refused: data.world names another world than the batch's world_id. Nothing was sent.",
      );
    if (given === undefined && "world" in getType(a.type).fields) body.world = { id: worldId };
  }
  return {
    kind: "create",
    input: { type: a.type, body, strictTemplates: false, text: textOptions(a.raw_bbcode) },
  };
}

export function updateCall(a: UpdateArgs): WriteCall {
  return {
    kind: "update",
    input: {
      type: a.type,
      id: a.id,
      body: a.data,
      strictTemplates: false,
      text: textOptions(a.raw_bbcode, a.replace_fields),
      removeSidebarLines: a.remove_sidebar_lines,
    },
  };
}

function refuseCreateOnly(given: Record<string, unknown>, names: string[]) {
  const extra = names.filter((n) => given[n] !== undefined);
  if (extra.length)
    throw new ToolError(`${extra.join(", ")}: only for creating (without id). Nothing was sent.`);
}

export function secretCall(a: SecretArgs & { world_id?: string }, worldId?: string): WriteCall {
  const body: Json = {};
  if (a.title) body.title = a.title;
  if (a.content !== undefined) body.content = a.content;
  if (a.article_id) body.article = { id: a.article_id };
  if (a.subscriber_group_ids)
    body.subscribergroups = a.subscriber_group_ids.map((x) => ({ id: x }));
  if (a.state) body.state = a.state;
  const links = [
    ...(a.article_id ? ["article"] : []),
    ...(a.subscriber_group_ids?.length ? ["subscribergroups"] : []),
  ];
  const world = worldId ?? a.world_id;
  if (!a.id) {
    if (!world || !a.title)
      throw new ToolError("To create a secret, give world_id and title. Nothing was sent.");
    if (a.append) throw new ToolError("append is for an existing secret; give content to create.");
    return {
      kind: "create",
      input: {
        type: "secret",
        body: { ...body, world: { id: world } },
        strictTemplates: false,
        linkFields: links,
        text: textOptions(a.raw_bbcode),
      },
    };
  }
  refuseCreateOnly(a, ["world_id"]);
  return {
    kind: "update",
    input: {
      type: "secret",
      id: a.id,
      body,
      strictTemplates: false,
      linkFields: links,
      text: textOptions(a.raw_bbcode, a.replace_fields, a.append),
    },
  };
}

function dateFields(
  start: z.infer<typeof dateSchema> | undefined,
  end: z.infer<typeof dateSchema> | undefined,
): Json {
  const out: Json = {};
  if (start) {
    out.year = start.year;
    for (const k of ["month", "day", "hour", "minute"] as const)
      if (start[k] !== undefined) out[k] = start[k];
  }
  if (end) {
    out.endingYear = end.year;
    const map = {
      month: "endingMonth",
      day: "endingDay",
      hour: "endingHour",
      minute: "endingMinute",
    };
    for (const k of ["month", "day", "hour", "minute"] as const)
      if (end[k] !== undefined) out[map[k]] = end[k];
  }
  return out;
}

/** Parse a stored lane value: JSON text keyed by timeline id, e.g. {"<id>":5}. */
export function parseLane(value: unknown): Record<string, number> | undefined {
  if (value === undefined || value === null || value === "") return {};
  if (typeof value !== "string") return undefined;
  try {
    const parsed: unknown = JSON.parse(value);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return undefined;
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
      if (!Number.isInteger(n)) return undefined;
      out[k] = n;
    }
    return out;
  } catch {
    return undefined;
  }
}

/**
 * The lane value to send: the current lanes kept for timelines the event stays
 * on, the given lanes set. Keys are only the event's timelines.
 */
export function mergeLane(
  current: unknown,
  timelines: readonly { id: string; lane?: number }[],
): { lane?: string } {
  const before = parseLane(current);
  if (!before)
    throw new ToolError(
      "Refused: the event's current lane value is not in the expected form, so it cannot be changed safely. Nothing was sent.",
    );
  const keep = new Set(timelines.map((t) => t.id));
  const next: Record<string, number> = {};
  for (const [k, v] of Object.entries(before)) if (keep.has(k)) next[k] = v;
  for (const t of timelines) if (t.lane !== undefined) next[t.id] = t.lane;
  const same =
    Object.keys(next).length === Object.keys(before).length &&
    Object.entries(next).every(([k, v]) => before[k] === v);
  return same ? {} : { lane: JSON.stringify(next) };
}

export function timelineEventCall(
  a: TimelineEventArgs & { world_id?: string },
  worldId?: string,
): WriteCall {
  const body: Json = { ...dateFields(a.start, a.end) };
  if (a.title) body.title = a.title;
  if (a.significance !== undefined) body.significance = a.significance;
  if (a.content !== undefined) body.content = a.content;
  if (a.fullcontent !== undefined) body.fullcontent = a.fullcontent;
  if (a.state) body.state = a.state;
  if (a.timelines) body.timelines = a.timelines.map((t) => ({ id: t.id }));
  const linkNames: string[] = [...(a.timelines ? ["timelines"] : [])];
  for (const [k, v] of Object.entries(a.links ?? {})) {
    if (v === undefined) continue;
    body[k] = Array.isArray(v) ? v.map((x) => ({ id: x })) : { id: v };
    linkNames.push(k);
  }
  const world = worldId ?? a.world_id;
  if (!a.id) {
    if (!world || !a.title || !a.timelines || !a.start)
      throw new ToolError(
        "To create an event, give world_id, title, timelines and start (with its year). Nothing was sent.",
      );
    if (a.append) throw new ToolError("append is for an existing event; give content to create.");
    const lanes = Object.fromEntries(
      a.timelines.filter((t) => t.lane !== undefined).map((t) => [t.id, t.lane]),
    );
    if (Object.keys(lanes).length) body.lane = JSON.stringify(lanes);
    return {
      kind: "create",
      input: {
        type: "history",
        body: { ...body, world: { id: world } },
        strictTemplates: false,
        linkFields: linkNames,
        text: textOptions(a.raw_bbcode),
      },
    };
  }
  refuseCreateOnly(a, ["world_id"]);
  const timelines = a.timelines;
  return {
    kind: "update",
    input: {
      type: "history",
      id: a.id,
      body,
      strictTemplates: false,
      linkFields: linkNames,
      text: textOptions(a.raw_bbcode, a.replace_fields, a.append),
      prepare: timelines ? (current) => mergeLane(current.lane, timelines) : undefined,
    },
  };
}
