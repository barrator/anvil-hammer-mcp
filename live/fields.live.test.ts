/**
 * Which read-only fields does World Anvil store (stage L)? In the test world
 * only, through the harness: one MCP-TEST- element per type, and one article per
 * template that has such fields; each field is written, read back and put back,
 * then everything is deleted. Lists of links between articles are in
 * links.live.test.ts, the world's settings in world-settings.live.test.ts.
 *
 * Never tested: counters (likes, views) and the authors that lock the owner out.
 *
 *   WA_APP_KEY_FILE=/path/app-key WA_AUTH_TOKEN_FILE=/path/auth-token npm run test:live:fields
 *
 * Writes live-fields-report.json (gitignored): field names, results and shapes only.
 */
import { afterAll, beforeAll, describe, it } from "vitest";
import type { Json } from "../src/api/client.js";
import { REGISTRY } from "../src/registry/index.js";
import type { FieldDef } from "../src/registry/types.js";
import { errorKind, idOf, listType } from "./observe.js";
import { LiveReport } from "./report.js";
import { type LiveSession, openLiveSession } from "./session.js";
import {
  type FieldResult,
  type Target,
  candidates,
  readTarget,
  reasonOf,
  tryField,
} from "./try-field.js";

/** WA_LIVE_FIELDS=a,b tests only these fields. */
const only = process.env.WA_LIVE_FIELDS?.split(",");
/** World Anvil refuses this template in lowercase. */
const SPELLING: Record<string, string> = { militaryconflict: "militaryConflict" };
const COUNTERS = new Set(["likes", "views"]);
const report = new LiveReport();
const results: Record<string, Record<string, FieldResult>> = {};
const created: { type: string; id: string }[] = [];
const ids: Record<string, string> = {};
let s: LiveSession;

const inWorld = () => ({ world: { id: s.testWorldId } });

async function make(name: string, type: string, body: Json): Promise<string | undefined> {
  try {
    const el = await s.raw.request<Json>("PUT", REGISTRY[type]!.path, undefined, {
      title: `${s.tag}${name}`,
      ...body,
    });
    const id = idOf(el);
    if (!id) throw new Error("no id");
    report.hide(id);
    created.push({ type, id });
    ids[name] = id;
    return id;
  } catch (e) {
    report.quirks[`create ${name}`] = reasonOf(e);
    return undefined;
  }
}
const article = (name: string, templateType = "article") =>
  make(name, "article", {
    templateType: SPELLING[templateType] ?? templateType,
    ...inWorld(),
    state: "private",
    isDraft: true,
  });

/** Values for a reference: an element of the run with the right type. */
function refValues(def: FieldDef): unknown[] {
  const id = def.refType === "article" || !def.refType ? ids.other : ids[def.refType];
  if (!id) return [];
  // Some links are stored as the bare ID (article.articleNext).
  return def.kind === "refs" || def.kind === "list" ? [[{ id }]] : [{ id }, id];
}

async function testFields(label: string, t: Target, fields: Record<string, FieldDef>) {
  results[label] = {};
  const before = await readTarget(t);
  for (const [f, def] of Object.entries(fields)) {
    if (!def.writeRefusal || def.hidden || COUNTERS.has(f) || def.refType === "user") continue;
    if (label !== "article" && t.path === "article" && def.kind === "refs") continue; // links run
    if (only && !only.includes(f)) continue;
    const isRef = ["ref", "refs", "list"].includes(def.kind);
    const values = isRef ? refValues(def) : candidates(def.kind, before[f]);
    results[label][f] = await tryField(t, f, values, before);
  }
  report.write("live-fields-report.json");
  console.log(`${label}: ${Object.keys(results[label]).length} field(s) tested`);
}

beforeAll(async () => {
  s = await openLiveSession();
  report.hide(s.testWorldId);
  report.quirks.fields = results;
  const image = (await listType(report, s.raw, "image", s.testWorldId)).map(idOf).find(Boolean);
  if (image) ids.image = image;
});

afterAll(async ({}, file) => {
  if (!s) return;
  let deleted = 0;
  for (const el of [...created].reverse())
    await s.raw.request("DELETE", REGISTRY[el.type]!.path, { id: el.id }).then(
      () => deleted++,
      (e) => (report.quirks[`delete ${el.type}`] = errorKind(e)),
    );
  report.check(
    `cleanup: ${deleted} of ${created.length} elements deleted`,
    deleted === created.length,
  );
  report.check("harness refused no call", s.guard.refused.length === 0, s.guard.refused.join("; "));
  s.temp.finish(report, file);
  report.write("live-fields-report.json");
  for (const c of report.checks)
    console.log(`${c.ok ? "PASS" : "FAIL"}  ${c.name} ${c.detail ?? ""}`);
  report.assertAllPassed();
});

describe("live read-only fields", () => {
  it("tests every type's fields", async () => {
    await article("other");
    await make("category", "category", inWorld());
    await make("timeline", "timeline", inWorld());
    await article("plain");
    await make("category-tested", "category", inWorld());
    await make("secret", "secret", { ...inWorld(), state: "private" });
    await make("subscribergroup", "subscribergroup", inWorld());
    await make("chronicle", "chronicle", inWorld());
    if (await make("notebook", "notebook", inWorld()))
      if (await make("notesection", "notesection", { notebook: { id: ids.notebook } }))
        await make("note", "note", {
          notesection: { id: ids.notesection },
          type: "default",
          content: "MCP test note.",
        });
    if (ids.image && (await make("map", "map", { ...inWorld(), image: { id: ids.image } })))
      await make("marker", "marker", {
        ...inWorld(),
        map: { id: ids.map },
        geoX: 1,
        geoY: 1,
      });
    const tested = {
      plain: "article",
      "category-tested": "category",
      secret: "secret",
      subscribergroup: "subscribergroup",
      chronicle: "chronicle",
      notebook: "notebook",
      notesection: "notesection",
      note: "note",
      map: "map",
      marker: "marker",
    };
    for (const [name, type] of Object.entries(tested)) {
      const id = ids[name];
      if (!id) continue;
      const def = REGISTRY[type]!;
      const t = { raw: s.raw, path: def.path, id, granularity: def.backupGranularity };
      await testFields(type, t, def.fields);
    }
  }, 1_800_000);

  it("tests the templates' own fields", async () => {
    for (const [name, tpl] of Object.entries(REGISTRY.article!.templates!)) {
      const own = Object.entries(tpl.fields).filter(
        ([k, f]) => f.writeRefusal && f.kind !== "refs" && (!only || only.includes(k)),
      );
      if (!own.length) continue;
      const id = await article(`template-${name}`, name);
      if (id)
        await testFields(name, { raw: s.raw, path: "article", id, granularity: "2" }, tpl.fields);
    }
  }, 1_800_000);
});
