/**
 * Consistency check (stage G): problems found in the newest complete export
 * of a world (wa_export), read from disk, without any call to World Anvil.
 * Read-only: nothing is corrected (a batch can do that afterwards).
 *
 * Findings name elements by type, ID and title, and give field names and
 * target IDs: never any text of a field. Secrets' text is analysed only when
 * secrets are indexed (WA_INDEX_SECRETS, like the search index); otherwise
 * only their link to an article is checked.
 *
 * Articles whose title starts with the model prefix (WA_MODEL_PREFIX) are
 * models: they are checked for being public, compared with articles of their
 * template, and left out of every other check.
 */
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import type { Json } from "../api/client.js";
import { mentionsIn } from "../content/bbcode.js";
import { type Manifest, listableTypes } from "../export/index.js";
import { templateOf } from "../ids/resolve.js";
import { REGISTRY, scopeOf } from "../registry/index.js";
import { plainText } from "../search/index.js";
import { knownFields } from "../write/fields.js";
import { mentionTargetType } from "../write/text.js";

export const DEFAULT_MODEL_PREFIX = "_template_";
/** Items listed per kind of problem, at most. */
export const MAX_ITEMS = 50;

export const CHECK_KINDS = [
  "missing_target",
  "no_category",
  "public_model",
  "no_type",
  "person_unattached",
  "one_way",
  "public_in_private_category",
  "duplicate_title",
  "unfilled_model_text",
] as const;
export type CheckKind = (typeof CHECK_KINDS)[number];

export const CHECK_DESCRIPTIONS: Record<CheckKind, string> = {
  missing_target:
    "mentions and links to an element that is not in the export: it does not exist, or it is in another world",
  no_category: "articles without a category",
  public_model: "model articles that are public",
  no_type: "organizations, locations and settlements without a type",
  person_unattached:
    "persons with none of families, familyorganization, organization and organizations",
  one_way:
    "organizations that list (people, leader, familyleader) or mention a person whose page neither links to them nor mentions them",
  public_in_private_category: "public articles or categories in a private category",
  duplicate_title: "articles sharing a title (case and spaces ignored)",
  unfilled_model_text:
    "articles with a text field still identical to the same field of a model of their template",
};

/** Templates whose articles need a type (an internal ID). */
const TYPED_TEMPLATES = new Set(["organization", "location", "settlement"]);
const PERSON_LINKS = ["families", "familyorganization", "organization", "organizations"];
const MEMBER_FIELDS = ["people", "leader", "familyleader"];
const FILE = /^([A-Za-z0-9_-]{1,100})\.json$/;

export interface CheckOptions {
  modelPrefix: string;
  /** Analyse secrets' text (mentions and links in it). */
  secretsText: boolean;
}

export type Finding = Record<string, unknown>;

export interface CheckResult {
  /** Elements read from the export (the world itself excluded). */
  elements: number;
  /** Files of the export that could not be read as JSON. */
  unreadable: number;
  /** Model articles found. */
  models: number;
  /** Every finding, per kind, sorted by title then ID. */
  findings: Record<CheckKind, Finding[]>;
}

/** What the check keeps of an element: never its text, only hashes of it. */
interface Rec {
  type: string;
  id: string;
  title: string;
  template?: string;
  state?: string;
  model: boolean;
  /** IDs held by each reference field. */
  refs: Record<string, string[]>;
  /** IDs of the articles this element links to through writable relation fields. */
  links: Set<string>;
  /** Mentions and tag links in its text fields. */
  mentions: { field: string; type: string; id: string }[];
  /** SHA-256 of each text field (trimmed); `filled` when its plain text is not empty. */
  text: Record<string, { hash: string; filled: boolean }>;
}

/** IDs of a reference or a list of references; the {"id": -1} placeholder is empty. */
function refIds(v: unknown): string[] {
  const one = (x: unknown): string | undefined => {
    if (!x || typeof x !== "object") return undefined;
    const id = (x as Json).id;
    if (typeof id === "string" && id && id !== "-1") return id;
    if (typeof id === "number" && id !== -1) return String(id);
    return undefined;
  };
  return (Array.isArray(v) ? v : [v]).map(one).filter((x): x is string => x !== undefined);
}

const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const str = (v: unknown) => (typeof v === "string" ? v : "");
const normTitle = (t: string) => t.trim().replace(/\s+/g, " ").toLowerCase();

function record(type: string, el: Json, opts: CheckOptions): Rec | undefined {
  const id = typeof el.id === "number" ? String(el.id) : str(el.id);
  if (!id) return undefined;
  const def = REGISTRY[type];
  if (!def) return undefined;
  const template = type === "article" ? templateOf(el) : undefined;
  const title = str(el.title);
  const rec: Rec = {
    type,
    id,
    title,
    ...(template ? { template } : {}),
    ...(typeof el.state === "string" ? { state: el.state } : {}),
    model:
      type === "article" &&
      title.trimStart().toLowerCase().startsWith(opts.modelPrefix.toLowerCase()),
    refs: {},
    links: new Set(),
    mentions: [],
    text: {},
  };
  // The secrets' text is left alone unless secrets are indexed.
  const readText = type !== "secret" || opts.secretsText;
  for (const [name, f] of Object.entries(knownFields(def, template))) {
    const v = el[name];
    if (f.kind === "ref" || f.kind === "refs") {
      const ids = refIds(v);
      if (!ids.length) continue;
      rec.refs[name] = ids;
      // Links this element makes itself (read-only lists included), not the inverse relations
      // World Anvil computes from other articles.
      if (f.refType === "article" && !f.computed) for (const x of ids) rec.links.add(x);
    } else if (f.bbcode && !f.hidden && readText && typeof v === "string") {
      for (const m of mentionsIn(v)) rec.mentions.push({ field: name, ...m });
      const trimmed = v.trim();
      if (trimmed) rec.text[name] = { hash: hash(trimmed), filled: plainText(v) !== "" };
    }
  }
  return rec;
}

/** Read the export: one compact record per element, the world itself left out. */
function readExport(dir: string, opts: CheckOptions): { recs: Rec[]; unreadable: number } {
  const recs: Rec[] = [];
  let unreadable = 0;
  for (const type of readdirSync(dir)) {
    const def = REGISTRY[type];
    if (!def || type === "world" || scopeOf(def) !== "world") continue;
    const folder = join(dir, type);
    if (!statSync(folder).isDirectory()) continue;
    for (const name of readdirSync(folder)) {
      if (!FILE.test(name)) continue;
      let el: Json;
      try {
        el = JSON.parse(readFileSync(join(folder, name), "utf8")) as Json;
      } catch {
        unreadable++;
        continue;
      }
      const rec = el && typeof el === "object" ? record(type, el, opts) : undefined;
      if (rec) recs.push(rec);
      else unreadable++;
    }
  }
  return { recs, unreadable };
}

const ref = (r: Rec) => ({ id: r.id, title: r.title });
const byTitle = (a: Finding, b: Finding) =>
  String(a.title ?? "").localeCompare(String(b.title ?? "")) ||
  String(a.id ?? "").localeCompare(String(b.id ?? ""));

/** Run every check on a complete export. */
export function checkExport(dir: string, manifest: Manifest, opts: CheckOptions): CheckResult {
  const { recs, unreadable } = readExport(dir, opts);
  const byKey = new Map(recs.map((r) => [`${r.type}:${r.id}`, r]));
  // Listed in the world but not exported (an error while reading): present, not missing.
  const present = new Set(byKey.keys());
  present.add(`world:${manifest.world}`);
  for (const f of manifest.failures)
    if (f.error !== "other_world" && !f.error.startsWith("list_")) present.add(`${f.type}:${f.id}`);
  const checkable = listableTypes();
  checkable.delete("image");
  const findings = Object.fromEntries(CHECK_KINDS.map((k) => [k, [] as Finding[]])) as Record<
    CheckKind,
    Finding[]
  >;
  const articles = recs.filter((r) => r.type === "article");
  const models = articles.filter((r) => r.model);
  const article = (id: string) => {
    const r = byKey.get(`article:${id}`);
    return r && !r.model ? r : undefined;
  };

  for (const r of recs) {
    if (r.model) continue;
    const seen = new Set<string>();
    for (const m of r.mentions) {
      const t = mentionTargetType(m.type);
      if (!t || !checkable.has(t) || present.has(`${t}:${m.id}`)) continue;
      const key = `${m.field}|${t}:${m.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      findings.missing_target.push({
        type: r.type,
        ...ref(r),
        field: m.field,
        target: { type: t, id: m.id },
      });
    }
    // A secret's article: its structure is checked whatever WA_INDEX_SECRETS says.
    if (r.type === "secret")
      for (const id of r.refs.article ?? [])
        if (!present.has(`article:${id}`))
          findings.missing_target.push({
            type: r.type,
            ...ref(r),
            field: "article",
            target: { type: "article", id },
          });
  }

  for (const a of articles) {
    if (a.model) {
      if (a.state === "public")
        findings.public_model.push({ ...ref(a), template: a.template ?? null });
      continue;
    }
    if (!a.refs.category?.length)
      findings.no_category.push({ ...ref(a), template: a.template ?? null });
    if (a.template && TYPED_TEMPLATES.has(a.template) && !a.refs.type?.length)
      findings.no_type.push({ ...ref(a), template: a.template });
    if (a.template === "person" && PERSON_LINKS.every((f) => !a.refs[f]?.length))
      findings.person_unattached.push(ref(a));
  }

  // One-way relations: an organization names a person who does not name it back.
  for (const org of articles) {
    if (org.model || org.template !== "organization") continue;
    const via = new Map<string, Set<string>>();
    const add = (id: string, how: string) => {
      const p = article(id);
      if (!p || p.template !== "person") return;
      if (!via.has(id)) via.set(id, new Set());
      via.get(id)?.add(how);
    };
    for (const f of MEMBER_FIELDS) for (const id of org.refs[f] ?? []) add(id, f);
    for (const m of org.mentions) if (mentionTargetType(m.type) === "article") add(m.id, "mention");
    for (const [id, how] of via) {
      const p = article(id);
      if (!p) continue;
      const back =
        p.links.has(org.id) ||
        p.mentions.some((m) => m.id === org.id && mentionTargetType(m.type) === "article");
      if (!back)
        // id and title are the organization's.
        findings.one_way.push({ ...ref(org), person: ref(p), via: [...how].sort() });
    }
  }

  // Public elements in a private category: articles by their category, categories by their parent.
  for (const r of recs) {
    if (r.model || r.state !== "public") continue;
    const field = r.type === "article" ? "category" : r.type === "category" ? "parent" : undefined;
    if (!field) continue;
    for (const id of r.refs[field] ?? []) {
      const c = byKey.get(`category:${id}`);
      if (c?.state === "private")
        findings.public_in_private_category.push({ type: r.type, ...ref(r), category: ref(c) });
    }
  }

  const groups = new Map<string, Rec[]>();
  for (const a of articles) {
    if (a.model || !a.title.trim()) continue;
    const k = normTitle(a.title);
    groups.set(k, [...(groups.get(k) ?? []), a]);
  }
  for (const g of groups.values())
    if (g.length > 1)
      findings.duplicate_title.push({
        title: g[0]?.title,
        articles: g
          .map((a) => ({ id: a.id, template: a.template ?? null }))
          .sort((x, y) => x.id.localeCompare(y.id)),
      });

  // Text still identical to a model's: by template and field, non-empty model text only.
  const modelText = new Map<string, Set<string>>();
  for (const m of models)
    for (const [field, t] of Object.entries(m.text))
      if (t.filled) {
        const k = `${m.template ?? ""}|${field}|${t.hash}`;
        if (!modelText.has(k)) modelText.set(k, new Set());
        modelText.get(k)?.add(m.id);
      }
  if (modelText.size)
    for (const a of articles) {
      if (a.model) continue;
      const fields: string[] = [];
      const from = new Set<string>();
      for (const [field, t] of Object.entries(a.text)) {
        const ids = modelText.get(`${a.template ?? ""}|${field}|${t.hash}`);
        if (!ids) continue;
        fields.push(field);
        for (const id of ids) from.add(id);
      }
      if (fields.length)
        findings.unfilled_model_text.push({
          ...ref(a),
          template: a.template ?? null,
          fields: fields.sort(),
          models: [...from].sort(),
        });
    }

  for (const k of CHECK_KINDS) findings[k].sort(byTitle);
  return { elements: recs.length, unreadable, models: models.length, findings };
}
