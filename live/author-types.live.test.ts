/**
 * Which types besides articles let the API change their author? In the test
 * world only, through the harness: one MCP-TEST- element of each type is
 * created, then given to another user and back, children before parents.
 *
 * MAY LEAVE ELEMENTS BEHIND: a secret given to another user (2026-12-25) could
 * no longer be read, changed or deleted by the world's owner. Run it only with
 * the owner's go. What is locked stays in the ledger and is reported. Secrets
 * and articles are not tested again; an image's owner is not tested (no test
 * image can be created), nor a block's author (no block template).
 *
 * The other author's user ID comes from WA_LIVE_AUTHOR_ID, never from the repository.
 *
 *   WA_LIVE_AUTHOR_ID=... WA_APP_KEY_FILE=/path/app-key WA_AUTH_TOKEN_FILE=/path/auth-token \
 *     npm run test:live:author-types
 *
 * Writes live-author-types-report.json (gitignored) and prints a summary with no real data.
 */
import { afterAll, beforeAll, describe, it } from "vitest";
import type { Json } from "../src/api/client.js";
import { REGISTRY } from "../src/registry/index.js";
import { errorKind, idOf, listType } from "./observe.js";
import { LiveReport } from "./report.js";
import { type LiveSession, createdId, openLiveSession } from "./session.js";

const report = new LiveReport();
const other = process.env.WA_LIVE_AUTHOR_ID ?? "";
let s: LiveSession;
/** Created elements in creation order (changed and deleted in reverse). */
const created: { type: string; id: string }[] = [];
const ids: Record<string, string> = {};
const locked = new Set<string>();
const result: Record<string, string> = {};

const inWorld = () => ({ world: { id: s.testWorldId } });
/** Parents first. */
const PLAN: { type: string; needs?: string; body: () => Json }[] = [
  { type: "timeline", body: inWorld },
  {
    type: "history",
    needs: "timeline",
    body: () => ({ ...inWorld(), timelines: [{ id: ids.timeline }], year: "1" }),
  },
  { type: "map", needs: "image", body: () => ({ ...inWorld(), image: { id: ids.image } }) },
  { type: "layer", needs: "map", body: () => ({ map: { id: ids.map } }) },
  { type: "markergroup", needs: "map", body: () => ({ map: { id: ids.map } }) },
  { type: "notebook", body: inWorld },
  { type: "notesection", needs: "notebook", body: () => ({ notebook: { id: ids.notebook } }) },
  {
    type: "note",
    needs: "notesection",
    body: () => ({ notesection: { id: ids.notesection }, content: "MCP test note." }),
  },
  { type: "blockfolder", body: inWorld },
  { type: "canvas", body: () => ({ ...inWorld(), data: { mcpTest: true } }) },
  { type: "chronicle", body: inWorld },
];

const refOf = (v: unknown) => (v && typeof v === "object" ? idOf(v as Json) : undefined);
const read = (type: string, id: string) => {
  const def = REGISTRY[type]!;
  return s.raw.request<Json>("GET", def.path, { id, granularity: def.backupGranularity });
};
const setAuthor = (type: string, id: string, author: string) =>
  s.raw.request<Json>("PATCH", REGISTRY[type]!.path, { id }, { author: { id: author } });

beforeAll(async () => {
  if (!other) throw new Error("Set WA_LIVE_AUTHOR_ID to the other author's user ID.");
  s = await openLiveSession();
  report.hide(s.testWorldId, other);
  const image = (await listType(report, s.raw, "image", s.testWorldId)).map(idOf).find(Boolean);
  if (image) {
    report.hide(image);
    ids.image = image;
  }
});

afterAll(async ({}, file) => {
  if (!s) return;
  for (const el of [...created].reverse()) {
    if (locked.has(el.id)) continue;
    await s.call("wa_get", { type: el.type, id: el.id }).catch(() => undefined);
    const r = await s.call("wa_delete", { type: el.type, id: el.id });
    report.check(`cleanup: ${el.type} deleted`, !r.isError, r.isError ? r.text : undefined);
  }
  report.check("harness refused no call", s.guard.refused.length === 0, s.guard.refused.join("; "));
  report.quirks.authorChange = result;
  s.temp.finish(report, file);
  report.write("live-author-types-report.json");
  console.log(`\n${report.summary()}`);
  report.assertAllPassed();
});

describe("live authors of the other types", () => {
  it("creates one element of each type, then changes its author and back", async () => {
    for (const p of PLAN) {
      if (p.needs && !ids[p.needs]) {
        result[p.type] = `not tested: needs ${p.needs}`;
        continue;
      }
      const r = await s.call("wa_create", {
        type: p.type,
        data: { title: `${s.tag}${p.type}`, ...p.body() },
      });
      const id = r.isError ? undefined : createdId(r.text);
      if (!id) {
        result[p.type] = "not tested: not created";
        report.quirks[`create ${p.type}`] = r.text.replace(/\s+/g, " ").slice(0, 200);
        continue;
      }
      report.hide(id);
      created.push({ type: p.type, id });
      ids[p.type] = id;
    }
    for (const { type, id } of [...created].reverse()) {
      try {
        const first = refOf((await read(type, id)).author);
        await setAuthor(type, id, other);
        const got = refOf((await read(type, id)).author);
        if (got !== other) {
          result[type] = `ignored (author ${first ? "set" : "empty"} at first)`;
          continue;
        }
        if (!first) {
          result[type] = "stored; no author at first, so not given back";
          continue;
        }
        await setAuthor(type, id, first);
        const back = refOf((await read(type, id)).author);
        result[type] = back === first ? "stored, and given back" : "stored, but NOT given back";
      } catch (e) {
        // Is the element still readable? If not, it is locked: nothing more can be done here.
        const readable = await read(type, id).then(
          () => true,
          () => false,
        );
        if (!readable) locked.add(id);
        result[type] = `${readable ? "refused" : "LOCKED"}: ${errorKind(e)}`;
      }
    }
  });
});
