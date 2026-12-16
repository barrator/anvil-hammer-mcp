/** Stage F: the discovered-ID cache (internal types learned from reads, used by name in writes). Offline. */
import { mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { IdCache } from "../src/ids/cache.js";
import { templatesWithInternalIds } from "../src/ids/learn.js";
import { FAKE_APP_KEY, FAKE_TOKEN, seedData } from "./helpers/fake-wa.js";
import { connect } from "./helpers/setup.js";

const EDIT_WORLD = "world-edit-0003";
const ORDER = { entityClass: "OrganizationType", id: "otype-fake-0001", title: "Invented Order" };
const HAMLET = { entityClass: "LocationType", id: "ltype-fake-0001", title: "Invented, Hamlet" };
const dir = () => mkdtempSync(join(tmpdir(), "ahm-ids-"));

describe("IdCache", () => {
  it("learns internal references and maps each field to its kind", () => {
    const c = new IdCache(dir());
    const added = c.learn("organization", {
      id: "article-x",
      type: ORDER,
      author: { id: "user-x", title: "Someone", entityClass: "User" },
      cover: { id: -1 },
      other: { entityClass: "SomethingType", id: -1, title: "Placeholder" },
    });
    expect(added).toBe(1);
    expect(c.summary()).toEqual({
      kinds: {
        OrganizationType: [
          { id: "otype-fake-0001", title: "Invented Order", lastSeen: expect.any(String) },
        ],
      },
      fields: { "organization.type": "OrganizationType" },
    });
    expect(c.learn("organization", { type: ORDER })).toBe(0);
  });

  it("resolves a name, ignoring case and spaces, and keeps what looks like an ID", () => {
    const c = new IdCache(dir());
    c.learn("organization", { type: ORDER });
    expect(c.resolve("organization.type", "  invented   ORDER ")).toEqual({
      id: "otype-fake-0001",
      kind: "OrganizationType",
      title: "Invented Order",
    });
    for (const v of ["otype-fake-0001", "00000000-0000-0000-0000-000000000001", "42"])
      expect(c.resolve("organization.type", v), v).toEqual({ asIs: true });
  });

  it("explains an unknown name, refuses an ambiguous one, and falls back to a unique title", () => {
    const c = new IdCache(dir());
    c.learn("organization", { type: ORDER });
    const unknown = c.resolve("organization.type", "Family");
    expect("error" in unknown && unknown.error).toMatch(
      /no OrganizationType named "Family" is known yet for organization\.type \(known: Invented Order\)\. To teach it: in the World Anvil editor/,
    );
    c.learn("organization", { type: { ...ORDER, id: "otype-fake-0002" } });
    const twice = c.resolve("organization.type", "Invented Order");
    expect("error" in twice && twice.error).toMatch(/names 2 known OrganizationType/);
    // No field learned yet for settlement.type: a title found once, in any kind, is used.
    c.learn("location", { type: HAMLET });
    expect(c.resolve("settlement.type", "invented, hamlet")).toMatchObject({
      id: "ltype-fake-0001",
    });
  });

  it("keeps a numeric ID numeric", () => {
    const c = new IdCache(dir());
    c.learn("rank", { type: { entityClass: "RankType", id: 7, title: "Invented Rank" } });
    expect(c.resolve("rank.type", "invented rank")).toMatchObject({ id: 7 });
  });

  it("persists in ids.json (0600), and starts empty from a damaged file", () => {
    const d = dir();
    const a = new IdCache(d);
    a.learn("organization", { type: ORDER });
    expect(statSync(a.file).mode & 0o777).toBe(0o600);
    expect(new IdCache(d).size).toBe(1);
    writeFileSync(join(d, "ids.json"), "{not json");
    expect(new IdCache(d).size).toBe(0);
    expect(readFileSync(join(d, "ids.json"), "utf8")).toBe("{not json");
  });
});

function withTypes() {
  const data = seedData();
  const org = data.articles.find((a) => a.id === "article-edit-0002")!;
  org.type = ORDER;
  data.articles.push(
    {
      id: "article-edit-0090",
      title: "Invented Settlement",
      entityClass: "Settlement",
      templateType: "settlement",
      state: "private",
      world: { id: EDIT_WORLD, title: "Edit World", entityClass: "World" },
      type: HAMLET,
      updateDate: { date: "2026-07-05 10:00:00.000000", timezone_type: 3, timezone: "UTC" },
    },
    {
      id: "article-blocked-0090",
      title: "Hidden Organization",
      entityClass: "Organization",
      templateType: "organization",
      world: { id: "world-blocked-0002", title: "Hidden World", entityClass: "World" },
      type: { entityClass: "OrganizationType", id: "otype-hidden-0001", title: "Hidden Order" },
    },
  );
  return data;
}

describe("discovered IDs through the tools", () => {
  it("learns a type from a read and accepts it by name in a write, sending the ID", async () => {
    const { call, fake } = await connect({ data: withTypes() });
    await call("wa_get", { type: "article", id: "article-edit-0002", granularity: "2" });
    const r = await call("wa_create_article", {
      world_id: EDIT_WORLD,
      title: "New Invented Order",
      template: "organization",
      links: { type: "invented order" },
    });
    expect(r.isError, r.text).toBe(false);
    expect(r.text).toMatch(
      /type: "invented order" is the OrganizationType "Invented Order" \(ID otype-fake-0001/,
    );
    const put = fake.calls.find((c) => c.method === "PUT")!;
    expect(put.body).toMatchObject({ type: { id: "otype-fake-0001" } });
    // A plain string in fields is resolved the same way, never sent as text.
    await call("wa_get", { type: "article", id: "article-edit-0002" });
    const u = await call("wa_update_article", {
      id: "article-edit-0002",
      fields: { type: "Invented Order" },
    });
    expect(u.isError, u.text).toBe(false);
    const patch = fake.calls.find((c) => c.method === "PATCH")!;
    expect(patch.body).toMatchObject({ type: { id: "otype-fake-0001" } });
  });

  it("never learns from a blocked world", async () => {
    const { call } = await connect({ data: withTypes() });
    const r = await call("wa_get", {
      type: "article",
      id: "article-blocked-0090",
      granularity: "2",
    });
    expect(r.text).toMatch(/Not found/);
    const d = await call("wa_describe");
    expect(d.text).not.toContain("Hidden Order");
    expect(d.text).not.toContain("otype-hidden-0001");
  });

  it("reads only the templates whose type is an internal ID (stage H map)", () => {
    // A rank's type is a text chosen in the editor, not an internal ID (stage H probe).
    expect(templatesWithInternalIds()).toEqual([
      "item",
      "landmark",
      "location",
      "organization",
      "settlement",
    ]);
  });

  it("learn_ids reads the typed templates of readable worlds, then skips unchanged articles", async () => {
    const { call, fake } = await connect({
      data: withTypes(),
      fake: { minGranularity: { world: 1, timelines: 2, article: 2, type: 2 } },
    });
    const first = await call("wa_describe", { learn_ids: true });
    expect(first.isError, first.text).toBe(false);
    expect(first.text).toMatch(/learned 2 new internal ID\(s\)/);
    expect(first.text).toContain("Invented Order");
    expect(first.text).toContain("Invented, Hamlet");
    expect(first.text).not.toContain("Hidden Order");
    // The blocked world is never listed.
    const listed = fake.calls.filter((c) => c.path === "world/articles").map((c) => c.query.id);
    expect(listed).not.toContain("world-blocked-0002");
    const reads = () =>
      fake.calls.filter(
        (c) => c.method === "GET" && c.path === "article" && c.query.granularity === "2",
      ).length;
    const before = reads();
    const second = await call("wa_describe", { learn_ids: true, world_id: EDIT_WORLD });
    expect(second.text).toMatch(/Read 0 article\(s\) in 1 world\(s\)/);
    expect(reads()).toBe(before);
    // The settlement's type, learned at once, is accepted by name.
    const s = await call("wa_create_article", {
      world_id: EDIT_WORLD,
      title: "New Invented Settlement",
      template: "settlement",
      links: { type: "Invented, Hamlet" },
    });
    expect(s.isError, s.text).toBe(false);
    expect(fake.calls.filter((c) => c.method === "PUT").at(-1)!.body).toMatchObject({
      type: { id: "ltype-fake-0001" },
    });
  });

  it("chooses the articles to read by entityClass: list entries carry no templateType", async () => {
    const { call, fake } = await connect({
      data: withTypes(),
      fake: { minGranularity: { world: 1, timelines: 2, article: 2, type: 2 } },
    });
    const r = await call("wa_list_articles", { world_id: EDIT_WORLD, template: "settlement" });
    expect(r.text).toContain("Invented Settlement");
    // The fake answers lists like World Anvil: no templateType in the entries.
    const listed = await fake.fetch(
      "https://www.worldanvil.com/api/external/boromir/world/articles?id=" + EDIT_WORLD,
      {
        method: "POST",
        headers: {
          "x-application-key": FAKE_APP_KEY,
          "x-auth-token": FAKE_TOKEN,
          "content-type": "application/json",
        },
        body: JSON.stringify({ limit: "50", offset: "0" }),
      },
    );
    const entries = ((await listed.json()) as { entities: Record<string, unknown>[] }).entities;
    expect(entries.some((e) => "templateType" in e)).toBe(false);
    const learned = await call("wa_describe", { learn_ids: true, world_id: EDIT_WORLD });
    expect(learned.text).toMatch(/Read 2 article\(s\) in 1 world\(s\); learned 2 new/);
  });

  it("refuses learn_ids on a blocked world like a missing one", async () => {
    const { call, fake } = await connect({ data: withTypes() });
    const r = await call("wa_describe", { learn_ids: true, world_id: "world-blocked-0002" });
    expect(r.text).toMatch(/Not found/);
    expect(fake.calls.some((c) => c.query.id === "world-blocked-0002")).toBe(false);
  });

  it("lists learned IDs in wa_describe, and says how to learn when there are none", async () => {
    const empty = await connect();
    expect((await empty.call("wa_describe")).text).toMatch(
      /No internal ID learned yet .*learn_ids: true/,
    );
    const { call } = await connect({ data: withTypes() });
    await call("wa_get", { type: "article", id: "article-edit-0002", granularity: "2" });
    const d = await call("wa_describe");
    expect(d.text).toMatch(/Internal IDs learned so far \(1\)/);
    expect(d.text).toContain('"organization.type": "OrganizationType"');
  });
});
