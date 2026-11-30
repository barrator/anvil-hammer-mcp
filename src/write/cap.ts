/**
 * Write cap (stage F): at most WA_MAX_WRITES_PER_HOUR writes sent to World
 * Anvil in any rolling hour, shared by every session of the server. Every
 * write sent counts (create, update, restore, delete, the upserts), including
 * one World Anvil then refuses; a dry run or a refusal before sending does not.
 * The count survives a restart: it is seeded from the change journal.
 */
import { ToolError } from "../tools/context.js";

export const DEFAULT_MAX_WRITES_PER_HOUR = 60;
export const DEFAULT_MAX_BATCH_WRITES_PER_HOUR = 300;
export const DEFAULT_BATCH_MAX_OPERATIONS = 25;
export const WINDOW_MS = 3_600_000;

export class WriteCap {
  /** Times (ms) of the writes sent in the current window, oldest first. */
  private sent: number[];

  constructor(
    readonly limit: number,
    private readonly now: () => Date = () => new Date(),
    seed: number[] = [],
    /** How refusals name what is counted, and the setting that sets the limit. */
    private readonly names = {
      what: "write(s) sent to World Anvil",
      setting: "WA_MAX_WRITES_PER_HOUR",
    },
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
    this.checkRoom(1);
  }

  /**
   * Refuse unless `n` more writes fit in the current hour (a batch is checked
   * whole before its first write). Nothing is counted.
   */
  checkRoom(n: number): void {
    const t = this.now().getTime();
    this.drop(t);
    if (this.sent.length + n <= this.limit) return;
    if (n > this.limit)
      throw new ToolError(
        `Refused: ${n} writes is more than the hourly limit of ${this.limit} (${this.names.setting}). Nothing was sent.`,
      );
    // The moment enough of the writes of the last hour have left the window.
    const next = new Date((this.sent[this.sent.length + n - this.limit - 1] as number) + WINDOW_MS);
    const minutes = Math.max(1, Math.ceil((next.getTime() - t) / 60_000));
    const head =
      n === 1 ? "the write limit is reached" : `these ${n} writes do not fit in the hourly limit`;
    throw new ToolError(
      `Refused: ${head}: ${this.sent.length} ${this.names.what} in the last hour, ` +
        `limit ${this.limit} (${this.names.setting}). ${n === 1 ? "The next write" : "They"} ${n === 1 ? "is" : "are"} possible from ` +
        `${next.toISOString().slice(0, 19)}Z, in about ${minutes} min. Nothing was sent.`,
    );
  }

  /** Check, then count one write. Call it right before sending, with nothing awaited in between. */
  take(): void {
    this.check();
    this.sent.push(this.now().getTime());
  }
}
