/**
 * World export (stage G): a complete local copy of a world the server may
 * read, one JSON file per element at full granularity (the original BBCode
 * text, secrets included), plus a manifest. Written to
 * <export dir>/<world>/<UTC stamp>/, files 0600, folders 0700. Never returned
 * to the assistant: the tool answers with counts, the path and the size.
 *
 * Bounded per call and resumable: the first call reads the world and walks
 * its lists; every call then reads at most EXPORT_BUDGET elements (and the
 * child lists of what it reads: a map's layers and markers, a manuscript's
 * versions…). The manifest keeps what is left, so the next call goes on.
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { type Json, WorldAnvilApiError } from "../api/client.js";
import type { AccessPolicy } from "../config/access.js";
import { SERVER_NAME, SERVER_VERSION } from "../constants.js";
import { REGISTRY, getType, scopeOf } from "../registry/index.js";
import type { TypeDef } from "../registry/types.js";
import { refId } from "../resolver.js";
import type { ToolContext } from "../tools/context.js";

export const EXPORT_BUDGET = 40;
export const DEFAULT_EXPORT_RETENTION_DAYS = 30;
const DAY_MS = 86_400_000;
const SAFE = /^[A-Za-z0-9_-]{1,100}$/;
const STAMP = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/;

export interface Manifest {
  version: 1;
  server: string;
  world: string;
  startedAt: string;
  finishedAt?: string;
  status: "in_progress" | "complete";
  /** Granularity each type was read at. */
  granularity: Record<string, string>;
  /** Elements found in lists and not read yet. */
  pending: { type: string; id: string }[];
  /** Elements written, per type. */
  counts: Record<string, number>;
  /** Elements that could not be exported: type, ID and the kind of error (never its message). */
  failures: { type: string; id: string; error: string }[];
  /** Lists that stopped at the list limit (10,000 items): the export of that list is incomplete. */
  incompleteLists: string[];
  /** World types no list leads to from the world (they cannot be found). */
  notListable: string[];
  bytes: number;
}

export interface ExportSummary {
  dir: string;
  manifest: Manifest;
  /** Elements read by this call. */
  read: number;
  started: boolean;
}

const stampOf = (d: Date) =>
  d
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d+Z$/, "Z");
const isWorldType = (t: TypeDef) => scopeOf(t) === "world" && t.name !== "world";

/** Types listed under each parent type ("world", "map"…), world-scoped only. */
function childTypes(parent: string): TypeDef[] {
  return Object.values(REGISTRY).filter(
    (t) => isWorldType(t) && t.list?.parentType === parent && t.verbs.includes("list"),
  );
}

/** World types that a chain of lists reaches from the world: the types an export can hold. */
export function listableTypes(): Set<string> {
  const reached = new Set<string>(["world"]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const t of Object.values(REGISTRY))
      if (isWorldType(t) && t.list && reached.has(t.list.parentType) && !reached.has(t.name)) {
        reached.add(t.name);
        grew = true;
      }
  }
  return reached;
}

/** World types that no chain of lists reaches from the world (notebooks have no list route). */
export function notListable(): string[] {
  const reached = listableTypes();
  return Object.values(REGISTRY)
    .filter((t) => isWorldType(t) && t.verbs.includes("get") && !reached.has(t.name))
    .map((t) => t.name)
    .sort();
}

export class WorldExporter {
  private chain: Promise<unknown> = Promise.resolve();
  private prunedDay?: string;

  constructor(
    readonly dir: string,
    private readonly access: AccessPolicy,
    private readonly retentionDays: number,
    private readonly now: () => Date = () => new Date(),
  ) {}

  private worldDir(world: string) {
    return join(this.dir, world);
  }

  private writeJson(file: string, value: unknown): number {
    const text = JSON.stringify(value, null, 2) + "\n";
    const tmp = `${file}.${process.pid}.tmp`;
    writeFileSync(tmp, text, { mode: 0o600 });
    renameSync(tmp, file);
    return Buffer.byteLength(text);
  }

  private readManifest(dir: string): Manifest | undefined {
    try {
      const m = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")) as Manifest;
      return m.version === 1 ? m : undefined;
    } catch {
      return undefined;
    }
  }

  /** Export folders of a world, newest first. */
  exports(world: string): string[] {
    if (!SAFE.test(world)) return [];
    try {
      return readdirSync(this.worldDir(world))
        .filter((n) => STAMP.test(n))
        .sort()
        .reverse()
        .map((n) => join(this.worldDir(world), n));
    } catch {
      return [];
    }
  }

  /** The newest export of a world, complete or not. */
  newest(world: string): { dir: string; manifest: Manifest } | undefined {
    if (!this.access.canRead(world)) return undefined;
    const dir = this.exports(world)[0];
    const manifest = dir ? this.readManifest(dir) : undefined;
    return dir && manifest ? { dir, manifest } : undefined;
  }

  /** The newest complete export of a world, for the consistency check. */
  latestComplete(world: string): { dir: string; manifest: Manifest } | undefined {
    if (!this.access.canRead(world)) return undefined;
    for (const dir of this.exports(world)) {
      const manifest = this.readManifest(dir);
      if (manifest?.status === "complete") return { dir, manifest };
    }
    return undefined;
  }

  /** Delete exports older than the retention period (by the stamp in the folder name). */
  prune(): number {
    this.prunedDay = this.now().toISOString().slice(0, 10);
    const cutoff = this.now().getTime() - this.retentionDays * DAY_MS;
    let removed = 0;
    let worlds: string[];
    try {
      worlds = readdirSync(this.dir);
    } catch {
      return 0;
    }
    for (const w of worlds) {
      if (!SAFE.test(w)) continue;
      for (const dir of this.exports(w)) {
        const m = STAMP.exec(dir.slice(dir.lastIndexOf("/") + 1));
        if (!m) continue;
        const [y, mo, d, h, mi, se] = m.slice(1).map(Number) as [
          number,
          number,
          number,
          number,
          number,
          number,
        ];
        const at = Date.UTC(y, mo - 1, d, h, mi, se);
        if (at <= cutoff) {
          rmSync(dir, { recursive: true, force: true });
          removed++;
        }
      }
    }
    return removed;
  }

  /** One step of the export of a world: starts one, or goes on with the newest unfinished one. */
  run(ctx: ToolContext, world: string, restart = false, budget = EXPORT_BUDGET) {
    const step = this.chain.then(() => this.step(ctx, world, restart, budget));
    this.chain = step.catch(() => undefined);
    return step;
  }

  private async step(
    ctx: ToolContext,
    world: string,
    restart: boolean,
    budget: number,
  ): Promise<ExportSummary> {
    if (this.prunedDay !== this.now().toISOString().slice(0, 10)) this.prune();
    // The tool answers "not found" first; this is a second lock.
    if (!SAFE.test(world) || !this.access.canRead(world)) throw new Error("world not exportable");
    let dir: string | undefined;
    let m: Manifest | undefined;
    if (!restart) {
      const newest = this.exports(world)[0];
      const found = newest ? this.readManifest(newest) : undefined;
      if (newest && found?.status === "in_progress") {
        dir = newest;
        m = found;
      }
    }
    let read = 0;
    const started = !m;
    if (!dir || !m) {
      dir = join(this.worldDir(world), stampOf(this.now()));
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      m = {
        version: 1,
        server: `${SERVER_NAME} ${SERVER_VERSION}`,
        world,
        startedAt: this.now().toISOString(),
        status: "in_progress",
        granularity: {},
        pending: [],
        counts: {},
        failures: [],
        incompleteLists: [],
        notListable: notListable(),
        bytes: 0,
      };
      const wdef = getType("world");
      const el = await ctx.client.request<Json>("GET", wdef.path, {
        id: world,
        granularity: wdef.backupGranularity,
      });
      read++;
      this.save(dir, m, "world", world, el);
      for (const t of childTypes("world")) await this.walk(ctx, m, t, world);
      this.writeManifest(dir, m);
    }

    while (m.pending.length && read < budget) {
      const item = m.pending.shift() as { type: string; id: string };
      const def = REGISTRY[item.type];
      if (!def || !def.verbs.includes("get")) {
        m.failures.push({ ...item, error: "no_read_route" });
        continue;
      }
      let el: Json;
      try {
        el = await ctx.client.request<Json>("GET", def.path, {
          id: item.id,
          granularity: def.backupGranularity,
        });
      } catch (err) {
        read++;
        if (!(err instanceof WorldAnvilApiError)) throw err;
        m.failures.push({ ...item, error: err.kind });
        continue;
      }
      read++;
      // Listed under this world, but its own world field says otherwise: not exported.
      const own = refId(el.world);
      if (own !== undefined && own !== world) {
        m.failures.push({ ...item, error: "other_world" });
        continue;
      }
      if (!SAFE.test(item.id)) {
        m.failures.push({ ...item, error: "unsafe_id" });
        continue;
      }
      this.save(dir, m, def.name, item.id, el);
      for (const t of childTypes(def.name)) {
        await this.walk(ctx, m, t, item.id);
        read++;
      }
      if (read % 10 === 0) this.writeManifest(dir, m);
    }
    if (!m.pending.length) {
      m.status = "complete";
      m.finishedAt = this.now().toISOString();
    }
    this.writeManifest(dir, m);
    return { dir, manifest: m, read, started };
  }

  /** Walk a list and queue what it holds. */
  private async walk(ctx: ToolContext, m: Manifest, t: TypeDef, parent: string) {
    if (!t.list) return;
    let items: Json[];
    let complete: boolean;
    try {
      ({ items, complete } = await ctx.client.listAll(t.list.path, parent));
    } catch (err) {
      if (!(err instanceof WorldAnvilApiError)) throw err;
      // A list route that does not answer (not found, forbidden) holds nothing to export.
      if (err.kind !== "not_found")
        m.failures.push({ type: t.name, id: parent, error: `list_${err.kind}` });
      return;
    }
    if (!complete) m.incompleteLists.push(`${t.name} under ${parent}`);
    const queued = new Set(m.pending.map((p) => `${p.type}:${p.id}`));
    for (const it of items) {
      const id = typeof it.id === "number" ? String(it.id) : typeof it.id === "string" ? it.id : "";
      if (!id || queued.has(`${t.name}:${id}`)) continue;
      queued.add(`${t.name}:${id}`);
      m.pending.push({ type: t.name, id });
    }
  }

  private save(dir: string, m: Manifest, type: string, id: string, el: Json) {
    const folder = join(dir, type);
    mkdirSync(folder, { recursive: true, mode: 0o700 });
    const file = join(folder, `${id}.json`);
    if (existsSync(file)) return;
    const element = Object.fromEntries(Object.entries(el).filter(([k]) => k !== "success"));
    m.bytes += this.writeJson(file, element);
    m.counts[type] = (m.counts[type] ?? 0) + 1;
    m.granularity[type] ??= getType(type).backupGranularity;
  }

  private writeManifest(dir: string, m: Manifest) {
    this.writeJson(join(dir, "manifest.json"), m);
  }

  /** Size on disk of an export folder, in bytes. */
  static sizeOf(dir: string): number {
    let total = 0;
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      const st = statSync(p);
      total += st.isDirectory() ? WorldExporter.sizeOf(p) : st.size;
    }
    return total;
  }
}
