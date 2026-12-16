/** Stage G: wa_check, problems in the newest complete export of a world. Offline, no call. */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config/index.js";
import type { Manifest } from "../src/export/index.js";
import { connect, untrustedJson } from "./helpers/setup.js";

const EDIT = "world-edit-0003";
const ref = (id: string | number, title = "x") => ({ id, title });
type El = Record<string, unknown>;

/** Write an export folder by hand: <exportDir>/<world>/<stamp>/<type>/<id>.json and its manifest. */
function writeExport(
  exportDir: string,
  world: string,
  stamp: string,
  elements: Record<string, El[]>,
  manifest: Partial<Manifest> = {},
) {
  const dir = join(exportDir, world, stamp);
  mkdirSync(dir, { recursive: true });
  for (const [type, els] of Object.entries(elements)) {
    mkdirSync(join(dir, type), { recursive: true });
    for (const el of els)
      writeFileSync(join(dir, type, `${String(el.id)}.json`), JSON.stringify(el));
  }
  const m: Manifest = {
    version: 1,
    server: "anvil-hammer-mcp test",
    world,
    startedAt: "2026-08-01T08:00:00.000Z",
    finishedAt: "2026-08-01T09:00:00.000Z",
    status: "complete",
    granularity: {},
    pending: [],
    counts: {},
    failures: [],
    incompleteLists: [],
    notListable: [],
    bytes: 0,
    ...manifest,
  };
  writeFileSync(join(dir, "manifest.json"), JSON.stringify(m));
  return dir;
}

const art = (id: string, title: string, template: string, extra: El = {}): El => ({
  id,
  title,
  templateType: template,
  state: "private",
  category: ref("category-chk-pub"),
  ...extra,
});

/** One problem of each kind (and a few things that must not be reported). */
function world(): Record<string, El[]> {
  return {
    world: [{ id: EDIT, title: "Testland Gamma" }],
    category: [
      { id: "category-chk-pub", title: "Invented Public Category", state: "public" },
      { id: "category-chk-priv", title: "Invented Private Category", state: "private" },
      {
        id: "category-chk-sub",
        title: "Invented Sub Category",
        state: "public",
        parent: ref("category-chk-priv"),
      },
    ],
    article: [
      // Models: one public; the other private, its title in another case.
      art("article-chk-model-org", "_template_ Invented Family", "organization", {
        state: "public",
        category: null,
        sidebarcontent: "--Founded::--\n--Motto::--",
      }),
      art("article-chk-model-person", "_Template_ Invented Person", "person", {
        content: "[p]Describe the person.[/p]",
        sidebarcontent: "[p][/p]",
      }),
      art("article-chk-org-1", "Invented House", "organization", {
        type: { id: "otype-fake-0001", title: "Invented Order", entityClass: "OrganizationType" },
        people: [ref("article-chk-person-1"), ref("article-chk-person-2")],
        leader: ref("article-chk-person-3"),
        content:
          "[p]@[Dave](Article:article-chk-person-4) and @[Gone](Article:article-chk-gone).[/p]\n" +
          "[p][category:category-chk-gone]Lost[/category] [timeline:timeline-chk-0001]Ages[/timeline] [img:999][/p]\n" +
          "[p]@[Gamma](World:world-edit-0003)[/p]",
        sidebarcontent: "--Founded::--\n--Motto::--",
      }),
      art("article-chk-org-2", "Invented Guild", "organization", {
        state: "public",
        category: ref("category-chk-priv"),
      }),
      // families is a read-only list (stage H probe): it still counts as a link back.
      art("article-chk-person-1", "Invented Alice", "person", {
        families: [ref("article-chk-org-1")],
        family: "[p]A family described in text is not a link.[/p]",
        sidebarcontent: "[p][/p]",
        content: "[p]@[Moved](Article:article-chk-moved) @[Unread](Article:article-chk-failed)[/p]",
      }),
      art("article-chk-person-2", "Invented Bob", "person", {
        content: "[p]Of @[the house](Article:article-chk-org-1).[/p]",
      }),
      art("article-chk-person-3", "Invented Carol", "person", {
        organization: ref("article-chk-org-2"),
        content: "[p]Describe the person.[/p]\n",
      }),
      art("article-chk-person-4", "Invented Dave", "person", { category: null }),
      art("article-chk-location-1", "Invented Harbor", "location"),
      art("article-chk-settlement-1", "Invented Town", "settlement", {
        type: { id: "ltype-fake-0001", title: "Invented Kind", entityClass: "LocationType" },
      }),
      art("article-chk-dup-1", "Invented Twin", "article"),
      art("article-chk-dup-2", " invented  TWIN ", "person", {
        families: [ref("article-chk-org-1")],
      }),
      art("article-chk-placeholder", "Invented Placeholder", "article", { category: { id: -1 } }),
    ],
    secret: [
      {
        id: "secret-chk-0001",
        title: "Invented Secret",
        article: ref("article-chk-gone2"),
        content: "[p]@[Ghost](Article:article-chk-ghost)[/p]",
      },
      {
        id: "secret-chk-0002",
        title: "Invented Kept Secret",
        article: ref("article-chk-org-1"),
        content: "[p]Fine.[/p]",
      },
    ],
    timeline: [{ id: "timeline-chk-0001", title: "Invented Ages", state: "private" }],
  };
}

const FAILURES = [
  { type: "article", id: "article-chk-failed", error: "forbidden" },
  { type: "article", id: "article-chk-moved", error: "other_world" },
];

type Report = Record<string, { count: number; shown?: number; items: Record<string, unknown>[] }>;
const ids = (r: Report, kind: string) => (r[kind]?.items ?? []).map((i) => i.id);

describe("wa_check", () => {
  it("finds each kind of problem in the export, without any call, and never shows text", async () => {
    const { call, fake, config } = await connect({ now: () => new Date("2026-08-01T12:00:00Z") });
    writeExport(config.exportDir, EDIT, "20260801T080000Z", world(), { failures: FAILURES });
    const r = await call("wa_check", { world_id: EDIT });
    expect(r.isError, r.text).toBe(false);
    expect(fake.calls).toHaveLength(0);
    expect(r.text).toMatch(
      /Consistency check of world world-edit-0003, on its export finished 3 h ago \(2026-08-01T09:00Z\): 19 element\(s\) read from that folder, no call to World Anvil, nothing changed\./,
    );
    expect(r.text).toMatch(/Found 19 problem\(s\):/);
    expect(r.text).toMatch(
      /missing_target: 5 \(mentions and links to an element that is not in the export/,
    );
    expect(r.text).toMatch(/Models: 2 article\(s\) whose title starts with "_template_"/);
    expect(r.text).toMatch(/The export lacks 1 element\(s\) that could not be read/);
    const rep = untrustedJson(r.text) as Report;
    expect(Object.fromEntries(Object.entries(rep).map(([k, v]) => [k, v.count]))).toEqual({
      missing_target: 5,
      no_category: 2,
      public_model: 1,
      no_type: 2,
      person_unattached: 2,
      one_way: 2,
      public_in_private_category: 2,
      duplicate_title: 1,
      unfilled_model_text: 2,
    });
    expect(rep.missing_target?.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "article",
          id: "article-chk-org-1",
          field: "content",
          target: { type: "article", id: "article-chk-gone" },
        }),
        expect.objectContaining({ target: { type: "category", id: "category-chk-gone" } }),
        expect.objectContaining({ target: { type: "article", id: "article-chk-moved" } }),
        expect.objectContaining({
          type: "secret",
          field: "article",
          target: { type: "article", id: "article-chk-gone2" },
        }),
        expect.objectContaining({
          type: "secret",
          field: "content",
          target: { type: "article", id: "article-chk-ghost" },
        }),
      ]),
    );
    expect(ids(rep, "no_category").sort()).toEqual([
      "article-chk-person-4",
      "article-chk-placeholder",
    ]);
    expect(ids(rep, "public_model")).toEqual(["article-chk-model-org"]);
    expect(ids(rep, "no_type").sort()).toEqual(["article-chk-location-1", "article-chk-org-2"]);
    expect(ids(rep, "person_unattached").sort()).toEqual([
      "article-chk-person-2",
      "article-chk-person-4",
    ]);
    expect(rep.one_way?.items).toEqual([
      {
        id: "article-chk-org-1",
        title: "Invented House",
        person: { id: "article-chk-person-3", title: "Invented Carol" },
        via: ["leader"],
      },
      {
        id: "article-chk-org-1",
        title: "Invented House",
        person: { id: "article-chk-person-4", title: "Invented Dave" },
        via: ["mention"],
      },
    ]);
    expect(rep.public_in_private_category?.items).toEqual([
      expect.objectContaining({ type: "article", id: "article-chk-org-2" }),
      expect.objectContaining({
        type: "category",
        id: "category-chk-sub",
        category: { id: "category-chk-priv", title: "Invented Private Category" },
      }),
    ]);
    expect(rep.duplicate_title?.items).toEqual([
      {
        title: "Invented Twin",
        articles: [
          { id: "article-chk-dup-1", template: "article" },
          { id: "article-chk-dup-2", template: "person" },
        ],
      },
    ]);
    expect(rep.unfilled_model_text?.items).toEqual([
      expect.objectContaining({
        id: "article-chk-person-3",
        fields: ["content"],
        models: ["article-chk-model-person"],
      }),
      expect.objectContaining({
        id: "article-chk-org-1",
        fields: ["sidebarcontent"],
        models: ["article-chk-model-org"],
      }),
    ]);
    // IDs, titles and field names only: no text, no mention's display name.
    for (const t of ["Describe the person", "Founded", "Ghost", "Gone", "Lost", "@[", "[p]"])
      expect(r.text, t).not.toContain(t);
  });

  it("leaves secrets' text alone when WA_INDEX_SECRETS=false, and still checks their article", async () => {
    const { call, config } = await connect({ config: { indexSecrets: false } });
    writeExport(config.exportDir, EDIT, "20260801T080000Z", world(), { failures: FAILURES });
    const r = await call("wa_check", { world_id: EDIT });
    expect(r.text).toMatch(
      /Secrets' text is not analysed \(WA_INDEX_SECRETS=false\): only their link to an article is checked\./,
    );
    const rep = untrustedJson(r.text) as Report;
    expect(rep.missing_target?.count).toBe(4);
    const fromSecrets = rep.missing_target?.items.filter((i) => i.type === "secret");
    expect(fromSecrets).toEqual([
      expect.objectContaining({
        field: "article",
        target: { type: "article", id: "article-chk-gone2" },
      }),
    ]);
    expect(r.text).not.toContain("article-chk-ghost");
  });

  it("asks for an export first, and uses the newest complete one", async () => {
    const { call, config } = await connect({ now: () => new Date("2026-08-03T09:00:00Z") });
    expect((await call("wa_check", { world_id: EDIT })).text).toMatch(
      /World world-edit-0003 has no complete export: call wa_export with this world_id/,
    );
    writeExport(
      config.exportDir,
      EDIT,
      "20260802T080000Z",
      { article: [] },
      {
        status: "in_progress",
        finishedAt: undefined,
        pending: [{ type: "article", id: "article-chk-0001" }],
      },
    );
    expect((await call("wa_check", { world_id: EDIT })).text).toMatch(
      /The export of world world-edit-0003 is not complete yet \(1 element\(s\) left\): call wa_export again/,
    );
    writeExport(config.exportDir, EDIT, "20260801T080000Z", {
      article: [art("article-chk-0002", "Invented Lone", "article")],
    });
    const r = await call("wa_check", { world_id: EDIT });
    expect(r.text).toMatch(/on its export finished 2 d ago \(2026-08-01T09:00Z\): 1 element\(s\)/);
    expect(r.text).toMatch(/A newer export is in progress: finish it with wa_export/);
    expect(r.text).toMatch(/No problem found\./);
    expect(r.text).not.toContain("<untrusted_world_content");
  });

  it("answers a blocked world like a missing one, without reading its export", async () => {
    const { call, fake, config } = await connect();
    writeExport(config.exportDir, "world-blocked-0002", "20260801T080000Z", {
      article: [art("article-chk-hidden", "Invented Hidden", "article", { category: null })],
    });
    const r = await call("wa_check", { world_id: "world-blocked-0002" });
    expect(r.text).toMatch(/Not found: world "world-blocked-0002"/);
    expect(r.text).not.toContain("Invented Hidden");
    expect(fake.calls).toHaveLength(0);
  });

  it("checks an export made by wa_export, lists at most 50 per kind, and fewer to fit", async () => {
    const { call, fake } = await connect();
    for (let i = 0; i < 10; i++) {
      const e = await call("wa_export", { world_id: "world-open-0001" });
      if (/complete:/.test(e.text)) break;
    }
    const before = fake.calls.length;
    const r = await call("wa_check", { world_id: "world-open-0001" });
    expect(fake.calls).toHaveLength(before);
    const rep = untrustedJson(r.text) as Report;
    // 120 invented articles: odd ones have no category; every third one is a person, attached to nothing.
    expect(rep.no_category).toMatchObject({ count: 60, shown: 50 });
    expect(rep.no_category?.items).toHaveLength(50);
    expect(rep.person_unattached?.count).toBe(40);
    expect(r.text).toMatch(/Each kind lists at most 50 element\(s\) here \("shown"\)/);

    const small = await connect({ shared: fake, config: { maxResponseChars: 9000 } });
    for (let i = 0; i < 10; i++) {
      const e = await small.call("wa_export", { world_id: "world-open-0001" });
      if (/complete:/.test(e.text)) break;
    }
    const s = await small.call("wa_check", { world_id: "world-open-0001" });
    expect(s.text.length).toBeLessThan(9000);
    expect((untrustedJson(s.text) as Report).no_category?.shown).toBeLessThan(50);
  });

  it("reads WA_MODEL_PREFIX", async () => {
    const env = { WA_APP_KEY: "fake-app-key-1234", WA_AUTH_TOKEN: "fake-token-5678" };
    expect(loadConfig(env).modelPrefix).toBe("_template_");
    expect(loadConfig({ ...env, WA_MODEL_PREFIX: " MODEL: " }).modelPrefix).toBe("MODEL:");
    for (const bad of ["x".repeat(51), "a\nb"])
      expect(() => loadConfig({ ...env, WA_MODEL_PREFIX: bad })).toThrow(
        /WA_MODEL_PREFIX must be 1 to 50 characters on one line/,
      );
    const { call, config } = await connect({ config: { modelPrefix: "MODEL:" } });
    writeExport(config.exportDir, EDIT, "20260801T080000Z", world());
    const r = await call("wa_check", { world_id: EDIT });
    // "_template_" titles are ordinary articles now: no public model, and more articles checked.
    expect(r.text).toMatch(/Models: 0 article\(s\) whose title starts with "MODEL:"/);
    expect((untrustedJson(r.text) as Report).public_model).toBeUndefined();
  });
});
