/**
 * Change journal (stage F): one JSON line per write sent to World Anvil, in
 * <log dir>/journal-YYYY-MM-DD.jsonl (UTC day), files 0600, folder 0700.
 *
 * A value of 200 characters or less is kept whole. A longer one keeps only its
 * length, a short SHA-256 and, for text, how many characters were added and
 * removed: never an excerpt. The full element is in the backup the entry names.
 * Every line goes through the redactor. Format: docs/journal.md.
 */
import { createHash } from "node:crypto";
import {
  appendFileSync,
  closeSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  unlinkSync,
} from "node:fs";
import { join } from "node:path";
import type { Json } from "../api/client.js";
import type { Redactor } from "../redact.js";

export const SHORT_VALUE_MAX = 200;
export const DEFAULT_JOURNAL_RETENTION_DAYS = 180;
const FILE = /^journal-(\d{4}-\d{2}-\d{2})\.jsonl$/;
const DAY_MS = 86_400_000;

export type JournalAction = "create" | "update" | "restore" | "recreate" | "delete";

/** A long value: its length in characters and the first 12 hex digits of its SHA-256, never its text. */
export interface Digest {
  chars: number;
  sha256: string;
}

export interface FieldChange {
  before?: unknown;
  after?: unknown;
  /** Long text only: characters added and removed (the changed region between before and after). */
  added?: number;
  removed?: number;
}

export interface JournalEntry {
  ts: string;
  tool?: string;
  /** Writes of a batch: the batch's ID and the operation's rank (from 1). */
  batch?: string;
  op?: number;
  action: JournalAction;
  type: string;
  id?: string;
  world: string;
  /**
   * ok: sent and accepted (read back, except a delete); unverified: accepted
   * but not read back; failed: refused by World Anvil or the call failed.
   */
  result: "ok" | "unverified" | "failed";
  /** Error kind (never the message). */
  error?: string;
  /** Backup taken before the write (wa_restore's backup_id). */
  backup?: string;
  fields?: Record<string, FieldChange>;
  /** From the read-back: fields sent but not stored, and fields stored with another value. */
  ignored?: string[];
  different?: string[];
}

const text = (v: unknown) => (typeof v === "string" ? v : JSON.stringify(v));

/** The value as the journal keeps it: whole when short, else a digest. */
export function journalValue(v: unknown): unknown {
  const t = text(v);
  if (t.length <= SHORT_VALUE_MAX) return v;
  return {
    chars: t.length,
    sha256: createHash("sha256").update(t).digest("hex").slice(0, 12),
  } satisfies Digest;
}

/** Characters removed from `a` and added in `b`, outside their common start and end. */
export function textDelta(a: string, b: string): { added: number; removed: number } {
  const max = Math.min(a.length, b.length);
  let p = 0;
  while (p < max && a[p] === b[p]) p++;
  let s = 0;
  while (s < max - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
  return { added: b.length - p - s, removed: a.length - p - s };
}

/**
 * One change per field sent. `before`: the element before the write (updates);
 * `after`: the element read back, else the values sent. `world` is the
 * entry's own field, so it is left out.
 */
export function fieldChanges(sent: Json, before?: Json, after?: Json): Record<string, FieldChange> {
  const out: Record<string, FieldChange> = {};
  for (const k of Object.keys(sent)) {
    if (k === "world") continue;
    const b = before ? before[k] : undefined;
    const a = after ? after[k] : sent[k];
    const c: FieldChange = {};
    if (b !== undefined) c.before = journalValue(b);
    if (a !== undefined) c.after = journalValue(a);
    const long = text(b ?? "").length > SHORT_VALUE_MAX || text(a ?? "").length > SHORT_VALUE_MAX;
    if (
      long &&
      (b === undefined || typeof b === "string") &&
      (a === undefined || typeof a === "string")
    )
      Object.assign(c, textDelta(b ?? "", a ?? ""));
    out[k] = c;
  }
  return out;
}

export class ChangeJournal {
  private warned = false;
  private prunedDay?: string;

  constructor(
    readonly dir: string,
    private readonly retentionDays: number,
    private readonly redactor: Redactor,
    private readonly now: () => Date = () => new Date(),
  ) {}

  /**
   * Before a write is sent: can today's file be opened for appending? Creates
   * the folder (0700) and the file (0600) when missing. Returns why not, as an
   * error code, or undefined when it can.
   */
  cannotWrite(): string | undefined {
    const day = this.now().toISOString().slice(0, 10);
    try {
      mkdirSync(this.dir, { recursive: true, mode: 0o700 });
      closeSync(openSync(join(this.dir, `journal-${day}.jsonl`), "a", 0o600));
      return undefined;
    } catch (err) {
      return (err as NodeJS.ErrnoException).code ?? "unknown error";
    }
  }

  /** Append one entry. False if it could not be written (a warning is printed once). */
  record(entry: Omit<JournalEntry, "ts">): boolean {
    const ts = this.now().toISOString();
    const day = ts.slice(0, 10);
    if (this.prunedDay !== day) this.prune();
    const line = this.redactor.redact(JSON.stringify({ ts, ...entry }));
    try {
      mkdirSync(this.dir, { recursive: true, mode: 0o700 });
      appendFileSync(join(this.dir, `journal-${day}.jsonl`), `${line}\n`, { mode: 0o600 });
      return true;
    } catch (err) {
      if (!this.warned) {
        this.warned = true;
        console.error(
          `[anvil-hammer-mcp] Cannot write the change journal in ${this.dir}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
      return false;
    }
  }

  /**
   * Times (ms) of the writes journaled since `sinceMs` (today's and yesterday's
   * files), to seed the caps: single writes, or batch writes (`batch: true`).
   */
  recentTimes(sinceMs: number, batch = false): number[] {
    const times: number[] = [];
    const today = this.now().getTime();
    for (const t of [today - DAY_MS, today]) {
      const name = `journal-${new Date(t).toISOString().slice(0, 10)}.jsonl`;
      let raw: string;
      try {
        raw = readFileSync(join(this.dir, name), "utf8");
      } catch {
        continue;
      }
      for (const line of raw.split("\n")) {
        if (!line.trim()) continue;
        try {
          const e = JSON.parse(line) as { ts?: unknown; batch?: unknown };
          const at = Date.parse(String(e.ts));
          if (Number.isFinite(at) && at > sinceMs && (e.batch !== undefined) === batch)
            times.push(at);
        } catch {
          // A damaged line is skipped.
        }
      }
    }
    return times;
  }

  /** Delete day files older than the retention period (by the date in the name). */
  prune(): number {
    this.prunedDay = this.now().toISOString().slice(0, 10);
    const cutoff = this.now().getTime() - this.retentionDays * DAY_MS;
    let names: string[];
    try {
      names = readdirSync(this.dir);
    } catch {
      return 0;
    }
    let removed = 0;
    for (const name of names) {
      const m = FILE.exec(name);
      if (!m) continue;
      // A day file is kept until its whole day is older than the cutoff.
      if (Date.parse(`${m[1]}T00:00:00Z`) + DAY_MS <= cutoff) {
        try {
          unlinkSync(join(this.dir, name));
          removed++;
        } catch {
          // Left for the next pass.
        }
      }
    }
    return removed;
  }
}
