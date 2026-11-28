/**
 * Delete every element recorded in the live-test ledger (for a run that
 * stopped halfway). Goes through the harness: only ledger elements of the
 * test world can be deleted.
 *
 *   WA_APP_KEY_FILE=/path/app-key WA_AUTH_TOKEN_FILE=/path/auth-token npm run test:live:cleanup
 */
import { describe, expect, it } from "vitest";
import { WorldAnvilApiError, WorldAnvilClient } from "../src/api/client.js";
import { loadSecrets } from "../src/config/secrets.js";
import { REGISTRY } from "../src/registry/index.js";
import { Ledger, TEST_PREFIX, createGuardedFetch, loadLiveConfig } from "./harness.js";

describe("live cleanup", () => {
  it("deletes every MCP-TEST- element in the ledger", async () => {
    for (const v of ["WA_APP_KEY_FILE", "WA_AUTH_TOKEN_FILE"]) {
      if (!process.env[v]) throw new Error(`Live tests read keys from files only: set ${v}.`);
    }
    const live = loadLiveConfig();
    const ledger = new Ledger(live.ledgerFile);
    const guard = createGuardedFetch(fetch, {
      testWorldId: live.testWorldId,
      ledger,
      readOnly: false,
    });
    const client = new WorldAnvilClient(loadSecrets(process.env), { fetch: guard.fetch });

    const entries = [...ledger.all].reverse(); // children were created after their parents
    let deleted = 0;
    let alreadyGone = 0;
    let failed = 0;
    for (const e of entries) {
      if (!e.title.startsWith(TEST_PREFIX)) {
        failed++;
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
          // forbidden or not_found on this spelling: try the next one
        }
      }
      if (outcome === "failed" && gone === paths.length) outcome = "gone";
      if (outcome === "deleted") {
        ledger.remove(e.id); // the harness only forgets it for a DELETE that answered ok
        deleted++;
      } else if (outcome === "gone") {
        ledger.remove(e.id);
        alreadyGone++;
      } else {
        failed++;
        console.log(
          `  could not delete a ${e.type} (tried /${paths.join(", /")}): delete it on the site`,
        );
      }
    }
    console.log(
      `\nLive cleanup — ledger entries ${entries.length}: deleted ${deleted}, already gone ${alreadyGone}, failed ${failed}; ` +
        `left in ledger ${ledger.all.length}; harness refused ${guard.refused.length}`,
    );
    expect(failed).toBe(0);
    expect(ledger.all).toHaveLength(0);
  });
});
