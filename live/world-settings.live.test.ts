/**
 * Which of a world's settings does World Anvil store (stage L)? It changes the
 * TEST WORLD ITSELF, the one exception the owner made to the ledger rule: only
 * the fields listed here, one at a time, each put back before the next, and only
 * once a snapshot of the original values is on disk (live-test-world-snapshot.json,
 * gitignored). The snapshot is deleted when every value was found back; a run
 * that stopped half-way is repaired by the next one, which starts from it.
 *
 *   WA_APP_KEY_FILE=/path/app-key WA_AUTH_TOKEN_FILE=/path/auth-token npm run test:live:world-settings
 *
 * WA_LIVE_FIELDS=a,b limits the settings tested (then also those already writable).
 * Writes live-world-settings-report.json (gitignored): field names, results and shapes only.
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, it } from "vitest";
import type { Json } from "../src/api/client.js";
import { REGISTRY } from "../src/registry/index.js";
import { sameValue } from "../src/write/fields.js";
import { NEVER_TESTED_WORLD_FIELDS } from "./harness.js";
import { idOf, listType } from "./observe.js";
import { LiveReport } from "./report.js";
import { type LiveSession, openLiveSession } from "./session.js";
import {
  type FieldResult,
  type Target,
  candidates,
  putBack,
  readTarget,
  tryField,
} from "./try-field.js";

/** Counters, and what World Anvil itself decides about a world (featured, community, white label, membership). */
const NOT_SETTINGS = new Set([
  "countArticleLikes",
  "countComments",
  "views",
  "isCommunity",
  "isFeatured",
  "isStored",
  "isWhitelabel",
  "ownerMembershipPrototype",
]);
/** Values that must have a form. No real address: example.invalid never resolves. */
const VALUES: Record<string, unknown[]> = {
  displayJs: ["/* mcp test */"],
  prepareJs: ["/* mcp test */"],
  displayCss: ["/* mcp test */"],
  displayPanelCss: ["/* mcp test */"],
  webhookGlobal: ["https://example.invalid/mcp-test"],
  rpgsystems: [[]],
  // Refused or changed as free text in the first run: a year, a number, a version.
  timeCurrentYear: ["1250"],
  weight: ["7"],
  displayBootstrapVersion: ["4", "5", "3"],
};
const SNAPSHOT = resolve("live-test-world-snapshot.json");
const only = process.env.WA_LIVE_FIELDS?.split(",");
/** Set by World Anvil itself, or a counter: skipped even when named. */
const FIELDS = Object.entries(REGISTRY.world!.fields)
  .filter(([f, d]) => (only ? only.includes(f) : d.writeRefusal && !d.hidden))
  .filter(([f]) => !NOT_SETTINGS.has(f))
  .map(([f]) => f)
  .filter((f) => !NEVER_TESTED_WORLD_FIELDS.has(f));

const report = new LiveReport();
const results: Record<string, FieldResult> = {};
let s: LiveSession;
let world: Target;
let original: Json;

/** Put back every setting that differs from the snapshot; returns those still different. */
async function repair(): Promise<string[]> {
  const now = await readTarget(world);
  const left: string[] = [];
  for (const f of FIELDS)
    if (!sameValue(now[f], original[f]) && !(await putBack(world, f, original[f]))) left.push(f);
  return left;
}

beforeAll(async () => {
  s = await openLiveSession({
    worldSettings: { fields: new Set(FIELDS), snapshotFile: SNAPSHOT },
  });
  report.hide(s.testWorldId);
  world = { raw: s.raw, path: "world", id: s.testWorldId, granularity: "1" };
  if (existsSync(SNAPSHOT)) {
    original = (JSON.parse(readFileSync(SNAPSHOT, "utf8")) as { values: Json }).values;
    report.check("the earlier unfinished run is repaired", (await repair()).length === 0);
  } else {
    const now = await readTarget(world);
    original = Object.fromEntries(FIELDS.map((f) => [f, now[f] ?? null]));
    writeFileSync(SNAPSHOT, JSON.stringify({ world: s.testWorldId, values: original }), {
      mode: 0o600,
    });
  }
});

afterAll(async ({}, file) => {
  if (!s) return;
  if (original) {
    const left = await repair();
    report.check("every setting is back to its original value", left.length === 0, left.join(", "));
    if (!left.length) rmSync(SNAPSHOT);
  }
  report.check("harness refused no call", s.guard.refused.length === 0, s.guard.refused.join("; "));
  report.quirks.worldSettings = results;
  s.temp.finish(report, file);
  report.write("live-world-settings-report.json");
  for (const c of report.checks)
    console.log(`${c.ok ? "PASS" : "FAIL"}  ${c.name} ${c.detail ?? ""}`);
  report.assertAllPassed();
});

describe("live world settings", () => {
  it("writes, reads back and puts back each setting", async () => {
    const image = (await listType(report, s.raw, "image", s.testWorldId)).map(idOf).find(Boolean);
    const map = (await listType(report, s.raw, "map", s.testWorldId)).map(idOf).find(Boolean);
    if (image) VALUES.globalcover = [{ id: image }];
    if (map) VALUES.worldmap = [{ id: map }, map];
    for (const f of FIELDS) {
      const values = VALUES[f] ?? candidates(REGISTRY.world!.fields[f]!.kind, original[f]);
      results[f] = await tryField(world, f, values, original);
      if (results[f].restored === false) {
        report.quirks.stoppedAt = f;
        break; // Not put back: stop there, afterAll tries again and reports it.
      }
    }
    console.log(`${Object.keys(results).length} setting(s) tested`);
  }, 1_800_000);
});
