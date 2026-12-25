/** Changing an article's author (stage K). Offline; every value is invented. */
import { describe, expect, it } from "vitest";
import { REGISTRY } from "../src/registry/index.js";
import { seedData } from "./helpers/fake-wa.js";
import { connect, untrustedJson } from "./helpers/setup.js";

const WORLD = "world-edit-0003";
const ARTICLE = "article-edit-0001";
const OWNER = { id: "user-fake-0001", title: "fake-owner", type: "User" };
const WRITER = { id: "user-fake-0002", title: "Fake-Writer", type: "User" };

function data() {
  const d = seedData();
  const world = d.worlds.find((w) => w.id === WORLD)!;
  world.owner = OWNER;
  world.authors = [WRITER, { id: "user-fake-0003", title: "fake-editor", type: "User" }];
  d.articles.find((a) => a.id === ARTICLE)!.author = OWNER;
  return d;
}
type Calls = { method: string; path: string; body?: Record<string, unknown> }[];
const sent = (calls: Calls, method = "PATCH") => calls.filter((c) => c.method === method);
const author = (d: ReturnType<typeof data>, id = ARTICLE) =>
  (d.articles.find((a) => a.id === id)!.author as { id: string }).id;

async function open(opts: Parameters<typeof connect>[0] = {}) {
  const d = data();
  const s = await connect({ data: d, ...opts });
  await s.call("wa_get", { type: "article", id: ARTICLE });
  return { ...s, d };
}

describe("article author", () => {
  it("is changed by username, whatever the case, and read back", async () => {
    const { call, fake, d } = await open();
    const r = await call("wa_update_article", { id: ARTICLE, author: "fake-writer" });
    expect(r.isError, r.text).toBe(false);
    expect(sent(fake.calls)[0]!.body).toEqual({ author: { id: WRITER.id } });
    expect(author(d)).toBe(WRITER.id);
    expect(r.text).toContain("author: changes from fake-owner to Fake-Writer.");
    expect(r.text).toMatch(/Backup saved before the change/);
    expect(r.text).toMatch(/Stored: author/);
  });

  it("accepts a user ID, links and the generic tool", async () => {
    for (const [tool, args] of [
      ["wa_update_article", { author: WRITER.id }],
      ["wa_update_article", { links: { author: "Fake-Writer" } }],
      ["wa_update_article", { fields: { author: "Fake-Writer" } }],
      ["wa_update", { type: "article", data: { author: { id: WRITER.id } } }],
    ] as const) {
      const { call, d } = await open();
      const r = await call(tool, { id: ARTICLE, ...args });
      expect(r.isError, r.text).toBe(false);
      expect(author(d)).toBe(WRITER.id);
    }
  });

  it("refuses anyone outside the world, by name or ID, and lists the members", async () => {
    const { call, fake } = await open();
    for (const who of ["stranger", "user-stranger-0009"]) {
      const r = await call("wa_update_article", { id: ARTICLE, author: who });
      expect(r.isError).toBe(true);
      expect(r.text).toContain("fake-owner (owner), Fake-Writer, fake-editor");
    }
    const empty = await call("wa_update_article", { id: ARTICLE, fields: { author: null } });
    expect(empty.isError).toBe(true);
    expect(sent(fake.calls)).toHaveLength(0);
    expect(fake.calls.some((c) => c.path === "user")).toBe(false);
  });

  it("refuses an ambiguous username", async () => {
    const d = data();
    (d.worlds.find((w) => w.id === WORLD)!.authors as unknown[]).push({
      id: "user-fake-0004",
      title: "fake-writer",
    });
    const { call, fake } = await connect({ data: d });
    await call("wa_get", { type: "article", id: ARTICLE });
    const r = await call("wa_update_article", { id: ARTICLE, author: "Fake-Writer" });
    expect(r.text).toMatch(/several members/);
    expect(sent(fake.calls)).toHaveLength(0);
  });

  it("sends nothing when the author is already that one", async () => {
    const { call, fake } = await open();
    const r = await call("wa_update_article", { id: ARTICLE, author: "fake-owner" });
    expect(r.isError).toBe(true);
    expect(r.text).toContain("already fake-owner (owner)");
    expect(sent(fake.calls)).toHaveLength(0);
  });

  it("keeps the rules of any write: conflict, read-only and blocked worlds, dry run", async () => {
    const { call, fake, d } = await open();
    const dry = await call("wa_update_article", {
      id: ARTICLE,
      author: "Fake-Writer",
      dry_run: true,
    });
    expect(dry.text).toContain("changes from fake-owner to Fake-Writer");
    d.articles.find((a) => a.id === ARTICLE)!.updateDate = { date: "2026-12-01 10:00:00" };
    const conflict = await call("wa_update_article", { id: ARTICLE, author: "Fake-Writer" });
    expect(conflict.text).toMatch(/changed by someone else/);
    const before = fake.calls.length;
    const blocked = await call("wa_update_article", { id: "article-blocked-0001", author: "x" });
    expect(blocked.text).toMatch(/Not found/);
    const readOnly = await call("wa_update_article", { id: "article-open-0001", author: "x" });
    expect(readOnly.text).toMatch(/read_only/);
    // The members of a world the server may not write to are never read.
    expect(fake.calls.slice(before).some((c) => c.path === "world")).toBe(false);
    expect(sent(fake.calls)).toHaveLength(0);
  });

  it("is set on create, and left to World Anvil otherwise", async () => {
    const { call, fake } = await open();
    await call("wa_create_article", { world_id: WORLD, title: "Given", author: "Fake-Writer" });
    await call("wa_create_article", { world_id: WORLD, title: "Mine" });
    const [given, mine] = sent(fake.calls, "PUT");
    expect(given!.body).toMatchObject({ author: { id: WRITER.id }, state: "private" });
    expect(mine!.body).not.toHaveProperty("author");
  });

  it("displayAuthor is writable", async () => {
    const { call, fake } = await open();
    const r = await call("wa_update_article", { id: ARTICLE, fields: { displayAuthor: true } });
    expect(r.isError, r.text).toBe(false);
    expect(sent(fake.calls)[0]!.body).toEqual({ displayAuthor: true });
  });
});

describe("author and backups", () => {
  it("a restore keeps the current author and says so", async () => {
    const { call, fake, d } = await open();
    await call("wa_update_article", {
      id: ARTICLE,
      author: "Fake-Writer",
      fields: { nickname: "Changed" },
    });
    const list = untrustedJson(
      (await call("wa_restore", { type: "article", id: ARTICLE })).text,
    ) as {
      backup_id: string;
    }[];
    const r = await call("wa_restore", {
      type: "article",
      id: ARTICLE,
      backup_id: list[0]!.backup_id,
    });
    expect(r.isError, r.text).toBe(false);
    expect(r.text).toContain("Not restored: author.");
    expect(sent(fake.calls).at(-1)!.body).toEqual({ nickname: "Original nickname" });
    expect(author(d)).toBe(WRITER.id);
  });
});

describe("author in a batch", () => {
  const operations = [
    { op: "update_article", id: ARTICLE, author: "Fake-Writer" },
    { op: "update_article", id: "article-edit-0002", author: "Fake-Writer" },
    { op: "create_article", title: "Batch Given", author: "Fake-Writer" },
  ];
  it("changes several articles, says so to the user, and reads the members once", async () => {
    const { call, fake, d, elicited } = await open({
      elicit: () => ({ action: "accept", content: { confirm: true } }),
    });
    const dry = await call("wa_batch", { world_id: WORLD, operations });
    const token = /confirm: "([^"]+)"/.exec(dry.text)?.[1];
    expect(token, dry.text).toBeTruthy();
    expect(
      fake.calls.filter((c) => c.path === "world" && c.query.granularity === "1"),
    ).toHaveLength(1);
    const r = await call("wa_batch", { world_id: WORLD, operations, confirm: token });
    expect(r.text, elicited.join()).toMatch(/3 done/);
    expect(elicited[0]).toContain("3 of them will be given an author");
    expect(author(d)).toBe(WRITER.id);
    expect(author(d, "article-edit-0002")).toBe(WRITER.id);
  });
});

describe("the author of the other types", () => {
  const TYPES = ["map", "layer", "timeline", "history", "notebook", "notesection", "note"];
  const MORE = ["blockfolder", "canvas", "chronicle"];

  it("is writable exactly where a live run changed it and changed it back", () => {
    const writable = Object.values(REGISTRY)
      .filter((t) => t.fields.author && t.fields.author.writable !== false)
      .map((t) => t.name)
      .sort();
    expect(writable.filter((t) => !REGISTRY[t]!.fields.author!.risk)).toEqual(
      ["article", ...TYPES, ...MORE].sort(),
    );
    // Allowed since stage L, with a risk the user is told about.
    expect(writable.filter((t) => REGISTRY[t]!.fields.author!.risk)).toEqual(
      expect.arrayContaining(["secret", "markergroup", "block"]),
    );
  });

  it("is changed with the generic tools, under the same rule", async () => {
    const { call, fake } = await open();
    const made = await call("wa_create", {
      type: "timeline",
      data: { title: "T", world: { id: WORLD }, author: "Fake-Writer" },
    });
    expect(made.isError, made.text).toBe(false);
    expect(sent(fake.calls, "PUT")[0]!.body).toMatchObject({ author: { id: WRITER.id } });
    // A note has no world of its own: its members are those of its notebook's world.
    await call("wa_get", { type: "note", id: "note-edit-0001" });
    const note = { type: "note", id: "note-edit-0001" };
    const no = await call("wa_update", { ...note, data: { author: "stranger" } });
    expect(no.text).toMatch(/no member of this world/);
    const yes = await call("wa_update", { ...note, data: { author: "Fake-Writer" } });
    expect(yes.isError, yes.text).toBe(false);
    expect(sent(fake.calls)[0]!.body).toEqual({ author: { id: WRITER.id } });
  });

  it("is allowed, with the risk told, where it locks the owner out or was never tested", async () => {
    const { call, fake } = await open();
    for (const [type, extra, why] of [
      ["secret", {}, /can no longer read, change, take back or delete it/],
      ["markergroup", { map: { id: "map-x" } }, /can no longer read, change/],
      ["block", {}, /no live test has changed/],
    ] as const) {
      const risk = REGISTRY[type]!.fields.author!.risk;
      expect(risk, type).toMatch(why);
      if (type !== "secret") continue;
      const args = {
        type,
        data: { title: "S", world: { id: WORLD }, author: "Fake-Writer", ...extra },
      };
      const dry = await call("wa_create", { ...args, dry_run: true });
      expect(dry.text).toContain("Risky: tell the user");
      expect(dry.text).toMatch(why);
      expect(sent(fake.calls, "PUT")).toHaveLength(0);
      const r = await call("wa_create", args);
      expect(r.isError, r.text).toBe(false);
      expect(r.text).toMatch(why);
      expect(sent(fake.calls, "PUT")).toHaveLength(1);
    }
  });
});
