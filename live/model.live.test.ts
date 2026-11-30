/**
 * Stage G model test, in the test world only, through the harness.
 *
 * 1. Learns an organization type by name (learn_ids, read-only).
 * 2. Creates an MCP-TEST- category, subscriber group and model organization
 *    (typed, in the category, restricted to the group, tagged, with a sidebar
 *    skeleton).
 * 3. wa_create_article with model_id: the dry run shows what is copied and
 *    writes nothing; the article is then created and read back (category,
 *    group, type, tags, sidebar, private, draft); the model is unchanged.
 * 4. The same from a batch.
 * 5. Everything is deleted (backed up first).
 *
 *   WA_APP_KEY_FILE=/path/app-key WA_AUTH_TOKEN_FILE=/path/auth-token npm run test:live:model
 *
 * If it stops halfway, npm run test:live:cleanup deletes what is left in the ledger.
 * Writes live-model-report.json (gitignored) and prints a summary with no real data.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, it } from "vitest";
import type { Json } from "../src/api/client.js";
import { LiveReport } from "./report.js";
import { type LiveSession, checkPrivateDraft, createdId, openLiveSession } from "./session.js";

const REPORT_FILE = process.env.WA_LIVE_MODEL_REPORT ?? "live-model-report.json";
const SIDEBAR = "--Founded::--\n--Motto::--";
/** An icon on the model: observed, not required (no live write has confirmed icon yet). */
const ICON = "ra ra-castle";
const report = new LiveReport();
let s: LiveSession;
const created: { type: string; id: string }[] = [];
let category: string | undefined;
let group: string | undefined;
let model: string | undefined;
let typeName: string | undefined;

const tokenOf = (text: string) => /confirm: "([A-Za-z0-9_-]{20,})"/.exec(text)?.[1];
const refOf = (v: unknown) => (v && typeof v === "object" ? (v as Json).id : undefined);

async function make(type: string, data: Json): Promise<string | undefined> {
  const r = await s.call("wa_create", { type, data: { ...data, world: { id: s.testWorldId } } });
  const id = r.isError ? undefined : createdId(r.text);
  report.check(`create: test ${type}`, Boolean(id), r.isError ? r.text : undefined);
  if (id) {
    report.hide(id);
    created.push({ type, id });
  }
  return id;
}

/** The new article holds what the model gave it. */
async function checkCopied(label: string, id: string) {
  const el = await s.raw.request<Json>("GET", "article", { id, granularity: "2" });
  report.check(`${label}: template copied`, el.templateType === "organization");
  report.check(`${label}: category copied`, refOf(el.category) === category);
  const groups = Array.isArray(el.subscribergroups) ? (el.subscribergroups as Json[]) : [];
  report.check(
    `${label}: subscriber group copied`,
    groups.some((g) => g.id === group),
  );
  const t = el.type as Json | undefined;
  report.check(`${label}: type copied`, Boolean(t && t.title === typeName));
  report.check(`${label}: tags copied`, el.tags === "mcp-test-model");
  report.check(`${label}: sidebar skeleton copied`, el.sidebarcontent === SIDEBAR);
  // icon: World Anvil's storing it is observed (quirks), and a copy is checked only if the model kept it.
  report.quirks[`${label}: icon copied`] = el.icon === ICON;
  if (report.quirks.iconStoredOnModel === true)
    report.check(`${label}: icon copied (the model kept it)`, el.icon === ICON);
  await checkPrivateDraft(report, s.raw, "article", id);
}

beforeAll(async () => {
  s = await openLiveSession();
  report.hide(s.testWorldId);
});

afterAll(async () => {
  if (!s) return;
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
  report.write(REPORT_FILE);
  console.log(`\n${report.summary()}\n\nFull report: ${REPORT_FILE}`);
  report.assertAllPassed();
});

describe("live model articles", () => {
  it("prepares a model: type learned, category, group, model organization", async () => {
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
    report.check("an OrganizationType was learned", Boolean(typeName));
    category = await make("category", { title: `${s.tag}model category` });
    group = await make("subscribergroup", { title: `${s.tag}model readers` });
    if (!typeName || !category || !group) return;
    const r = await s.call("wa_create_article", {
      world_id: s.testWorldId,
      title: `${s.tag}_template_ guild`,
      template: "organization",
      category_id: category,
      links: { type: typeName, subscribergroups: [group] },
      fields: { tags: "mcp-test-model", icon: ICON, sidebarcontent: SIDEBAR },
      raw_bbcode: true,
    });
    model = r.isError ? undefined : createdId(r.text);
    report.check("create: model organization", Boolean(model), r.isError ? r.text : undefined);
    if (model) {
      report.hide(model);
      created.push({ type: "article", id: model });
      // Does World Anvil keep an icon written through the API? Observed, for the registry.
      const el = await s.raw.request<Json>("GET", "article", { id: model, granularity: "2" });
      report.quirks.iconStoredOnModel = el.icon === ICON;
    }
  });

  it("creates from the model alone: the dry run shows the copy, the read-back holds it", async () => {
    if (!model) return;
    const before = await s.raw.request<Json>("GET", "article", { id: model, granularity: "0" });
    const args = {
      world_id: s.testWorldId,
      title: `${s.tag}from model`,
      model_id: model,
      copy_text: ["sidebarcontent"],
      fields: { content: "Invented text of the new article." },
    };
    const dry = await s.call("wa_create_article", { ...args, dry_run: true });
    report.check(
      "dry run: lists the copied fields",
      /Copied from the model article [^:]+: templateType, category, subscribergroups, tags, (icon, )?type, sidebarcontent/.test(
        dry.text,
      ),
      dry.isError ? dry.text : undefined,
    );
    const { items } = await s.raw.listAll("world/articles", s.testWorldId);
    report.check(
      "dry run: nothing written",
      !items.some((it) => it.title === `${s.tag}from model`),
    );
    const r = await s.call("wa_create_article", args);
    const id = r.isError ? undefined : createdId(r.text);
    report.check("create: from the model", Boolean(id), r.isError ? r.text : undefined);
    if (!id) return;
    report.hide(id);
    created.push({ type: "article", id });
    await checkCopied("alone", id);
    const after = await s.raw.request<Json>("GET", "article", { id: model, granularity: "0" });
    report.check(
      "the model is unchanged",
      JSON.stringify(after.updateDate) === JSON.stringify(before.updateDate),
    );
  });

  it("creates from the model in a batch", async () => {
    if (!model) return;
    const ops = [
      {
        op: "create_article",
        title: `${s.tag}from model in a batch`,
        model_id: model,
        copy_text: ["sidebarcontent"],
      },
    ];
    const dry = await s.call("wa_batch", { world_id: s.testWorldId, operations: ops });
    report.check("batch dry run: the copy is listed", /"copied": \[/.test(dry.text));
    const token = tokenOf(dry.text);
    if (!token) {
      report.check("batch: a token was issued", false, dry.text.slice(0, 300));
      return;
    }
    const run = await s.call("wa_batch", {
      world_id: s.testWorldId,
      operations: ops,
      confirm: token,
    });
    const id = /"id": "([^"]+)"/.exec(run.text)?.[1];
    report.check("batch: done", /1 done/.test(run.text) && Boolean(id), run.text.slice(0, 300));
    if (!id) return;
    report.hide(id);
    created.push({ type: "article", id });
    await checkCopied("batch", id);
  });
});
