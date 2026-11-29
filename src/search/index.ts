/**
 * Search index (stage F): one JSON file per world in <index dir>/search/,
 * holding the titles, tags and text (BBCode reduced to plain text) of the
 * world's articles, secrets and timeline events. Built and refreshed on
 * demand, a bounded number of reads per call; the server's own writes update
 * it from their read-back. Access levels apply at query time: a world the
 * server may not read is never searched, and its index is deleted at startup.
 *
 * Secrets are indexed unless WA_INDEX_SECRETS=false: their text then sits in
 * clear in the index folder, like the rest.
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { type Json, WorldAnvilApiError } from "../api/client.js";
import type { AccessPolicy } from "../config/access.js";
import { MENTION_GLOBAL } from "../content/bbcode.js";
import { templateOf } from "../ids/resolve.js";
import { getType } from "../registry/index.js";
import { refId } from "../resolver.js";
import { normalizeUpdateDate } from "../session.js";
import type { ToolContext } from "../tools/context.js";
import { knownFields } from "../write/fields.js";

/** Element reads per refresh call (about 750 ms each). */
export const SEARCH_BUDGET = 40;
export const DEFAULT_INDEX_RETENTION_DAYS = 90;
export const SEARCHABLE_TYPES = ["article", "secret", "history"] as const;
export type SearchableType = (typeof SEARCHABLE_TYPES)[number];
/** A walk of the lists younger than this is reused while elements are left to read. */
const LIST_FRESH_MS = 10 * 60_000;
const DAY_MS = 86_400_000;
const SAFE_WORLD = /^[A-Za-z0-9_-]{1,100}$/;
const FILE = /^([A-Za-z0-9_-]{1,100})\.json$/;

export interface IndexedElement {
  type: SearchableType;
  id: string;
  title: string;
  tags?: string;
  template?: string;
  /** updateDate seen in the list. */
  listed?: string;
  /** updateDate of the element whose text is indexed; absent until it is read. */
  read?: string;
  /** Plain text per BBCode field. */
  text?: Record<string, string>;
}

interface WorldIndexFile {
  version: 1;
  world: string;
  /** Last walk of the world's lists (refresh). */
  refreshedAt?: string;
  elements: Record<string, IndexedElement>;
}

export interface RefreshReport {
  worlds: number;
  read: number;
  removed: number;
  /** Elements whose text is still to be read (next call). */
  left: number;
}

export interface SearchHit {
  type: SearchableType;
  id: string;
  world: string;
  title: string;
  template?: string;
  matchedIn: string[];
  snippet?: string;
}

export interface WorldStatus {
  world: string;
  refreshedAt?: string;
  elements: number;
  /** Elements whose text is not indexed yet (listed, not read, or changed since). */
  pending: number;
}

/** Lowercase, without accents: what matching compares. */
export function fold(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase();
}

/** BBCode reduced to the words a reader sees: tags removed, mentions as their name, sidebar lines as "Key: Value". */
export function plainText(bb: string): string {
  return bb
    .replace(MENTION_GLOBAL, (_m, name: string) => name)
    .replace(/^--([^\n]*?)::([^\n]*?)--[ \t]*$/gm, "$1: $2")
    .replace(/\[\/?[A-Za-z][A-Za-z0-9]*(?:[:|=][^\]\n]*)?\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** A short passage of `text` around the first place where `term` (folded) occurs. */
export function snippetAround(text: string, term: string, before = 60, after = 140): string {
  // Fold character by character to map the match back to the original text.
  let folded = "";
  const at: number[] = [];
  for (let i = 0; i < text.length;) {
    const ch = String.fromCodePoint(text.codePointAt(i) as number);
    for (const c of fold(ch)) {
      folded += c;
      at.push(i);
    }
    i += ch.length;
  }
  const pos = folded.indexOf(term);
  const start = pos < 0 ? 0 : Math.max(0, (at[pos] as number) - before);
  const end = Math.min(text.length, (pos < 0 ? 0 : (at[pos] as number)) + term.length + after);
  return `${start > 0 ? "…" : ""}${text.slice(start, end).trim()}${end < text.length ? "…" : ""}`;
}

const str = (v: unknown) => (typeof v === "string" ? v : undefined);

/** The indexed form of an element read from World Anvil (read-back or refresh). */
export function indexEntry(type: SearchableType, element: Json): IndexedElement | undefined {
  const id = typeof element.id === "number" ? String(element.id) : str(element.id);
  if (!id) return undefined;
  const def = getType(type);
  const template = type === "article" ? templateOf(element) : undefined;
  const text: Record<string, string> = {};
  const seen = new Set<string>();
  for (const [name, f] of Object.entries(knownFields(def, template))) {
    if (!f.bbcode || f.hidden) continue;
    const v = str(element[name]);
    if (!v) continue;
    const plain = plainText(v);
    // history.fullcontent often repeats content.
    if (!plain || seen.has(plain)) continue;
    seen.add(plain);
    text[name] = plain;
  }
  const updated = normalizeUpdateDate(element.updateDate) ?? "";
  return {
    type,
    id,
    title: str(element.title) ?? "",
    ...(str(element.tags) ? { tags: str(element.tags) } : {}),
    ...(template ? { template } : {}),
    listed: updated,
    read: updated,
    text,
  };
}

export class SearchIndex {
  readonly dir: string;
  private readonly cache = new Map<string, WorldIndexFile>();
  private chain: Promise<unknown> = Promise.resolve();
  private prunedDay?: string;

  constructor(
    indexDir: string,
    private readonly access: AccessPolicy,
    readonly opts: { secrets: boolean; retentionDays: number },
    readonly now: () => Date = () => new Date(),
  ) {
    this.dir = join(indexDir, "search");
  }

  /** Types this installation indexes (secrets unless WA_INDEX_SECRETS=false). */
  types(): SearchableType[] {
    return SEARCHABLE_TYPES.filter((t) => t !== "secret" || this.opts.secrets);
  }

  private file(world: string) {
    return join(this.dir, `${world}.json`);
  }

  private load(world: string): WorldIndexFile | undefined {
    if (!SAFE_WORLD.test(world)) return undefined;
    const cached = this.cache.get(world);
    if (cached) return cached;
    const f = this.file(world);
    if (!existsSync(f)) return undefined;
    try {
      const raw = JSON.parse(readFileSync(f, "utf8")) as Partial<WorldIndexFile>;
      if (raw.version !== 1 || raw.world !== world || typeof raw.elements !== "object") return;
      const idx = raw as WorldIndexFile;
      this.cache.set(world, idx);
      return idx;
    } catch {
      return undefined;
    }
  }

  private save(idx: WorldIndexFile) {
    mkdirSync(this.dir, { recursive: true, mode: 0o700 });
    const f = this.file(idx.world);
    const tmp = `${f}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(idx) + "\n", { mode: 0o600 });
    renameSync(tmp, f);
  }

  private drop(world: string) {
    this.cache.delete(world);
    try {
      unlinkSync(this.file(world));
    } catch {
      // Already gone.
    }
  }

  /**
   * Delete the index of every world the server may not read, every index not
   * refreshed within the retention period, and damaged files; remove secrets
   * when they are not indexed. At startup, then once a day.
   */
  prune(): number {
    this.prunedDay = this.now().toISOString().slice(0, 10);
    let names: string[];
    try {
      names = readdirSync(this.dir);
    } catch {
      return 0;
    }
    const cutoff = this.now().getTime() - this.opts.retentionDays * DAY_MS;
    let removed = 0;
    for (const name of names) {
      const m = FILE.exec(name);
      if (!m) continue;
      const world = m[1] as string;
      if (!this.access.canRead(world)) {
        this.drop(world);
        removed++;
        continue;
      }
      const idx = this.load(world);
      let at = idx?.refreshedAt ? Date.parse(idx.refreshedAt) : NaN;
      if (!Number.isFinite(at)) {
        try {
          at = statSync(this.file(world)).mtimeMs;
        } catch {
          at = 0;
        }
      }
      if (!idx || at <= cutoff) {
        this.drop(world);
        removed++;
        continue;
      }
      if (!this.opts.secrets) {
        const before = Object.keys(idx.elements).length;
        for (const [k, e] of Object.entries(idx.elements))
          if (e.type === "secret") idx.elements = omit(idx.elements, k);
        if (Object.keys(idx.elements).length !== before) this.save(idx);
      }
    }
    return removed;
  }

  private dailyPrune() {
    if (this.prunedDay !== this.now().toISOString().slice(0, 10)) this.prune();
  }

  /** Worlds that have an index (readable ones only). */
  worlds(): string[] {
    let names: string[];
    try {
      names = readdirSync(this.dir);
    } catch {
      return [];
    }
    return names
      .map((n) => FILE.exec(n)?.[1])
      .filter((w): w is string => !!w && this.access.canRead(w))
      .sort();
  }

  status(world: string): WorldStatus | undefined {
    const idx = this.access.canRead(world) ? this.load(world) : undefined;
    if (!idx) return undefined;
    const all = Object.values(idx.elements).filter((e) => this.types().includes(e.type));
    return {
      world,
      refreshedAt: idx.refreshedAt,
      elements: all.length,
      pending: all.filter((e) => e.read === undefined || e.read !== e.listed).length,
    };
  }

  /**
   * Walk the lists of each world (access checked first), then read new or
   * changed elements, at most `budget` reads in all. One refresh at a time.
   */
  refresh(ctx: ToolContext, worlds: string[], budget = SEARCH_BUDGET): Promise<RefreshReport> {
    const run = this.chain.then(() => this.doRefresh(ctx, worlds, budget));
    this.chain = run.catch(() => undefined);
    return run;
  }

  private async doRefresh(
    ctx: ToolContext,
    worlds: string[],
    budget: number,
  ): Promise<RefreshReport> {
    this.dailyPrune();
    const report: RefreshReport = { worlds: 0, read: 0, removed: 0, left: 0 };
    for (const world of worlds) {
      if (!this.access.canRead(world) || !SAFE_WORLD.test(world)) continue;
      report.worlds++;
      const idx = this.load(world) ?? { version: 1, world, elements: {} };
      const pending = () => Object.values(idx.elements).filter((e) => e.read !== e.listed);
      const lastWalk = idx.refreshedAt ? Date.parse(idx.refreshedAt) : 0;
      const fresh = this.now().getTime() - lastWalk < LIST_FRESH_MS;
      if (!(fresh && pending().length > 0)) {
        const seen = new Set<string>();
        let complete = true;
        for (const type of this.types()) {
          const def = getType(type);
          if (!def.list) continue;
          const list = await ctx.client.listAll(def.list.path, world);
          complete &&= list.complete;
          for (const it of list.items) {
            const id = typeof it.id === "number" ? String(it.id) : str(it.id);
            if (!id) continue;
            const key = `${type}:${id}`;
            seen.add(key);
            const old = idx.elements[key];
            const template = type === "article" ? templateOf(it) : undefined;
            idx.elements[key] = {
              ...(old ?? { type, id }),
              title: str(it.title) ?? old?.title ?? "",
              ...(str(it.tags) !== undefined ? { tags: str(it.tags) } : {}),
              ...(template ? { template } : {}),
              listed: normalizeUpdateDate(it.updateDate) ?? old?.listed ?? "",
            };
          }
        }
        // Elements deleted on World Anvil (only when every list was read whole).
        if (complete)
          for (const k of Object.keys(idx.elements))
            if (!seen.has(k)) {
              idx.elements = omit(idx.elements, k);
              report.removed++;
            }
        idx.refreshedAt = this.now().toISOString();
        this.cache.set(world, idx);
        this.save(idx);
      }
      for (const e of pending()) {
        if (report.read >= budget) {
          report.left++;
          continue;
        }
        const def = getType(e.type);
        let el: Json | undefined;
        try {
          el = await ctx.client.request<Json>("GET", def.path, {
            id: e.id,
            granularity: def.backupGranularity,
          });
        } catch (err) {
          if (!(err instanceof WorldAnvilApiError && err.kind === "not_found")) throw err;
        }
        report.read++;
        const key = `${e.type}:${e.id}`;
        // Gone, or its own world says otherwise: not indexed here.
        const own = el ? refId(el.world) : undefined;
        const entry =
          el && (own === undefined || own === world) ? indexEntry(e.type, el) : undefined;
        if (!entry) {
          idx.elements = omit(idx.elements, key);
          report.removed++;
        } else {
          // The list's updateDate is the reference: the element is fresh until the list says otherwise.
          idx.elements[key] = { ...entry, listed: e.listed, read: e.listed };
        }
        if (report.read % 10 === 0) this.save(idx);
      }
      this.save(idx);
    }
    return report;
  }

  /** After a write of the server: update the world's index from the read-back, if the world has one. */
  afterWrite(type: string, world: string, element: Json) {
    if (!this.isIndexed(type) || !this.access.canRead(world)) return;
    const idx = this.load(world);
    if (!idx) return;
    const entry = indexEntry(type as SearchableType, element);
    if (!entry) return;
    // Read and listed at the read-back's updateDate: the next walk of the lists sees the same date.
    idx.elements[`${type}:${entry.id}`] = entry;
    this.save(idx);
  }

  afterDelete(type: string, id: string, world: string) {
    if (!this.isIndexed(type)) return;
    const idx = this.load(world);
    if (!idx || !idx.elements[`${type}:${id}`]) return;
    idx.elements = omit(idx.elements, `${type}:${id}`);
    this.save(idx);
  }

  private isIndexed(type: string): type is SearchableType {
    return (this.types() as string[]).includes(type);
  }

  /**
   * Every word of `query` must appear in the title, the tags or the text.
   * Matching ignores case and accents. Readable worlds only.
   */
  search(
    query: string,
    opts: { world?: string; types?: SearchableType[]; limit: number },
  ): { hits: SearchHit[]; total: number; worlds: string[] } {
    this.dailyPrune();
    const terms = fold(query).split(/\s+/).filter(Boolean);
    const types = this.types().filter((t) => !opts.types || opts.types.includes(t));
    const worlds = opts.world ? [opts.world].filter((w) => this.status(w)) : this.worlds();
    const scored: { hit: SearchHit; score: number }[] = [];
    for (const world of worlds) {
      if (!this.access.canRead(world)) continue;
      const idx = this.load(world);
      if (!idx) continue;
      for (const e of Object.values(idx.elements)) {
        if (!types.includes(e.type)) continue;
        const title = fold(e.title);
        const tags = fold(e.tags ?? "");
        const texts = Object.entries(e.text ?? {}).map(([f, t]) => [f, fold(t)] as const);
        const matchedIn = new Set<string>();
        let score = 0;
        let ok = true;
        let first: { field: string; term: string } | undefined;
        for (const term of terms) {
          let hit = false;
          if (title.includes(term)) {
            matchedIn.add("title");
            score += 10;
            hit = true;
          }
          if (tags.includes(term)) {
            matchedIn.add("tags");
            score += 5;
            hit = true;
          }
          for (const [f, t] of texts)
            if (t.includes(term)) {
              matchedIn.add(f);
              score += 1;
              hit = true;
              first ??= { field: f, term };
            }
          if (!hit) {
            ok = false;
            break;
          }
        }
        if (!ok) continue;
        const original = first ? e.text?.[first.field] : undefined;
        scored.push({
          score,
          hit: {
            type: e.type,
            id: e.id,
            world,
            title: e.title,
            ...(e.template ? { template: e.template } : {}),
            // Title, tags, then text fields in their registry order.
            matchedIn: [
              ...["title", "tags"].filter((k) => matchedIn.has(k)),
              ...texts.map(([f]) => f).filter((f) => matchedIn.has(f)),
            ],
            ...(first && original ? { snippet: snippetAround(original, first.term) } : {}),
          },
        });
      }
    }
    scored.sort((a, b) => b.score - a.score || a.hit.title.localeCompare(b.hit.title));
    return { hits: scored.slice(0, opts.limit).map((s) => s.hit), total: scored.length, worlds };
  }
}

function omit<T>(o: Record<string, T>, key: string): Record<string, T> {
  return Object.fromEntries(Object.entries(o).filter(([k]) => k !== key));
}
