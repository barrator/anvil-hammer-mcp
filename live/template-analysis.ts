/**
 * Pure analysis for the template probe: which fields each article template
 * returns at granularity 2, beyond the generic article fields. Produces
 * structure only (field names, kinds, counts), never values; stage H adds the
 * editor's labels read from discovery articles (see mapTemplates).
 */
import { templateOf } from "../src/ids/resolve.js";
import { RESPONSE_FLAGS } from "../src/output/compact.js";
import { REGISTRY } from "../src/registry/index.js";
import type { FieldDef } from "../src/registry/types.js";

export type JsonKind = "string" | "number" | "boolean" | "null" | "array" | "ref" | "object";

export function kindOf(v: unknown): JsonKind {
  if (v === null || v === undefined) return "null";
  if (Array.isArray(v)) return "array";
  if (typeof v === "object")
    return typeof (v as Record<string, unknown>).id === "string" ? "ref" : "object";
  if (typeof v === "number") return "number";
  if (typeof v === "boolean") return "boolean";
  return "string";
}

export interface TemplateFields {
  /** Articles of this template that were read. */
  articles: number;
  /** Fields specific to this template: field → JSON kinds seen and how many articles had a non-empty value. */
  specific: Record<string, { kinds: JsonKind[]; nonEmpty: number }>;
}

export interface TemplateAnalysis {
  /** How generic fields were determined. */
  genericBasis: "plain-article-template" | "common-to-all-templates";
  /** Fields treated as generic article fields (present for every template, or on plain articles). */
  generic: string[];
  templates: Record<string, TemplateFields>;
}

const isEmptyValue = (v: unknown) =>
  v === null || v === undefined || v === "" || (Array.isArray(v) && v.length === 0);

/**
 * @param articles  article bodies read at granularity 2
 * @param registryArticleFields  generic fields already in the registry
 */
export function analyzeTemplates(
  articles: Record<string, unknown>[],
  registryArticleFields: readonly string[],
): TemplateAnalysis {
  const byTemplate = new Map<string, Record<string, unknown>[]>();
  for (const a of articles) {
    const t =
      typeof a.templateType === "string" && a.templateType
        ? a.templateType.toLowerCase()
        : "unknown";
    if (!byTemplate.has(t)) byTemplate.set(t, []);
    byTemplate.get(t)!.push(a);
  }

  const keysOf = (list: Record<string, unknown>[]) =>
    new Set(list.flatMap((a) => Object.keys(a)).filter((k) => !RESPONSE_FLAGS.has(k)));

  let generic: Set<string>;
  let basis: TemplateAnalysis["genericBasis"];
  const plain = byTemplate.get("article");
  if (plain && plain.length > 0) {
    generic = keysOf(plain);
    basis = "plain-article-template";
  } else {
    const sets = [...byTemplate.values()].map(keysOf);
    generic = sets.length
      ? new Set([...sets[0]!].filter((k) => sets.every((s) => s.has(k))))
      : new Set();
    basis = "common-to-all-templates";
  }
  for (const f of registryArticleFields) generic.add(f);

  const templates: Record<string, TemplateFields> = {};
  for (const [t, list] of byTemplate) {
    if (t === "article") continue;
    const specific: TemplateFields["specific"] = {};
    for (const a of list) {
      for (const [k, v] of Object.entries(a)) {
        if (generic.has(k) || RESPONSE_FLAGS.has(k)) continue;
        const s = (specific[k] ??= { kinds: [], nonEmpty: 0 });
        const kind = kindOf(v);
        if (!s.kinds.includes(kind)) s.kinds.push(kind);
        if (!isEmptyValue(v)) s.nonEmpty++;
      }
    }
    for (const s of Object.values(specific)) s.kinds.sort();
    templates[t] = {
      articles: list.length,
      specific: Object.fromEntries(Object.entries(specific).sort(([a], [b]) => a.localeCompare(b))),
    };
  }
  return { genericBasis: basis, generic: [...generic].sort(), templates };
}

// ---------------------------------------------------------------------------
// Stage H: the map of every template, compared with the registry.

/** What a field holds, as the registry needs to know it. */
export type ValueKind =
  | "empty"
  | "text"
  | "bbcode"
  | "number"
  | "boolean"
  | "date"
  | "link"
  | "links"
  | "array"
  | "object";

/** BBCode as the editor writes it: tags such as [p] or [b], closing tags, mentions. */
const BBCODE = /\[\/?[a-z][a-z0-9]*(?:[=:|][^\]\n]*)?\]|@\[[^\]\n]+\]\([A-Za-z]+:/i;

export function valueKind(v: unknown): ValueKind {
  if (v === null || v === undefined || v === "") return "empty";
  if (typeof v === "boolean") return "boolean";
  if (typeof v === "number") return "number";
  if (typeof v === "string") return BBCODE.test(v) ? "bbcode" : "text";
  if (Array.isArray(v)) {
    if (!v.length) return "empty";
    return v.every((x) => linkTarget(x) !== undefined) ? "links" : "array";
  }
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (!Object.keys(o).length) return "empty";
    if (typeof o.date === "string") return "date";
    if (linkTarget(o) !== undefined) return "link";
    return "object";
  }
  return "object";
}

/**
 * What a reference points to: "image", "internal" (an internal type such as
 * OrganizationType), or the lowercased type of the element (person, landmark,
 * category, user…). Undefined for anything that is not a reference, and for
 * the {"id": -1} placeholder.
 */
export function linkTarget(v: unknown): string | undefined {
  if (!v || typeof v !== "object" || Array.isArray(v)) return undefined;
  const o = v as Record<string, unknown>;
  const id = o.id;
  if (id === -1 || id === "-1") return undefined;
  if (typeof id !== "string" && typeof id !== "number") return undefined;
  const cls = [o.entityClass, o.type].find((x): x is string => typeof x === "string" && x !== "");
  if (!cls) return "unknown";
  if (cls === "Image") return "image";
  if (/Type$/.test(cls)) return "internal";
  return cls.toLowerCase();
}

/**
 * The editor's label of a field, from an article of the discovery convention
 * (every field filled with its own label): plain text, at most 60 characters.
 * BBCode is reduced to its text; anything longer, or empty, is no label.
 */
export function discoveryLabel(v: unknown, prefix = "_discovery"): string | undefined {
  if (typeof v !== "string") return undefined;
  const text = v
    .replace(/\[\/?[a-z][a-z0-9]*(?:[=:|][^\]\n]*)?\]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!text || text.length > 60) return undefined;
  // Never a link, an ID or the article's own title: only the editor's words.
  if (/https?:|www\.|[0-9a-f]{8}-[0-9a-f]{4}-/i.test(text) || text.startsWith(prefix))
    return undefined;
  return text;
}

export interface FieldMap {
  /** Kinds of the filled values seen (empty values not counted). */
  kinds: ValueKind[];
  /** For links: what they point to. */
  targets: string[];
  /** Articles where the field was returned. */
  returned: number;
  /** Articles where it held a value. */
  filled: number;
  /** The editor's label, from discovery articles. */
  label?: string;
}

export interface TemplateMap {
  articles: number;
  /** The registry lists this template's fields. */
  inRegistry: boolean;
  /** Fields of this template, beyond the generic article fields. */
  fields: Record<string, FieldMap>;
  /** Fields returned here and unknown to the registry for this template. */
  notInRegistry: string[];
  /** Fields whose filled values have one kind, different from the registry's. */
  kindDiffers: { field: string; registry: string; seen: string }[];
  /** Registry fields of this template never returned. */
  notReturned: string[];
}

export interface WorldMap {
  /** Generic article fields: returned for every template. */
  generic: {
    fields: Record<string, FieldMap>;
    notInRegistry: string[];
    kindDiffers: TemplateMap["kindDiffers"];
  };
  templates: Record<string, TemplateMap>;
  /** Articles that follow the discovery convention (title prefix), read for labels. */
  discoveryArticles: number;
}

/** A registry field's kind in the terms of ValueKind (link targets left aside). */
export function registryKind(f: FieldDef): ValueKind {
  if (f.kind === "ref") return "link";
  if (f.kind === "refs") return "links";
  if (f.kind === "string") return f.bbcode ? "bbcode" : "text";
  if (f.kind === "integer") return "number";
  if (f.kind === "list") return "array";
  return f.kind;
}

/** Where a label may be taken from: a template field, or a generic BBCode field (sidebars, footnotes…). */
function labelled(k: string, generic: boolean): boolean {
  return !generic || REGISTRY.article!.fields[k]?.bbcode === true;
}

function addValue(m: Record<string, FieldMap>, k: string, v: unknown, label: string | undefined) {
  const f = (m[k] ??= { kinds: [], targets: [], returned: 0, filled: 0 });
  f.returned++;
  const kind = valueKind(v);
  if (kind === "empty") return;
  f.filled++;
  if (!f.kinds.includes(kind)) f.kinds.push(kind);
  const refs = kind === "link" ? [v] : kind === "links" ? (v as unknown[]) : [];
  for (const r of refs) {
    const t = linkTarget(r);
    if (t && !f.targets.includes(t)) f.targets.push(t);
  }
  if (label !== undefined && f.label === undefined && (kind === "text" || kind === "bbcode")) {
    const l = discoveryLabel(v, label);
    if (l) f.label = l;
  }
}

function compare(
  seen: Record<string, FieldMap>,
  registry: Record<string, FieldDef>,
): Pick<TemplateMap, "notInRegistry" | "kindDiffers"> {
  const notInRegistry: string[] = [];
  const kindDiffers: TemplateMap["kindDiffers"] = [];
  for (const [k, f] of Object.entries(seen)) {
    const def = registry[k];
    if (!def) {
      notInRegistry.push(k);
      continue;
    }
    const reg =
      def.kind === "ref" && def.refType === "internal"
        ? "link:internal"
        : def.kind === "ref" && def.refType === "image"
          ? "link:image"
          : registryKind(def);
    if (f.kinds.length !== 1) continue;
    const kind = f.kinds[0]!;
    const seenKind =
      kind === "link" && f.targets.length === 1 && ["internal", "image"].includes(f.targets[0]!)
        ? `link:${f.targets[0]}`
        : kind;
    if (seenKind !== reg) kindDiffers.push({ field: k, registry: reg, seen: seenKind });
  }
  return { notInRegistry: notInRegistry.sort(), kindDiffers };
}

const sortedMap = (m: Record<string, FieldMap>) =>
  Object.fromEntries(
    Object.entries(m)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, f]) => [k, { ...f, kinds: f.kinds.sort(), targets: f.targets.sort() }]),
  );

/**
 * The map of every template present in `articles` (bodies read at granularity
 * 2), compared with the registry. Values are never kept, except the labels of
 * articles whose title starts with `discoveryPrefix` (the editor's own labels).
 */
export function mapTemplates(
  articles: Record<string, unknown>[],
  discoveryPrefix = "_discovery",
): WorldMap {
  const def = REGISTRY.article!;
  const byTemplate = new Map<string, Record<string, unknown>[]>();
  for (const a of articles) {
    const t = templateOf(a) ?? "unknown";
    if (!byTemplate.has(t)) byTemplate.set(t, []);
    byTemplate.get(t)!.push(a);
  }
  // Generic: the registry's article fields, and every field the plain article template returns.
  const generic = new Set(Object.keys(def.fields));
  for (const a of byTemplate.get("article") ?? [])
    for (const k of Object.keys(a)) if (!RESPONSE_FLAGS.has(k)) generic.add(k);
  const isDiscovery = (a: Record<string, unknown>) =>
    typeof a.title === "string" && a.title.startsWith(discoveryPrefix);

  const genericSeen: Record<string, FieldMap> = {};
  const templates: Record<string, TemplateMap> = {};
  let discoveryArticles = 0;
  for (const [t, list] of byTemplate) {
    const seen: Record<string, FieldMap> = {};
    for (const a of list) {
      const discovery = isDiscovery(a);
      if (discovery) discoveryArticles++;
      for (const [k, v] of Object.entries(a)) {
        if (RESPONSE_FLAGS.has(k)) continue;
        const isGeneric = generic.has(k);
        const label = discovery && labelled(k, isGeneric) ? discoveryPrefix : undefined;
        addValue(isGeneric ? genericSeen : seen, k, v, label);
      }
    }
    if (t === "article") continue;
    const registryFields = def.templates?.[t]?.fields;
    const cmp = compare(seen, registryFields ?? {});
    templates[t] = {
      articles: list.length,
      inRegistry: registryFields !== undefined,
      fields: sortedMap(seen),
      notInRegistry: registryFields ? cmp.notInRegistry : [],
      kindDiffers: cmp.kindDiffers,
      notReturned: registryFields
        ? Object.keys(registryFields)
            .filter((k) => !(k in seen) && registryFields[k]!.writable !== false)
            .sort()
        : [],
    };
  }
  if (byTemplate.has("article"))
    templates.article = {
      articles: byTemplate.get("article")!.length,
      inRegistry: true,
      fields: {},
      notInRegistry: [],
      kindDiffers: [],
      notReturned: [],
    };
  const g = compare(genericSeen, def.fields);
  return {
    generic: { fields: sortedMap(genericSeen), ...g },
    templates: Object.fromEntries(Object.entries(templates).sort(([a], [b]) => a.localeCompare(b))),
    discoveryArticles,
  };
}
