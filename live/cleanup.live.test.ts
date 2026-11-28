/**
 * Delete every element recorded in the live-test ledger (for a run that
 * stopped halfway, or after a visual check). Goes through the harness: only
 * ledger elements of the test world can be deleted.
 *
 *   WA_APP_KEY_FILE=/path/app-key WA_AUTH_TOKEN_FILE=/path/auth-token npm run test:live:cleanup
 *
 * An element the API cannot delete can be dropped from the ledger only (no call
 * to World Anvil); it must then be deleted on the site:
 *
 *   WA_LIVE_FORGET=<id>[,<id>] WA_APP_KEY_FILE=... WA_AUTH_TOKEN_FILE=... npm run test:live:cleanup
 *
 * Writes live-cleanup-report.json (gitignored): counts and element types only.
 */
import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { WorldAnvilApiError, WorldAnvilClient } from "../src/api/client.js";
import { loadSecrets } from "../src/config/secrets.js";
import { REGISTRY } from "../src/registry/index.js";
import { Ledger, TEST_PREFIX, createGuardedFetch, loadLiveConfig } from "./harness.js";

const REPORT_FILE = process.env.WA_LIVE_CLEANUP_REPORT ?? "live-cleanup-report.json";

describe("live cleanup", () => {
  it("deletes every MCP-TEST- element in the ledger", async () => {
    for (const v of ["WA_APP_KEY_FILE", "WA_AUTH_TOKEN_FILE"]) {
      if (!process.env[v]) throw new Error(`Live tests read keys from files only: set ${v}.`);
    }
    const live = loadLiveConfig();
    const ledger = new Ledger(live.ledgerFile);

    // Entries to drop without deleting (WA_LIVE_FORGET): only ids that are in the ledger.
    const toForget = (process.env.WA_LIVE_FORGET ?? "")
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
    const { forgotten, unknown } = ledger.forget(toForget);
    if (unknown.length)
      throw new Error(`WA_LIVE_FORGET names ${unknown.length} id(s) that are not in the ledger.`);

    const guard = createGuardedFetch(fetch, {
      testWorldId: live.testWorldId,
      ledger,
      readOnly: false,
    });
    const client = new WorldAnvilClient(loadSecrets(process.env), { fetch: guard.fetch });

    const entries = [...ledger.all].reverse(); // children were created after their parents
    let deleted = 0;
    let alreadyGone = 0;
    const failedTypes: string[] = [];
    for (const e of entries) {
      if (!e.title.startsWith(TEST_PREFIX)) {
        failedTypes.push(e.type);
        continue;
      }
      // The registry's route first, then its other spellings (e.g. variable_collection).
      const def = Object.values(REGISTRY).find((d) => d.name === e.type || d.path === e.type);
      const paths = [...new Set([def?.path ?? e.type, ...(def?.altPaths ?? [])])];
      let outcome: "deleted" | "gone" | "failed" = "failed";
      let gone = 0;
      for (const path of paths) {
        try {
          await client.request("DELETE", path, { id: e.id });
          outcome = "deleted";
          break;
        } catch (err) {
          if (err instanceof WorldAnvilApiError && err.kind === "not_found") gone++;
          // forbidden or not found on this spelling: try the next one
        }
      }
      if (outcome === "failed" && gone === paths.length) outcome = "gone";
      if (outcome === "deleted") {
        ledger.remove(e.id); // the harness already forgets it after a DELETE that answered ok
        deleted++;
      } else if (outcome === "gone") {
        ledger.remove(e.id);
        alreadyGone++;
      } else {
        failedTypes.push(e.type);
        console.log(
          `  could not delete a ${e.type} (tried /${paths.join(", /")}). If the API cannot delete it, ` +
            "delete it on the site, then drop it from the ledger with WA_LIVE_FORGET=<id>.",
        );
      }
    }

    const report = {
      generatedAt: new Date().toISOString(),
      ledgerEntries: entries.length + forgotten.length,
      deleted,
      alreadyGone,
      failed: failedTypes,
      forgottenWithoutDeleting: forgotten.map((f) => ({ type: f.type, createdAt: f.createdAt })),
      leftInLedger: ledger.all.length,
      harnessRefused: guard.refused.length,
    };
    writeFileSync(REPORT_FILE, JSON.stringify(report, null, 2) + "\n");
    console.log(
      `\nLive cleanup — ledger entries ${report.ledgerEntries}: deleted ${deleted}, already gone ${alreadyGone}, ` +
        `failed ${failedTypes.length}, forgotten without deleting ${forgotten.length}` +
        `${forgotten.length ? ` (${forgotten.map((f) => f.type).join(", ")}: delete on the site if still there)` : ""}; ` +
        `left in ledger ${ledger.all.length}; harness refused ${guard.refused.length}\nReport: ${REPORT_FILE}`,
    );
    expect(failedTypes).toEqual([]);
    expect(ledger.all).toHaveLength(0);
  });
});
