/**
 * Which authors can the API change? In the test world only, through the
 * harness: one MCP-TEST- element of each type that has an author is created,
 * given to another user, given back, then deleted (children first, each backed
 * up first). The article is also edited by the token's owner while someone else
 * is its author, created directly with another author, and has its author's
 * display switched. An image's owner is not tested: no test image can be created.
 *
 * The other author's user ID comes from WA_LIVE_AUTHOR_ID, never from the repository.
 *
 *   WA_LIVE_AUTHOR_ID=... WA_APP_KEY_FILE=/path/app-key WA_AUTH_TOKEN_FILE=/path/auth-token \
 *     npx vitest run --config vitest.live.config.ts live/author.live.test.ts
 *
 * If it stops halfway, npm run test:live:cleanup deletes what is left in the ledger.
 * Writes live-author-report.json (gitignored) and prints a summary with no real data.
 */
import { afterAll, beforeAll, describe, it } from "vitest";
import type { Json } from "../src/api/client.js";
import { REGISTRY } from "../src/registry/index.js";
import { idOf, listType } from "./observe.js";
import { LiveReport } from "./report.js";
import { type LiveSession, checkPrivateDraft, createdId, openLiveSession } from "./session.js";

const report = new LiveReport();
const other = process.env.WA_LIVE_AUTHOR_ID ?? "";
let s: LiveSession;
/** Created elements in creation order (deleted in reverse). */
const created: { type: string; id: string }[] = [];
const ids: Record<string, string> = {};
/** type → "stored", "ignored", or the error (masked by the report). */
const authorChange: Record<string, string> = {};

const read = (type: string, id: string) => {
  const def = REGISTRY[type]!;
  return s.raw.request<Json>("GET", def.path, { id, granularity: def.backupGranularity });
};
/** Send a change; an error is returned as text, not thrown. */
const patch = async (type: string, id: string, body: Json): Promise<string | undefined> => {
  try {
    await s.raw.request<Json>("PATCH", REGISTRY[type]!.path, { id }, body);
    return undefined;
  } catch (e) {
    return (e as Error).message;
  }
};
/** The id of a reference, or undefined when it is empty or absent. */
const refOf = (v: unknown) => (v && typeof v === "object" ? idOf(v as Json) : undefined);
const track = (type: string, id: string) => {
  report.hide(id);
  created.push({ type, id });
  ids[type] ??= id;
};
const inWorld = () => ({ world: { id: s.testWorldId } });

/** Every other type with an author, parents first. */
const PLAN: { type: string; needs?: string; body: () => Json }[] = [
  { type: "secret", body: inWorld },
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

beforeAll(async () => {
  if (!other) throw new Error("Set WA_LIVE_AUTHOR_ID to the other author's user ID.");
  s = await openLiveSession();
  report.hide(s.testWorldId, other);
});

afterAll(async ({}, file) => {
  if (!s) return;
  for (const el of [...created].reverse()) {
    await s.call("wa_get", { type: el.type, id: el.id }).catch(() => undefined);
    const r = await s.call("wa_delete", { type: el.type, id: el.id });
    report.check(`cleanup: ${el.type} deleted`, !r.isError, r.isError ? r.text : undefined);
  }
  report.check("harness refused no call", s.guard.refused.length === 0, s.guard.refused.join("; "));
  report.quirks.authorChange = authorChange;
  s.temp.finish(report, file);
  report.write("live-author-report.json");
  console.log(`\n${report.summary()}`);
  report.assertAllPassed();
});

describe("live authors", () => {
  it("changes an article's author and back", async () => {
    const world = await s.raw.request<Json>("GET", "world", {
      id: s.testWorldId,
      granularity: "1",
    });
    const authors = Array.isArray(world.authors) ? world.authors : [];
    report.quirks.otherIsAuthorOfTestWorld = authors.some((a) => refOf(a) === other);

    const r = await s.call("wa_create_article", {
      world_id: s.testWorldId,
      title: `${s.tag}author`,
      template: "article",
    });
    const id = r.isError ? undefined : createdId(r.text);
    report.check("article created", Boolean(id), r.isError ? r.text : undefined);
    if (!id) return;
    track("article", id);
    await checkPrivateDraft(report, s.raw, "article", id);
    const first = refOf((await read("article", id)).author);
    report.check("the new article's author is the world's owner", first === refOf(world.owner));
    if (!first || first === other) return report.check("two different authors", false);

    let error = await patch("article", id, { author: { id: other } });
    let after = await read("article", id);
    const changed = refOf(after.author) === other;
    report.check("author changed to the other user", changed, error);
    report.quirks.stillEditableAfterChange = after.isEditable;
    if (!changed) return;

    error = await patch("article", id, { subheading: "edited by the owner" });
    after = await read("article", id);
    report.check("the owner can still edit it", after.subheading === "edited by the owner", error);
    report.check("that edit keeps the other author", refOf(after.author) === other);

    error = await patch("article", id, { author: { id: first } });
    after = await read("article", id);
    report.check("author changed back", refOf(after.author) === first, error);

    // Findings, not failures: is the author's display stored, both ways?
    const shown: Record<string, unknown> = { before: after.displayAuthor };
    for (const v of [false, true]) {
      error = await patch("article", id, { displayAuthor: v });
      shown[`sent ${v}`] = error ?? (await read("article", id)).displayAuthor;
    }
    report.quirks.displayAuthor = shown;
  });

  it("creates an article directly with another author", async () => {
    try {
      const made = await s.raw.request<Json>(
        "PUT",
        "article",
        {},
        {
          ...inWorld(),
          title: `${s.tag}author on create`,
          templateType: "article",
          state: "private",
          isDraft: true,
          author: { id: other },
        },
      );
      const id = idOf(made);
      if (!id) return void (report.quirks.authorOnCreate = "no id returned");
      track("article", id);
      const got = refOf((await read("article", id)).author);
      report.quirks.authorOnCreate = got === other ? "stored" : "ignored";
    } catch (e) {
      report.quirks.authorOnCreate = (e as Error).message;
    }
  });

  it("changes the author of one element of each other type and back", async () => {
    const image = (await listType(report, s.raw, "image", s.testWorldId)).map(idOf).find(Boolean);
    if (image) {
      report.hide(image);
      ids.image = image;
    }
    for (const p of PLAN) {
      if (p.needs && !ids[p.needs]) {
        authorChange[p.type] = `not tested: needs ${p.needs}`;
        continue;
      }
      const r = await s.call("wa_create", {
        type: p.type,
        data: { title: `${s.tag}${p.type}`, ...p.body() },
      });
      const id = r.isError ? undefined : createdId(r.text);
      if (!id) {
        authorChange[p.type] = "not tested: not created";
        report.check(`${p.type}: created`, false, r.text);
        continue;
      }
      track(p.type, id);
      const first = refOf((await read(p.type, id)).author);
      let error = await patch(p.type, id, { author: { id: other } });
      const got = refOf((await read(p.type, id)).author);
      authorChange[p.type] = error ? "error" : got === other ? "stored" : "ignored";
      if (error) report.check(`${p.type}: the change was accepted`, false, error);
      if (got === other && first) {
        error = await patch(p.type, id, { author: { id: first } });
        const back = refOf((await read(p.type, id)).author);
        report.check(`${p.type}: author changed back`, back === first, error);
      }
    }
  });
});
