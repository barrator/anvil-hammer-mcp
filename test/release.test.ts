/** Release guards, offline: the version in package.json has its CHANGELOG section. */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const version = (JSON.parse(readFileSync("package.json", "utf8")) as { version: string }).version;

describe("release", () => {
  it("has a CHANGELOG section for the version in package.json", () => {
    const r = spawnSync("node", ["scripts/changelog-section.mjs", version], { encoding: "utf8" });
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout.trim().length).toBeGreaterThan(0);
  });

  it("refuses a version without a section", () => {
    const r = spawnSync("node", ["scripts/changelog-section.mjs", "99.99.99"], {
      encoding: "utf8",
    });
    expect(r.status).toBe(1);
  });
});
