/** Stage L: risky fields are described, never refused; a restore survives dead links. Offline; invented values. */
import { describe, expect, it } from "vitest";
import { REGISTRY } from "../src/registry/index.js";
import { seedData } from "./helpers/fake-wa.js";
import { connect, untrustedJson } from "./helpers/setup.js";

const WORLD = "world-edit-0003";
const patches = (calls: { method: string }[]) => calls.filter((c) => c.method === "PATCH");

async function open(opts: Parameters<typeof connect>[0] = {}) {
  const s = await connect(opts);
  await s.call("wa_get", { type: "world", id: WORLD });
  return s;
}
const script = { type: "world", id: WORLD, data: { displayJs: "invented();" } };

describe("risky fields", () => {
  it("are written at once, without a code or a question, and the result says the risk", async () => {
    const { call, fake, elicited } = await open({
      elicit: () => ({ action: "decline" }),
    });
    const r = await call("wa_update", script);
    expect(r.isError, r.text).toBe(false);
    expect(patches(fake.calls)).toHaveLength(1);
    expect(elicited).toHaveLength(0);
    expect(r.text).toContain("Risky fields written");
    expect(r.text).toContain("displayJs: loads code on every page of the world");
  });

  it("are announced by a dry run, which tells the assistant to ask in the conversation", async () => {
    const { call, fake } = await open();
    const r = await call("wa_update", { ...script, dry_run: true });
    expect(r.text).toContain("Risky: tell the user and get their yes in the conversation");
    expect(patches(fake.calls)).toHaveLength(0);
  });

  it("are named in the write tools' descriptions and in wa_describe", async () => {
    const { client, call } = await open();
    const { tools } = await client.listTools();
    for (const name of ["wa_create", "wa_update"]) {
      const d = tools.find((t) => t.name === name)!.description!;
      expect(d, name).toMatch(/world \([^)]*displayJs/);
      expect(d, name).toMatch(/secret \(author\)/);
    }
    for (const name of ["wa_create_article", "wa_update_article"])
      expect(tools.find((t) => t.name === name)!.description, name).toMatch(
        /article \([^)]*displayCss/,
      );
    const r = await call("wa_describe", { type: "world" });
    expect(r.text).toContain("loads code on every page of the world");
  });

  it("say nothing for an ordinary setting", async () => {
    const { call } = await open();
    const r = await call("wa_update", { ...script, data: { displayMaps: false } });
    expect(r.isError, r.text).toBe(false);
    expect(r.text).not.toMatch(/risky/i);
  });

  it("never include a world's owner, its co-authors or its access code", () => {
    for (const k of ["owner", "authors", "accessCode"])
      expect(REGISTRY.world!.fields[k], k).toMatchObject({ writable: false });
  });
});

describe("restore with a link to an element deleted since", () => {
  it("restores the rest and says which link was left out", async () => {
    const data = seedData();
    const el = data.articles.find((a) => a.id === "article-edit-0001")!;
    data.articles.push({ ...el, id: "article-gone-0001", title: "Gone" });
    el.organization = { id: "article-gone-0001", title: "Gone" };
    const { call, fake } = await connect({ data });
    await call("wa_get", { type: "article", id: el.id });
    const up = await call("wa_update", {
      type: "article",
      id: el.id,
      data: { organization: null, nickname: "Changed" },
    });
    expect(up.isError, up.text).toBe(false);
    data.articles.splice(
      data.articles.findIndex((a) => a.id === "article-gone-0001"),
      1,
    );
    const list = untrustedJson((await call("wa_restore", { type: "article", id: el.id })).text) as {
      backup_id: string;
    }[];
    const r = await call("wa_restore", {
      type: "article",
      id: el.id,
      backup_id: list[0]!.backup_id,
    });
    expect(r.isError, r.text).toBe(false);
    expect(r.text).toMatch(/Not restored: 1 link\(s\) in organization/);
    expect(patches(fake.calls).at(-1)).toMatchObject({ body: { nickname: "Original nickname" } });
  });
});

describe("lists of links between articles", () => {
  it("are written as references, replaced and emptied, and say what World Anvil changes", async () => {
    const { call, fake } = await connect();
    const id = "article-edit-0001";
    await call("wa_get", { type: "article", id });
    const f = REGISTRY.article!.templates!.person!.fields;
    expect(f.religions!.note).toMatch(/replaces the whole list.*also updates "deities"/s);
    const set = await call("wa_update_article", {
      id,
      template: "person",
      links: { religions: ["article-edit-0002"] },
    });
    expect(set.isError, set.text).toBe(false);
    expect(patches(fake.calls).at(-1)).toMatchObject({
      body: { religions: [{ id: "article-edit-0002" }] },
    });
    const none = await call("wa_update_article", {
      id,
      template: "person",
      links: { religions: [] },
    });
    expect(none.isError, none.text).toBe(false);
    expect(patches(fake.calls).at(-1)).toMatchObject({ body: { religions: [] } });
  });

  it("still have to stay in the same world", async () => {
    const { call, fake } = await connect();
    const id = "article-edit-0001";
    await call("wa_get", { type: "article", id });
    const r = await call("wa_update_article", {
      id,
      template: "person",
      links: { religions: ["article-open-0001"] },
    });
    expect(r.isError).toBe(true);
    expect(patches(fake.calls)).toHaveLength(0);
  });
});
