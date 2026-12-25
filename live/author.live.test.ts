/**
 * Can the API change an article's author? In the test world only, through the
 * harness: one MCP-TEST- article (private draft) is given to another user,
 * edited by the token's owner while someone else is its author, given back,
 * has its author's display switched; a second one is created directly with
 * another author. Both are deleted (backed up first).
 *
 * ARTICLES ONLY. A secret given to another author (2026-12-25) could no longer
 * be read, changed, given back or deleted by the world's owner: World Anvil
 * answers 403. Other types are untested and may do the same, so testing one
 * may leave an element only the site can delete: ask the owner first.
 *
 * The other author's user ID comes from WA_LIVE_AUTHOR_ID, never from the repository.
 *
 *   WA_LIVE_AUTHOR_ID=... WA_APP_KEY_FILE=/path/app-key WA_AUTH_TOKEN_FILE=/path/auth-token \
 *     npm run test:live:author
 *
 * If it stops halfway, npm run test:live:cleanup deletes what is left in the ledger.
 * Writes live-author-report.json (gitignored) and prints a summary with no real data.
 */
import { afterAll, beforeAll, describe, it } from "vitest";
import type { Json } from "../src/api/client.js";
import { REGISTRY } from "../src/registry/index.js";
import { idOf } from "./observe.js";
import { LiveReport } from "./report.js";
import { type LiveSession, checkPrivateDraft, createdId, openLiveSession } from "./session.js";

const report = new LiveReport();
const other = process.env.WA_LIVE_AUTHOR_ID ?? "";
let s: LiveSession;
/** Created elements in creation order (deleted in reverse). */
const created: { type: string; id: string }[] = [];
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
};
const inWorld = () => ({ world: { id: s.testWorldId } });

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

    // The server's own check: a user with no role in the world is refused.
    if (!report.quirks.otherIsAuthorOfTestWorld) {
      await s.call("wa_get", { type: "article", id });
      const no = await s.call("wa_update_article", { id, author: other });
      report.check(
        "the server refuses an author who is not a member of the world",
        no.isError && /no member of this world/.test(no.text),
      );
    }
    const show = await s.call("wa_update_article", { id, fields: { displayAuthor: true } });
    report.check("the server's tool stores displayAuthor", /Stored: displayAuthor/.test(show.text));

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
});
