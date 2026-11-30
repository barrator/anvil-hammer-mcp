/**
 * Privacy guard (offline, in CI): no tracked file may hold a UUID that is not
 * obviously invented. Real World Anvil element IDs are UUIDs; fixtures use fake
 * ones. A new fake UUID must be added to the list below on purpose.
 * The owner's own terms (world names, real IDs, people) are checked by
 * `npm run privacy-scan`, which is run by hand because the terms are private.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** Invented UUIDs used in fixtures, docs and examples. */
const FAKE_UUIDS = new Set(["0a1b2c3d-1111-2222-3333-444455556666"]);
/** 00000000-0000-0000-0000-00000000000N style placeholders. */
const ZEROS = /^0{8}-0{4}-0{4}-0{4}-0{7}[0-9a-f]{5}$/i;
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

function trackedFiles(): string[] {
  return execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0").filter(Boolean);
}

describe("privacy guard", () => {
  it("holds no UUID in tracked files except obviously invented ones", () => {
    const found: string[] = [];
    for (const path of trackedFiles()) {
      let text: string;
      try {
        text = readFileSync(path, "utf8");
      } catch {
        continue; // deleted in the working tree
      }
      for (const uuid of text.match(UUID) ?? []) {
        if (FAKE_UUIDS.has(uuid.toLowerCase()) || ZEROS.test(uuid)) continue;
        found.push(`${path}: ${uuid.slice(0, 8)}…`);
      }
    }
    expect(found).toEqual([]);
  });

  it("keeps the owner's private files out of git", () => {
    const ignored = (path: string) => {
      try {
        execFileSync("git", ["check-ignore", "-q", path]);
        return true;
      } catch {
        return false;
      }
    };
    for (const path of [
      "privacy-terms.txt",
      "live-test.config.json",
      "live-test.ledger.json",
      "live-types-report.json",
      "live-search-report.json",
      "live-batch-report.json",
      "live-model-report.json",
      "live-export-report.json",
      "live-check-report.json",
      ".env",
      "secrets/wa_app_key",
    ])
      expect(ignored(path), path).toBe(true);
    expect(ignored("live-test.config.example.json")).toBe(false);
  });
});
