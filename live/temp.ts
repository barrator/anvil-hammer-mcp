/**
 * Temporary folders of one live run, all in one folder: ahm-live-<name>-XXXXXX
 * (backups of MCP-TEST- elements, the index, the run's journal, exports,
 * second servers). At the end the folder is deleted when every check of the
 * report and every test of the file passed; otherwise it is kept for
 * diagnosis, and its path is recorded in the report and printed in the summary.
 */
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { LiveReport } from "./report.js";

/** A Vitest task (test, suite or file), as far as its outcome goes. */
export interface TaskLike {
  result?: { state?: string; errors?: readonly unknown[] };
  tasks?: readonly TaskLike[];
}

/** Did this task, or any task inside it, fail (a test, or a hook with an error)? */
export function anyFailed(task: TaskLike | undefined): boolean {
  if (!task) return false;
  if (task.result?.state === "fail" || task.result?.errors?.length) return true;
  return (task.tasks ?? []).some(anyFailed);
}

export class LiveTemp {
  readonly root: string;

  constructor(name: string) {
    this.root = mkdtempSync(join(tmpdir(), `ahm-live-${name}-`));
  }

  /** A sub-folder, created (0700). */
  dir(name: string): string {
    const d = join(this.root, name);
    mkdirSync(d, { recursive: true, mode: 0o700 });
    return d;
  }

  /** A new sub-folder with a unique name (one per extra server). */
  unique(prefix: string): string {
    return mkdtempSync(join(this.root, `${prefix}-`));
  }

  /**
   * End of the run: delete everything when the run passed (no failed check in
   * the report, no failed test or hook in the file), otherwise keep it and
   * record its path in the report. Returns true when the folder is kept.
   */
  finish(report: LiveReport, file?: TaskLike): boolean {
    if (report.failed.length || anyFailed(file)) {
      report.keep(this.root);
      return true;
    }
    rmSync(this.root, { recursive: true, force: true });
    return false;
  }
}
