/**
 * Stage F discovered-ID test, in the test world only, through the harness.
 *
 * 1. Read-only: wa_describe with learn_ids reads the test world's organization,
 *    location, settlement and rank articles at granularity 2 and fills the
 *    server's (temporary) ID cache. The report keeps kinds, counts and field
 *    keys only: never an ID or a title.
 * 2. Writes: one MCP-TEST- organization whose type is given by NAME, and one
 *    MCP-TEST- settlement whose (location) type is given by name; each is read
 *    back to check World Anvil stored the right type, then deleted (backed up
 *    first).
 *
 * The test world needs at least one organization and one settlement or
 * location with a type set in the editor; the report says so otherwise.
 *
 *   WA_APP_KEY_FILE=/path/app-key WA_AUTH_TOKEN_FILE=/path/auth-token npm run test:live:ids
 *
 * If it stops halfway, npm run test:live:cleanup deletes what is left in the ledger.
 * Writes live-ids-report.json (gitignored) and prints a summary with no real data.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, it } from "vitest";
import type { Json } from "../src/api/client.js";
import { templatesWithInternalIds } from "../src/ids/learn.js";
import { templateOf } from "../src/ids/resolve.js";
import { LiveReport } from "./report.js";
import {
  type LiveSession,
  checkPrivateDraft,
  createdId,
  openLiveSession,
  storedIn,
} from "./session.js";

const REPORT_FILE = process.env.WA_LIVE_IDS_REPORT ?? "live-ids-report.json";
const report = new LiveReport();
let s: LiveSession;
const created: { type: string; id: string }[] = [];

interface CacheFile {
  kinds: Record<string, Record<string, { title: string }>>;
  fields: Record<string, string>;
}
/** The run's cache file; empty (not an error) when nothing was learned, so the checks below say why. */
const cache = (): CacheFile => {
  const file = join(s.indexDir, "ids.json");
  if (!existsSync(file)) return { kinds: {}, fields: {} };
  return JSON.parse(readFileSync(file, "utf8")) as CacheFile;
};

beforeAll(async () => {
  s = await openLiveSession();
  report.hide(s.testWorldId);
});

afterAll(async ({}, file) => {
  if (!s) return;
  report.hide(...created.map((c) => c.id));
  let deleted = 0;
  for (const el of [...created].reverse()) {
    await s.call("wa_get", { type: el.type, id: el.id }).catch(() => undefined);
    const r = await s.call("wa_delete", { type: el.type, id: el.id }).catch((e: Error) => ({
      isError: true,
      text: e.message,
    }));
    if (!r.isError && /-delete\.json/.test(r.text)) deleted++;
    else report.check(`cleanup: delete ${el.type}`, false, r.text);
  }
  report.check(
    "cleanup: every created element deleted, each backed up first",
    deleted === created.length,
    `${deleted}/${created.length}`,
  );
  report.check(
    "harness refused no call",
    s.guard.refused.length === 0,
    s.guard.refused.join("; ") || undefined,
  );
  // Temporary folders: deleted when everything passed, kept (path in the summary) otherwise.
  s.temp.finish(report, file);
  report.write(REPORT_FILE);
  console.log(`\n${report.summary()}\n\nFull report: ${REPORT_FILE}`);
  report.assertAllPassed();
});

describe("live discovered IDs", () => {
  it("learns the test world's internal types (read-only)", async () => {
    // How many articles of the typed templates does the test world hold? (Template from entityClass:
    // list entries carry no templateType.)
    const typed = new Set(templatesWithInternalIds());
    const { items } = await s.raw.listAll("world/articles", s.testWorldId);
    const candidates = items.filter((it) => typed.has(templateOf(it) ?? "")).length;
    report.quirks.typedArticlesInTestWorld = candidates;
    let calls = 0;
    let read = 0;
    let done = false;
    while (!done && calls < 20) {
      const r = await s.call("wa_describe", { learn_ids: true, world_id: s.testWorldId });
      calls++;
      report.check(`learn_ids call ${calls} answered`, !r.isError, r.isError ? r.text : undefined);
      if (r.isError) return;
      read += Number(/Read (\d+) article\(s\)/.exec(r.text)?.[1] ?? 0);
      done = /Every article that can carry a type has been read/.test(r.text);
    }
    report.check("learn_ids finished", done, `${calls} call(s)`);
    report.quirks.learnIdsRead = read;
    report.check(
      "learn_ids read the test world's typed articles",
      candidates === 0 || read > 0,
      `read ${read} of ${candidates} article(s) of the typed templates`,
    );
    const c = cache();
    report.quirks.learnedKinds = Object.fromEntries(
      Object.entries(c.kinds).map(([k, byId]) => [k, Object.keys(byId).length]),
    );
    report.quirks.learnedFields = c.fields;
    report.check(
      "at least one OrganizationType learned",
      Object.keys(c.kinds.OrganizationType ?? {}).length > 0,
      "set a type on an organization of the test world in the editor, then run again",
    );
    report.check(
      "at least one LocationType learned",
      Object.keys(c.kinds.LocationType ?? {}).length > 0,
      "set a type on a settlement or a location of the test world in the editor, then run again",
    );
  });

  for (const [template, kind] of [
    ["organization", "OrganizationType"],
    ["settlement", "LocationType"],
  ] as const) {
    it(`creates an MCP-TEST- ${template} whose type is given by name`, async () => {
      const known = Object.values(cache().kinds[kind] ?? {});
      const title = known[0]?.title;
      if (!title) {
        report.quirks[`${template} type by name`] = `not tried: no ${kind} learned`;
        return;
      }
      const r = await s.call("wa_create_article", {
        world_id: s.testWorldId,
        title: `${s.tag}${template} typed by name`,
        template,
        links: { type: title },
      });
      const id = r.isError ? undefined : createdId(r.text);
      report.check(
        `create: ${template} with its type by name`,
        Boolean(id),
        r.isError ? r.text : undefined,
      );
      if (!id) return;
      report.hide(id);
      created.push({ type: "article", id });
      await checkPrivateDraft(report, s.raw, "article", id);
      report.check(
        `${template}: the name was resolved to a learned ${kind}`,
        new RegExp(`is the ${kind} `).test(r.text),
      );
      report.check(`${template}: type stored (read-back)`, storedIn(r.text).includes("type"));
      const el = await s.raw.request<Json>("GET", "article", { id, granularity: "2" });
      const t = el.type as Json | undefined;
      // Compared here, never written to the report.
      report.check(
        `${template}: World Anvil returns the type that was named`,
        Boolean(t && t.title === title && t.entityClass === kind),
        t ? `entityClass ${String(t.entityClass)}` : "no type returned",
      );
    });
  }
});
