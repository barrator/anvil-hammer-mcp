/**
 * Can the API change an article's author? In the test world only, through the
 * harness: one MCP-TEST- article (private draft) is created, given to another
 * user, edited by the token's owner while someone else is its author, given
 * back, then deleted (backed up first).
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
import { LiveReport } from "./report.js";
import { type LiveSession, checkPrivateDraft, createdId, openLiveSession } from "./session.js";

const report = new LiveReport();
const other = process.env.WA_LIVE_AUTHOR_ID ?? "";
let s: LiveSession;
let id: string | undefined;

const idOf = (v: unknown) => (v as { id?: string } | null | undefined)?.id;
const read = () => s.raw.request<Json>("GET", "article", { id: id!, granularity: "2" });
/** Send a change; an error is returned as text (masked by the report), not thrown. */
const patch = async (body: Json): Promise<string | undefined> => {
  try {
    await s.raw.request<Json>("PATCH", "article", { id: id! }, body);
    return undefined;
  } catch (e) {
    return (e as Error).message;
  }
};

beforeAll(async () => {
  if (!other) throw new Error("Set WA_LIVE_AUTHOR_ID to the other author's user ID.");
  s = await openLiveSession();
  report.hide(s.testWorldId, other);
});

afterAll(async ({}, file) => {
  if (!s) return;
  if (id) {
    report.hide(id);
    await s.call("wa_get", { type: "article", id });
    const r = await s.call("wa_delete", { type: "article", id });
    report.check("cleanup: article deleted, backed up first", !r.isError, r.isError ? r.text : "");
  }
  report.check("harness refused no call", s.guard.refused.length === 0, s.guard.refused.join("; "));
  s.temp.finish(report, file);
  report.write("live-author-report.json");
  console.log(`\n${report.summary()}`);
  report.assertAllPassed();
});

describe("live article author", () => {
  it("changes an article's author and back", async () => {
    const world = await s.raw.request<Json>("GET", "world", {
      id: s.testWorldId,
      granularity: "1",
    });
    const authors = Array.isArray(world.authors) ? world.authors : [];
    report.quirks.otherIsAuthorOfTestWorld = authors.some((a) => idOf(a) === other);

    const r = await s.call("wa_create_article", {
      world_id: s.testWorldId,
      title: `${s.tag}author`,
      template: "article",
    });
    id = r.isError ? undefined : createdId(r.text);
    report.check("article created", Boolean(id), r.isError ? r.text : undefined);
    if (!id) return;
    await checkPrivateDraft(report, s.raw, "article", id);
    const first = idOf((await read()).author);
    report.check("the new article's author is the world's owner", first === idOf(world.owner));
    if (!first || first === other) return report.check("two different authors", false);

    let error = await patch({ author: { id: other } });
    let after = await read();
    report.check("author changed to the other user", idOf(after.author) === other, error);
    report.quirks.stillEditableAfterChange = after.isEditable;
    if (idOf(after.author) !== other) return;

    error = await patch({ subheading: "edited by the owner" });
    after = await read();
    report.check("the owner can still edit it", after.subheading === "edited by the owner", error);
    report.check("that edit keeps the other author", idOf(after.author) === other);

    error = await patch({ author: { id: first } });
    after = await read();
    report.check("author changed back", idOf(after.author) === first, error);
  });
});
