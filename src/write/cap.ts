/**
 * Write cap (stage F): at most WA_MAX_WRITES_PER_HOUR writes sent to World
 * Anvil in any rolling hour, shared by every session of the server. Every
 * write sent counts (create, update, restore, delete, the upserts), including
 * one World Anvil then refuses; a dry run or a refusal before sending does not.
 * The count survives a restart: it is seeded from the change journal.
 */
import { ToolError } from "../tools/context.js";

export const DEFAULT_MAX_WRITES_PER_HOUR = 60;
export const WINDOW_MS = 3_600_000;

export class WriteCap {
  /** Times (ms) of the writes sent in the current window, oldest first. */
  private sent: number[];

  constructor(
    readonly limit: number,
    private readonly now: () => Date = () => new Date(),
    seed: number[] = [],
  ) {
    this.sent = seed.filter(Number.isFinite).sort((a, b) => a - b);
  }

  private drop(t: number) {
    while (this.sent.length && (this.sent[0] as number) <= t - WINDOW_MS) this.sent.shift();
  }

  /** Writes sent in the last hour. */
  used(): number {
    this.drop(this.now().getTime());
    return this.sent.length;
  }

  /** Refuse if the limit is reached. Nothing is counted. */
  check(): void {
    const t = this.now().getTime();
    this.drop(t);
    if (this.sent.length < this.limit) return;
    const next = new Date((this.sent[0] as number) + WINDOW_MS);
    const minutes = Math.max(1, Math.ceil((next.getTime() - t) / 60_000));
    throw new ToolError(
      `Refused: the write limit is reached: ${this.sent.length} write(s) sent to World Anvil in the last hour, ` +
        `limit ${this.limit} (WA_MAX_WRITES_PER_HOUR). The next write is possible from ` +
        `${next.toISOString().slice(0, 19)}Z, in about ${minutes} min. Nothing was sent.`,
    );
  }

  /** Check, then count one write. Call it right before sending, with nothing awaited in between. */
  take(): void {
    this.check();
    this.sent.push(this.now().getTime());
  }
}
