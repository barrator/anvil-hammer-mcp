/**
 * Discovered-ID cache (stage F). Some values need an internal World Anvil ID
 * that no route lists, such as an organization's or a location's type. They
 * come back on read as references like
 *   {"entityClass": "OrganizationType", "id": "...", "title": "Family"}.
 * The server learns them from what it reads (only from worlds it may read),
 * keeps them in <index dir>/ids.json, and resolves a type given by name to its
 * ID before a write. One cache per installation: type IDs do not depend on the
 * world (owner's check: an ID learned in one world was stored in another).
 * No list of IDs is shipped: they are learned at run time.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export interface KnownId {
  title: string;
  firstSeen: string;
  lastSeen: string;
  /** The ID came back as a JSON number (sent back the same way). */
  numeric?: true;
}

interface CacheFile {
  version: 1;
  /** entityClass (OrganizationType, LocationType…) → id → what we know of it. */
  kinds: Record<string, Record<string, KnownId>>;
  /** Field key ("organization.type") → the entityClass seen in it. */
  fields: Record<string, string>;
  /** Articles already read by learn_ids, with the updateDate seen then (skip unchanged ones). */
  scanned: Record<string, string>;
}

/** Element IDs are UUIDs; images and a few others are numbers. Anything else given for an ID field is a name. */
const ID_LIKE = /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\d+)$/i;
const MAX_SCANNED = 20_000;

const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

export type Resolution = { id: string | number; kind: string; title: string } | { error: string };

export class IdCache {
  private data: CacheFile = { version: 1, kinds: {}, fields: {}, scanned: {} };
  readonly file: string;

  constructor(
    indexDir: string,
    private readonly now: () => Date = () => new Date(),
  ) {
    this.file = join(indexDir, "ids.json");
    this.load();
  }

  private load() {
    if (!existsSync(this.file)) return;
    try {
      const raw = JSON.parse(readFileSync(this.file, "utf8")) as Partial<CacheFile>;
      if (raw && raw.version === 1 && typeof raw.kinds === "object" && raw.kinds) {
        this.data = {
          version: 1,
          kinds: raw.kinds,
          fields: raw.fields ?? {},
          scanned: raw.scanned ?? {},
        };
      }
    } catch {
      // A damaged cache is only a cache: start again from what the next reads show.
    }
  }

  private save() {
    mkdirSync(dirname(this.file), { recursive: true, mode: 0o700 });
    const tmp = `${this.file}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.data, null, 2) + "\n", { mode: 0o600 });
    renameSync(tmp, this.file);
  }

  /**
   * Learn every internal reference in an element read from a world the server
   * may read: a top-level value (or list of values) whose entityClass ends in
   * "Type", with an id and a title. `owner` names the field key's first part:
   * the article template, or the element type.
   */
  learn(owner: string, element: Record<string, unknown>): number {
    let added = 0;
    let changed = false;
    const at = this.now().toISOString();
    for (const [field, value] of Object.entries(element)) {
      for (const v of Array.isArray(value) ? value : [value]) {
        if (!v || typeof v !== "object") continue;
        const ref = v as Record<string, unknown>;
        const kind = ref.entityClass;
        const id = ref.id;
        const title = ref.title;
        if (typeof kind !== "string" || !/Type$/.test(kind)) continue;
        if (!(typeof id === "string" || typeof id === "number") || id === -1 || id === "") continue;
        if (typeof title !== "string" || !title.trim()) continue;
        const byId = (this.data.kinds[kind] ??= {});
        const key = String(id);
        const known = byId[key];
        if (!known) {
          byId[key] = {
            title,
            firstSeen: at,
            lastSeen: at,
            ...(typeof id === "number" ? { numeric: true as const } : {}),
          };
          added++;
          changed = true;
        } else if (known.title !== title || known.lastSeen.slice(0, 10) !== at.slice(0, 10)) {
          byId[key] = { ...known, title, lastSeen: at };
          changed = true;
        }
        const fieldKey = `${owner}.${field}`;
        if (this.data.fields[fieldKey] !== kind) {
          this.data.fields[fieldKey] = kind;
          changed = true;
        }
      }
    }
    if (changed) this.save();
    return added;
  }

  /** Has learn_ids already read this article at this updateDate? */
  scannedAt(articleId: string): string | undefined {
    return this.data.scanned[articleId];
  }

  markScanned(articleId: string, updateDate: string) {
    this.data.scanned[articleId] = updateDate;
    const entries = Object.entries(this.data.scanned);
    if (entries.length > MAX_SCANNED)
      this.data.scanned = Object.fromEntries(entries.slice(entries.length - MAX_SCANNED));
    this.save();
  }

  /** Is this value a known ID (of any kind)? */
  isKnownId(value: string | number): boolean {
    const key = String(value);
    return Object.values(this.data.kinds).some((byId) => key in byId);
  }

  /**
   * Resolve a value given for an internal-ID field. A value that looks like an
   * ID, or is a known ID, is kept as it is. Anything else is a name, looked up
   * in the kind learned for this field (or, if none was learned yet, in every
   * kind, when exactly one entry has that title).
   */
  resolve(fieldKey: string, value: string): Resolution | { asIs: true } {
    if (ID_LIKE.test(value.trim()) || this.isKnownId(value.trim())) return { asIs: true };
    const wanted = norm(value);
    const kind = this.data.fields[fieldKey];
    const kinds = kind ? [kind] : Object.keys(this.data.kinds);
    const matches = kinds.flatMap((k) =>
      Object.entries(this.data.kinds[k] ?? {})
        .filter(([, e]) => norm(e.title) === wanted)
        .map(([id, e]) => ({ id: e.numeric ? Number(id) : id, kind: k, title: e.title })),
    );
    const [m] = matches;
    if (m && matches.length === 1) return { id: m.id, kind: m.kind, title: m.title };
    if (matches.length > 1)
      return {
        error: `"${value}" names ${matches.length} known ${kind ?? "types"} (${matches.map((m) => m.id).join(", ")}); give the ID instead.`,
      };
    const known = kind ? this.titles(kind) : [];
    return {
      error:
        `no ${kind ?? "type"} named "${value}" is known yet for ${fieldKey}` +
        (known.length ? ` (known: ${known.join(", ")})` : "") +
        ". To teach it: in the World Anvil editor, set this value once on an element of a world this server can read, " +
        "then read that element, or call wa_describe with learn_ids: true.",
    };
  }

  titles(kind: string): string[] {
    return Object.values(this.data.kinds[kind] ?? {})
      .map((e) => e.title)
      .sort((a, b) => a.localeCompare(b));
  }

  /** What wa_describe shows. */
  summary() {
    return {
      kinds: Object.fromEntries(
        Object.entries(this.data.kinds)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([kind, byId]) => [
            kind,
            Object.entries(byId)
              .map(([id, e]) => ({ id, title: e.title, lastSeen: e.lastSeen.slice(0, 10) }))
              .sort((a, b) => a.title.localeCompare(b.title)),
          ]),
      ),
      fields: Object.fromEntries(
        Object.entries(this.data.fields).sort(([a], [b]) => a.localeCompare(b)),
      ),
    };
  }

  get size(): number {
    return Object.values(this.data.kinds).reduce((n, byId) => n + Object.keys(byId).length, 0);
  }
}
