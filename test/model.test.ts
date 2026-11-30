/** Stage G: creating an article from a model article (alone and in a batch). Offline. */
import { describe, expect, it } from "vitest";
import { type RecordedCall, seedData } from "./helpers/fake-wa.js";
import { connect, untrustedJson } from "./helpers/setup.js";

const EDIT = "world-edit-0003";
const MODEL = "article-edit-0010";
const ORDER = { entityClass: "OrganizationType", id: "otype-fake-0001", title: "Invented Order" };
const wref = (id: string) => ({ id, entityClass: "World" });
const date = (d: string) => ({ date: `${d} 10:00:00.000000`, timezone_type: 3, timezone: "UTC" });
const puts = (calls: RecordedCall[]) => calls.filter((c) => c.method === "PUT");
const tokenOf = (text: string) => /confirm: "([A-Za-z0-9_-]{20,})"/.exec(text)?.[1];

function data() {
  const d = seedData();
  (d as { subscribergroups: unknown[] }).subscribergroups.push({
    id: "subscribergroup-edit-0001",
    title: "Invented Readers",
    world: wref(EDIT),
  });
  d.articles.push(
    {
      id: MODEL,
      title: "_template_ Invented Guild",
      entityClass: "Organization",
      templateType: "organization",
      state: "public",
      isDraft: false,
      world: wref(EDIT),
      category: {
        id: "category-edit-0001",
        title: "Invented Editable Category",
        entityClass: "Category",
      },
      subscribergroups: [{ id: "subscribergroup-edit-0001", title: "Invented Readers" }],
      type: ORDER,
      tags: "guild, invented",
      icon: "ra ra-castle",
      sidebarcontent: "--Founded::--\n--Motto::--",
      content: "[p]Model text, not to copy.[/p]",
      motto: "Model motto",
      leader: { id: "article-edit-0001", title: "Editable Person", entityClass: "Person" },
      cover: { id: -1 },
      updateDate: date("2026-07-10"),
    },
    {
      id: "article-full-0010",
      title: "_template_ Elsewhere",
      entityClass: "Article",
      templateType: "article",
      world: wref("world-full-0004"),
      updateDate: date("2026-07-10"),
    },
    {
      id: "article-blocked-0010",
      title: "_template_ Hidden",
      entityClass: "Article",
      templateType: "article",
      world: wref("world-blocked-0002"),
      updateDate: date("2026-07-10"),
    },
  );
  return d;
}

const planned = (text: string) =>
  JSON.parse(/\{\n {2}"method": "PUT"[\s\S]*?\n\}/.exec(text)![0]) as {
    body: Record<string, unknown>;
  };

describe("wa_create_article with model_id", () => {
  it("copies the structure, never the content, and the dry run shows it", async () => {
    const { call, fake } = await connect({ data: data() });
    const r = await call("wa_create_article", {
      world_id: EDIT,
      title: "Invented New Guild",
      model_id: MODEL,
      copy_text: ["sidebarcontent"],
      fields: { content: "Its own text." },
      dry_run: true,
    });
    expect(r.isError, r.text).toBe(false);
    expect(r.text).toMatch(
      /Copied from the model article article-edit-0010: templateType, category, subscribergroups, tags, icon, type, sidebarcontent \(their values are in the body above\)\. The model was not changed\./,
    );
    const body = planned(r.text).body;
    expect(body).toMatchObject({
      title: "Invented New Guild",
      templateType: "organization",
      category: { id: "category-edit-0001" },
      subscribergroups: [{ id: "subscribergroup-edit-0001" }],
      type: { id: "otype-fake-0001" },
      tags: "guild, invented",
      icon: "ra ra-castle",
      sidebarcontent: "--Founded::--\n--Motto::--",
      content: "[p]Its own text.[/p]",
      state: "private",
      isDraft: true,
    });
    for (const k of ["motto", "leader", "cover"]) expect(body[k], k).toBeUndefined();
    expect(puts(fake.calls)).toHaveLength(0);
  });

  it("creates the article private and draft, and leaves the model as it was", async () => {
    const { call, fake } = await connect({ data: data() });
    const r = await call("wa_create_article", {
      world_id: EDIT,
      title: "Invented Second Guild",
      model_id: MODEL,
    });
    expect(r.isError, r.text).toBe(false);
    const made = fake.data.articles.find((a) => a.title === "Invented Second Guild")!;
    expect(made).toMatchObject({
      templateType: "organization",
      state: "private",
      isDraft: true,
      category: { id: "category-edit-0001" },
      type: { id: "otype-fake-0001" },
    });
    expect(made.sidebarcontent).toBeUndefined();
    expect(fake.calls.some((c) => c.method === "PATCH")).toBe(false);
    expect(fake.data.articles.find((a) => a.id === MODEL)!.updateDate).toEqual(date("2026-07-10"));
  });

  it("lets the call's own values win, and refuses another template", async () => {
    const { call } = await connect({ data: data() });
    const own = await call("wa_create_article", {
      world_id: EDIT,
      title: "Invented Third Guild",
      template: "organization",
      model_id: MODEL,
      fields: { tags: "own tags" },
      dry_run: true,
    });
    expect(planned(own.text).body.tags).toBe("own tags");
    expect(own.text).toMatch(
      /Copied from the model article article-edit-0010: templateType, category, subscribergroups, icon, type /,
    );
    const other = await call("wa_create_article", {
      world_id: EDIT,
      title: "Invented Person",
      template: "person",
      model_id: MODEL,
    });
    expect(other.text).toMatch(
      /the model is a organization article, and the call asks for template person/,
    );
  });

  it("refuses a model of another world, of a blocked world, and wrong copy_text", async () => {
    const { call, fake } = await connect({ data: data() });
    const cases: [Record<string, unknown>, RegExp][] = [
      [
        { model_id: "article-full-0010" },
        /the model article "article-full-0010" is in another world/,
      ],
      [{ model_id: "article-blocked-0010" }, /Not found: article "article-blocked-0010"/],
      [{ model_id: "secret-open-noworld-0001" }, /Not found: article "secret-open-noworld-0001"/],
      [{ copy_text: ["sidebarcontent"] }, /copy_text needs model_id/],
      [
        { model_id: MODEL, copy_text: ["motto"] },
        /copy_text lists "motto", which is not a text field of organization/,
      ],
      [
        { model_id: MODEL, copy_text: ["sidebarcontent"], fields: { sidebarcontent: "Mine" } },
        /"sidebarcontent" is both given and listed in copy_text/,
      ],
    ];
    for (const [args, why] of cases) {
      const r = await call("wa_create_article", { world_id: EDIT, title: "Invented X", ...args });
      expect(r.text, JSON.stringify(args)).toMatch(why);
    }
    expect(puts(fake.calls)).toHaveLength(0);
  });
});

describe("models in a batch", () => {
  it("creates from a model, and ignores the model when an upsert updates", async () => {
    const { call, fake } = await connect({ data: data() });
    const ops = [
      {
        op: "create_article",
        title: "Invented Batch Guild",
        model_id: MODEL,
        copy_text: ["sidebarcontent"],
      },
      {
        op: "upsert_article",
        title: "Editable Organization",
        template: "organization",
        model_id: MODEL,
        fields: { motto: "Invented new motto" },
      },
    ];
    const dry = await call("wa_batch", { world_id: EDIT, operations: ops });
    const reports = (untrustedJson(dry.text) as { operations: Record<string, unknown>[] })
      .operations;
    expect(reports[0]).toMatchObject({
      result: "would_create",
      copied: [
        "templateType",
        "category",
        "subscribergroups",
        "tags",
        "icon",
        "type",
        "sidebarcontent",
      ],
      send: expect.objectContaining({
        templateType: "organization",
        type: { id: "otype-fake-0001" },
      }),
    });
    expect(reports[1]).toMatchObject({
      result: "would_update",
      warnings: [
        expect.stringMatching(/model_id and copy_text apply only when the article is created/),
      ],
    });
    const run = await call("wa_batch", {
      world_id: EDIT,
      operations: ops,
      confirm: tokenOf(dry.text)!,
    });
    expect(run.text).toMatch(/2 done/);
    expect(fake.data.articles.find((a) => a.title === "Invented Batch Guild")).toMatchObject({
      sidebarcontent: "--Founded::--\n--Motto::--",
      category: { id: "category-edit-0001" },
      state: "private",
    });
  });
});
