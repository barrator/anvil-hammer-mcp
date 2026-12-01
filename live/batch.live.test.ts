/**
 * Stage G batch test, in the test world only, through the harness.
 *
 * 1. Learns an organization type by name (learn_ids, read-only).
 * 2. Creates an MCP-TEST- subscriber group (single write).
 * 3. Batch A: two upsert_article organizations (typed by name, with the group
 *    and a sidebar) and one person: dry run (nothing written), then the run
 *    with its token. Each element is read back: private, draft, type, group.
 * 4. The same upserts again: they target the articles just created (no duplicate).
 * 5. Batch B: three updates; one article is changed by a single write between
 *    the dry run and the run: the batch stops on it, the next is not run.
 * 6. A changed list and a reused token are refused.
 * 7. Batch C with on_error "continue". Then everything is deleted (backed up first).
 *
 *   WA_APP_KEY_FILE=/path/app-key WA_AUTH_TOKEN_FILE=/path/auth-token npm run test:live:batch
 *
 * The client of this test declares no elicitation: the token path is tested.
 * If it stops halfway, npm run test:live:cleanup deletes what is left in the ledger.
 * Writes live-batch-report.json (gitignored) and prints a summary with no real data.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, it } from "vitest";
import type { Json } from "../src/api/client.js";
import { LiveReport } from "./report.js";
import { type LiveSession, checkPrivateDraft, createdId, openLiveSession } from "./session.js";

const REPORT_FILE = process.env.WA_LIVE_BATCH_REPORT ?? "live-batch-report.json";
const report = new LiveReport();
let s: LiveSession;
const created: { type: string; id: string }[] = [];
let typeName: string | undefined;
let group: string | undefined;
const ids: Record<string, string> = {};

type Report = { op: number; result: string; id?: string; reason?: string };
function reportsOf(text: string): Report[] {
  const m =
    /<untrusted_world_content source="batch:[^"]+">\n([\s\S]*?)\n<\/untrusted_world_content>/.exec(
      text,
    );
  if (!m) return [];
  const v = JSON.parse(m[1] as string) as Report[] | { operations: Report[] };
  return Array.isArray(v) ? v : v.operations;
}
const tokenOf = (text: string) => /confirm: "([A-Za-z0-9_-]{20,})"/.exec(text)?.[1];
const results = (text: string) => reportsOf(text).map((r) => r.result);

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

describe("live batch", () => {
  it("learns an organization type and creates a test subscriber group", async () => {
    for (let i = 0; i < 20; i++) {
      const r = await s.call("wa_describe", { learn_ids: true, world_id: s.testWorldId });
      if (r.isError || /Every article that can carry a type has been read/.test(r.text)) break;
    }
    const file = join(s.indexDir, "ids.json");
    const cache = existsSync(file)
      ? (JSON.parse(readFileSync(file, "utf8")) as {
          kinds: Record<string, Record<string, { title: string }>>;
        })
      : { kinds: {} };
    typeName = Object.values(cache.kinds.OrganizationType ?? {})[0]?.title;
    report.check(
      "an OrganizationType was learned",
      Boolean(typeName),
      "set a type on an organization of the test world in the editor",
    );
    const g = await s.call("wa_create", {
      type: "subscribergroup",
      data: { title: `${s.tag}batch readers`, world: { id: s.testWorldId } },
    });
    group = g.isError ? undefined : createdId(g.text);
    report.check("create: test subscriber group", Boolean(group), g.isError ? g.text : undefined);
    if (group) {
      report.hide(group);
      created.push({ type: "subscribergroup", id: group });
    }
  });

  it("batch A: dry run writes nothing, the run creates private drafts typed by name", async () => {
    if (!typeName || !group) return;
    const ops = [1, 2].map((n) => ({
      op: "upsert_article",
      title: `${s.tag}batch org ${n}`,
      template: "organization",
      links: { type: typeName!, subscribergroups: [group!] },
      fields: { sidebarcontent: "--Motto::Invented motto--\n--Founded::Year 1--" },
    }));
    const all = [
      ...ops,
      { op: "create_article", title: `${s.tag}batch person`, template: "person" },
    ];
    const dry = await s.call("wa_batch", { world_id: s.testWorldId, operations: all });
    report.check("A: dry run answered", !dry.isError, dry.isError ? dry.text : undefined);
    report.check(
      "A: dry run plans three creates",
      results(dry.text).join() === "would_create,would_create,would_create",
      results(dry.text).join(),
    );
    const { items } = await s.raw.listAll("world/articles", s.testWorldId);
    report.check(
      "A: the dry run wrote nothing",
      !items.some((it) => typeof it.title === "string" && it.title.startsWith(`${s.tag}batch`)),
    );
    const token = tokenOf(dry.text);
    report.check("A: a token was issued", Boolean(token));
    if (!token) return;
    const run = await s.call("wa_batch", {
      world_id: s.testWorldId,
      operations: all,
      confirm: token,
    });
    const r = reportsOf(run.text);
    report.check(
      "A: three done",
      results(run.text).join() === "done,done,done",
      run.isError ? run.text : results(run.text).join(),
    );
    for (const [i, key] of ["org1", "org2", "person"].entries()) {
      const id = r[i]?.id;
      if (!id) continue;
      ids[key] = id;
      report.hide(id);
      created.push({ type: "article", id });
      await checkPrivateDraft(report, s.raw, "article", id);
    }
    if (ids.org1) {
      const el = await s.raw.request<Json>("GET", "article", { id: ids.org1, granularity: "2" });
      const t = el.type as Json | undefined;
      report.check("A: the type named is stored", Boolean(t && t.title === typeName));
      const groups = (el.subscribergroups as Json[] | undefined) ?? [];
      report.check(
        "A: the subscriber group is stored",
        groups.some((g) => g.id === group),
      );
    }

    const again = await s.call("wa_batch", { world_id: s.testWorldId, operations: ops });
    const rr = reportsOf(again.text);
    report.check(
      "A again: the upserts target the articles created, no duplicate",
      rr.length === 2 &&
        rr.every((x) => x.result === "would_update" || x.result === "ignored") &&
        rr[0]?.id === ids.org1 &&
        rr[1]?.id === ids.org2,
      rr.map((x) => x.result).join(),
    );
  });

  it("batch B: stops cleanly on an element changed after the dry run", async () => {
    if (!ids.org1 || !ids.org2 || !ids.person) return;
    const ops = [
      {
        op: "update_article",
        id: ids.org1,
        remove_sidebar_lines: { sidebarcontent: ["Motto"] },
        append: { content: "Invented paragraph added by a batch." },
      },
      { op: "update_article", id: ids.org2, title: `${s.tag}batch org 2 renamed` },
      { op: "update_article", id: ids.person, fields: { nickname: "Invented nickname" } },
    ];
    const dry = await s.call("wa_batch", { world_id: s.testWorldId, operations: ops });
    const token = tokenOf(dry.text);
    report.check(
      "B: dry run plans three updates",
      results(dry.text).join() === "would_update,would_update,would_update",
      results(dry.text).join(),
    );
    if (!token) return;
    // A change between the dry run and the run (a single write, as someone else would do).
    await s.call("wa_get", { type: "article", id: ids.org2 });
    const unit = await s.call("wa_update_article", {
      id: ids.org2,
      fields: { motto: "Changed in between" },
    });
    report.check("B: single write in between", !unit.isError, unit.isError ? unit.text : undefined);
    const run = await s.call("wa_batch", {
      world_id: s.testWorldId,
      operations: ops,
      confirm: token,
    });
    const r = reportsOf(run.text);
    report.check(
      "B: done, refused, not run",
      results(run.text).join() === "done,refused,not_run",
      results(run.text).join(),
    );
    report.check(
      "B: the refusal says the element changed since the dry run",
      /since the batch's dry run/.test(r[1]?.reason ?? ""),
    );
    const el = await s.raw.request<Json>("GET", "article", { id: ids.org1, granularity: "2" });
    const side = typeof el.sidebarcontent === "string" ? el.sidebarcontent : "";
    report.check(
      "B: the sidebar line is gone, the other kept",
      !side.includes("--Motto::") && side.includes("--Founded::Year 1--"),
    );
  });

  it("refuses a changed list and a reused token; batch C continues past a refusal", async () => {
    if (!ids.org2 || !ids.person) return;
    const ops = [{ op: "update_article", id: ids.person, fields: { nickname: "Second nickname" } }];
    const token = tokenOf(
      (await s.call("wa_batch", { world_id: s.testWorldId, operations: ops })).text,
    );
    if (!token) {
      report.check("C: a token was issued", false);
      return;
    }
    const changed = [{ op: "update_article", id: ids.person, fields: { nickname: "Other" } }];
    const bad = await s.call("wa_batch", {
      world_id: s.testWorldId,
      operations: changed,
      confirm: token,
    });
    report.check(
      "a changed list is refused",
      /differ from the ones the dry run checked/.test(bad.text),
    );
    const reused = await s.call("wa_batch", {
      world_id: s.testWorldId,
      operations: ops,
      confirm: token,
    });
    report.check("the token is then invalid", /token is unknown, already used/.test(reused.text));

    const c = [
      { op: "update_article", id: ids.org2, fields: { motto: "Batch C motto" } },
      { op: "update_article", id: ids.person, fields: { nickname: "Batch C nickname" } },
    ];
    const t = tokenOf((await s.call("wa_batch", { world_id: s.testWorldId, operations: c })).text);
    if (!t) {
      report.check("C: a token was issued", false);
      return;
    }
    await s.call("wa_get", { type: "article", id: ids.org2 });
    await s.call("wa_update_article", { id: ids.org2, fields: { motto: "Changed again" } });
    const run = await s.call("wa_batch", {
      world_id: s.testWorldId,
      operations: c,
      confirm: t,
      on_error: "continue",
    });
    report.check(
      "C: refused, then done (continue)",
      results(run.text).join() === "refused,done",
      results(run.text).join(),
    );
  });
});
