/** Stage F: wa_search and its local index. Offline. */
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config/index.js";
import { fold, plainText, snippetAround } from "../src/search/index.js";
import { type RecordedCall, seedData } from "./helpers/fake-wa.js";
import { connect, untrustedJson } from "./helpers/setup.js";

const OPEN = "world-open-0001"; // read_only (not in the access file)
const EDIT = "world-edit-0003";
const FULL = "world-full-0004";
const BLOCKED = "world-blocked-0002";
const tmp = () => mkdtempSync(join(tmpdir(), "ahm-search-"));
const date = (d: string) => ({ date: `${d} 10:00:00.000000`, timezone_type: 3, timezone: "UTC" });
const wref = (id: string) => ({ id, entityClass: "World" });

type Hit = {
  type: string;
  id: string;
  world: string;
  title: string;
  matchedIn: string[];
  snippet?: string;
};
const hits = (text: string) => untrustedJson(text) as Hit[];
const gets = (calls: RecordedCall[], path?: string) =>
  calls.filter((c) => c.method === "GET" && (!path || c.path === path));

function withText() {
  const data = seedData();
  data.articles.push({
    id: "article-edit-0003",
    title: "Invented Keep",
    entityClass: "Article",
    templateType: "article",
    state: "private",
    world: wref(EDIT),
    tags: "ruins",
    content:
      "[p]Le [b]château[/b] de @[Aubépine](Article:article-edit-0002) brûle encore.[/p]\n[p][/p]",
    sidebarcontent: "--Founded::Year 12--",
    updateDate: date("2026-07-06"),
  });
  data.secrets.push({
    id: "secret-edit-0001",
    title: "Invented Secret",
    content: "[p]The passphrase is quillwort.[/p]",
    world: wref(EDIT),
    updateDate: date("2026-07-07"),
  });
  return data;
}

/** A search index file written by hand, as the server writes them. */
function plant(indexDir: string, world: string, body: Record<string, unknown>) {
  mkdirSync(join(indexDir, "search"), { recursive: true });
  writeFileSync(
    join(indexDir, "search", `${world}.json`),
    JSON.stringify({ version: 1, world, elements: {}, ...body }),
  );
}
const indexFiles = (indexDir: string) => {
  try {
    return readdirSync(join(indexDir, "search")).sort();
  } catch {
    return [];
  }
};

describe("text helpers", () => {
  it("folds case and accents, and reduces BBCode to what a reader sees", () => {
    expect(fold("Château BRÛLÉ")).toBe("chateau brule");
    expect(
      plainText("[p]Le [b]château[/b] de @[Aubépine](Article:x-1).[/p]\n[h2|id-1]Titre[/h2]"),
    ).toBe("Le château de Aubépine. Titre");
    expect(plainText("--Population::12--")).toBe("Population: 12");
    expect(plainText("[img:12|left] [url:https://example.invalid]link[/url]")).toBe("link");
  });

  it("cuts a passage around the first match, in the original text", () => {
    const text = `${"a".repeat(100)} Le château brûle ${"b".repeat(200)}`;
    const s = snippetAround(text, fold("CHATEAU"));
    expect(s).toMatch(/^….*Le château brûle.*…$/);
    expect(s.length).toBeLessThan(230);
    expect(snippetAround("short text", "text")).toBe("short text");
  });
});

describe("wa_search", () => {
  it("explains how to build the index, and needs a query or refresh", async () => {
    const { call } = await connect();
    expect((await call("wa_search", { query: "harbor" })).text).toMatch(
      /No search index yet: call wa_search with refresh: true/,
    );
    expect((await call("wa_search", { query: "harbor", world_id: OPEN })).text).toMatch(
      /World world-open-0001 has no search index yet/,
    );
    expect((await call("wa_search", {})).text).toMatch(/Give a query, or refresh: true/);
    expect((await call("wa_search", { query: "a" })).isError).toBe(true);
  });

  it("builds a world's index in bounded steps; titles and tags are searchable at once", async () => {
    const { call, fake } = await connect();
    const first = await call("wa_search", { refresh: true, world_id: OPEN, query: "harbor" });
    expect(first.isError, first.text).toBe(false);
    // 120 articles and 1 event listed; 40 read per call.
    expect(first.text).toMatch(/read 40 element\(s\), removed 0\. 81 element\(s\) left to read/);
    expect(first.text).toMatch(/the text of 81 is not indexed yet \(titles and tags are\)/);
    expect(hits(first.text)).toHaveLength(12); // tags "harbor, legend" on every 10th article
    expect(gets(fake.calls, "article")).toHaveLength(40);
    await call("wa_search", { refresh: true, world_id: OPEN });
    await call("wa_search", { refresh: true, world_id: OPEN });
    const last = await call("wa_search", { refresh: true, world_id: OPEN });
    expect(last.text).toMatch(/read 1 element\(s\), removed 0\. Every element is indexed\./);
    expect(last.text).toMatch(
      /World world-open-0001: index refreshed 0 min ago .*121 element\(s\)\./,
    );
  });

  it("finds words in text, ignoring case and accents, with a passage, inside an untrusted block", async () => {
    const { call } = await connect({ data: withText() });
    await call("wa_search", { refresh: true, world_id: EDIT });
    const r = await call("wa_search", { query: "CHATEAU aubepine" });
    expect(r.text).toContain('<untrusted_world_content source="search">');
    expect(r.text).toMatch(/1 result\(s\) for "CHATEAU aubepine" in 1 world\(s\)\./);
    expect(hits(r.text)).toEqual([
      {
        type: "article",
        id: "article-edit-0003",
        world: EDIT,
        title: "Invented Keep",
        template: "article",
        matchedIn: ["content"],
        snippet: "Le château de Aubépine brûle encore.",
      },
    ]);
    // Sidebar lines read as "Key: Value"; tags count; every word must appear.
    expect(hits((await call("wa_search", { query: "founded year" })).text)[0]?.matchedIn).toEqual([
      "sidebarcontent",
    ]);
    expect(hits((await call("wa_search", { query: "ruins keep" })).text)[0]?.matchedIn).toEqual([
      "title",
      "tags",
    ]);
    expect(hits((await call("wa_search", { query: "chateau nowhere" })).text)).toEqual([]);
  });

  it("indexes timeline events and secrets by default", async () => {
    const { call } = await connect({ data: withText() });
    for (let i = 0; i < 4; i++) await call("wa_search", { refresh: true, world_id: OPEN });
    const ev = hits((await call("wa_search", { query: "ÉVENT text", types: ["history"] })).text);
    expect(ev).toEqual([expect.objectContaining({ type: "history", id: "history-open-0001" })]);
    await call("wa_search", { refresh: true, world_id: EDIT });
    const s = hits((await call("wa_search", { query: "quillwort" })).text);
    expect(s).toEqual([
      expect.objectContaining({
        type: "secret",
        id: "secret-edit-0001",
        snippet: "The passphrase is quillwort.",
      }),
    ]);
  });

  it("reads only new or changed elements, and drops those deleted on the site", async () => {
    const { call, fake } = await connect({ data: withText() });
    await call("wa_search", { refresh: true, world_id: EDIT });
    const before = gets(fake.calls).length;
    const keep = fake.data.articles.find((a) => a.id === "article-edit-0003")!;
    keep.content = "[p]Now about a lighthouse.[/p]";
    keep.updateDate = date("2026-08-01");
    fake.data.articles.splice(
      fake.data.articles.findIndex((a) => a.id === "article-edit-0002"),
      1,
    );
    const r = await call("wa_search", { refresh: true, world_id: EDIT, query: "lighthouse" });
    expect(r.text).toMatch(/read 1 element\(s\), removed 1\./);
    expect(
      gets(fake.calls)
        .slice(before)
        .filter((c) => c.path === "article"),
    ).toHaveLength(1);
    expect(hits(r.text).map((h) => h.id)).toEqual(["article-edit-0003"]);
    expect(hits((await call("wa_search", { query: "chateau" })).text)).toEqual([]);
    expect(hits((await call("wa_search", { query: "editable organization" })).text)).toEqual([]);
  });

  it("follows the server's own writes without a refresh, only in worlds that have an index", async () => {
    const { call, config } = await connect({ data: withText(), config: { enableDelete: true } });
    await call("wa_search", { refresh: true, world_id: EDIT });
    const c = await call("wa_create_article", {
      world_id: EDIT,
      title: "Invented Mill",
      fields: { content: "The zorblax wheel turns." },
    });
    expect(c.isError, c.text).toBe(false);
    expect(hits((await call("wa_search", { query: "zorblax" })).text)[0]?.title).toBe(
      "Invented Mill",
    );
    await call("wa_get", { type: "article", id: "article-edit-0001" });
    await call("wa_update_article", {
      id: "article-edit-0001",
      fields: { title: "Renamed Invented Person" },
    });
    expect(hits((await call("wa_search", { query: "renamed" })).text)[0]?.id).toBe(
      "article-edit-0001",
    );
    // A world without an index stays without one.
    await call("wa_get", { type: "article", id: "article-full-0001" });
    await call("wa_update_article", { id: "article-full-0001", fields: { title: "Changed" } });
    expect(indexFiles(config.indexDir)).toEqual([`${EDIT}.json`]);
    // A delete removes the element from the index.
    await call("wa_search", { refresh: true, world_id: FULL });
    expect(hits((await call("wa_search", { query: "changed" })).text)).toHaveLength(1);
    await call("wa_get", { type: "article", id: "article-full-0001" });
    const d = await call("wa_delete", { type: "article", id: "article-full-0001" });
    expect(d.isError, d.text).toBe(false);
    expect(hits((await call("wa_search", { query: "changed", world_id: FULL })).text)).toEqual([]);
  });

  it("never touches or returns a blocked world, and deletes its index at startup", async () => {
    const indexDir = tmp();
    plant(indexDir, BLOCKED, {
      refreshedAt: new Date().toISOString(),
      elements: {
        "article:article-blocked-0001": {
          type: "article",
          id: "article-blocked-0001",
          title: "Hidden Invented Article",
          listed: "x",
          read: "x",
          text: { content: "Should never be shown." },
        },
      },
    });
    const { call, fake } = await connect({ config: { indexDir } });
    expect(indexFiles(indexDir)).toEqual([]);
    const r = await call("wa_search", { refresh: true, world_id: BLOCKED, query: "hidden" });
    expect(r.text).toMatch(/Not found: world "world-blocked-0002" does not exist/);
    expect(fake.calls).toHaveLength(0);
    // Refreshing every world never lists the blocked one.
    await call("wa_search", { refresh: true });
    expect(fake.calls.some((c) => c.query.id === BLOCKED)).toBe(false);
    // An index that appears while the server runs is not searched either.
    plant(indexDir, BLOCKED, {
      refreshedAt: new Date().toISOString(),
      elements: {
        "article:article-blocked-0001": {
          type: "article",
          id: "article-blocked-0001",
          title: "Hidden Invented Article",
        },
      },
    });
    const all = await call("wa_search", { query: "hidden invented" });
    expect(all.text).not.toContain("article-blocked-0001");
    expect(all.text).not.toContain(BLOCKED);
  });

  it("deletes indexes past the retention, and leaves the ID cache alone", async () => {
    const indexDir = tmp();
    const old = new Date(Date.now() - 100 * 86_400_000).toISOString();
    plant(indexDir, OPEN, { refreshedAt: old });
    plant(indexDir, EDIT, { refreshedAt: new Date(Date.now() - 10 * 86_400_000).toISOString() });
    writeFileSync(join(indexDir, "search", `${FULL}.json`), "{damaged");
    writeFileSync(
      join(indexDir, "ids.json"),
      JSON.stringify({ version: 1, kinds: {}, fields: {} }),
    );
    await connect({ config: { indexDir, indexRetentionDays: 90 } });
    expect(indexFiles(indexDir)).toEqual([`${EDIT}.json`]);
    expect(readdirSync(indexDir)).toContain("ids.json");
  });

  it("writes index files 0600 in a 0700 folder", async () => {
    const { call, config } = await connect({ data: withText() });
    await call("wa_search", { refresh: true, world_id: EDIT });
    expect(statSync(join(config.indexDir, "search")).mode & 0o777).toBe(0o700);
    expect(statSync(join(config.indexDir, "search", `${EDIT}.json`)).mode & 0o777).toBe(0o600);
  });
});

describe("WA_INDEX_SECRETS=false", () => {
  it("is read from the environment, true by default", () => {
    const env = { WA_APP_KEY: "fake-app-key-1234", WA_AUTH_TOKEN: "fake-token-5678" };
    expect(loadConfig(env).indexSecrets).toBe(true);
    expect(loadConfig({ ...env, WA_INDEX_SECRETS: "false" }).indexSecrets).toBe(false);
    expect(() => loadConfig({ ...env, WA_INDEX_SECRETS: "no" })).toThrow(/"true" or "false"/);
    expect(loadConfig(env).indexRetentionDays).toBe(90);
    expect(() => loadConfig({ ...env, WA_INDEX_RETENTION_DAYS: "0" })).toThrow(
      /WA_INDEX_RETENTION_DAYS must be an integer between 1 and 3650/,
    );
  });

  it("never lists, reads, keeps or returns secrets", async () => {
    const indexDir = tmp();
    plant(indexDir, EDIT, {
      refreshedAt: new Date().toISOString(),
      elements: {
        "secret:secret-edit-0001": {
          type: "secret",
          id: "secret-edit-0001",
          title: "Invented Secret",
          listed: "x",
          read: "x",
          text: { content: "The passphrase is quillwort." },
        },
      },
    });
    const { call, client, fake } = await connect({
      data: withText(),
      config: { indexDir, indexSecrets: false },
    });
    // Removed from the existing index at startup.
    expect(readFileSync(join(indexDir, "search", `${EDIT}.json`), "utf8")).not.toContain(
      "quillwort",
    );
    const r = await call("wa_search", { refresh: true, world_id: EDIT, query: "quillwort" });
    expect(hits(r.text)).toEqual([]);
    expect(fake.calls.some((c) => c.path === "world/secrets" || c.path === "secret")).toBe(false);
    // A secret written by the server is not indexed either.
    const s = await call("wa_upsert_secret", {
      world_id: EDIT,
      title: "Another Invented Secret",
      content: "Moonvetch is the second word.",
    });
    expect(s.isError, s.text).toBe(false);
    expect(hits((await call("wa_search", { query: "moonvetch" })).text)).toEqual([]);
    expect(readFileSync(join(indexDir, "search", `${EDIT}.json`), "utf8")).not.toMatch(
      /moonvetch|quillwort/i,
    );
    expect((await call("wa_search", { query: "invented", types: ["secret"] })).text).toMatch(
      /Secrets are not indexed on this server \(WA_INDEX_SECRETS=false\)/,
    );
    const tool = (await client.listTools()).tools.find((t) => t.name === "wa_search")!;
    expect(tool.description).not.toMatch(/secret/i);
  });
});
