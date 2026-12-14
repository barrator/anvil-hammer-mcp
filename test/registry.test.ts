import { describe, expect, it } from "vitest";
import { NOT_YET_WRITABLE } from "../src/registry/build.js";
import { REGISTRY, scopeOf } from "../src/registry/index.js";
import { LIVE_OBSERVED } from "../src/registry/observed.js";
import { connect } from "./helpers/setup.js";

describe("registry", () => {
  it("covers every element type of the spec, plus eras", () => {
    expect(Object.keys(REGISTRY).sort()).toEqual(
      [
        "article",
        "block",
        "blockfolder",
        "blocktemplate",
        "blocktemplatepart",
        "canvas",
        "category",
        "chronicle",
        "era",
        "history",
        "image",
        "layer",
        "manuscript",
        "manuscript_beat",
        "manuscript_bookmark",
        "manuscript_label",
        "manuscript_part",
        "manuscript_plot",
        "manuscript_stat",
        "manuscript_tag",
        "manuscript_version",
        "map",
        "marker",
        "markergroup",
        "markertype",
        "note",
        "notebook",
        "notesection",
        "rpgsystem",
        "secret",
        "subscribergroup",
        "timeline",
        "user",
        "variable",
        "variablecollection",
        "world",
      ].sort(),
    );
  });

  /** Walk a type's parent chain: does it reach something with a world link? */
  const reachesWorld = (name: string, seen = new Set<string>()): boolean => {
    const t = REGISTRY[name]!;
    if (t.world) return true;
    if (seen.has(name)) return false;
    seen.add(name);
    return t.parents.some((p) => reachesWorld(p.type, seen));
  };

  it.each(Object.values(REGISTRY))("$name is internally consistent", (t) => {
    expect(t.granularities).toContain(t.defaultGranularity);
    expect(t.granularities).toContain(t.backupGranularity);
    if (t.world) expect(t.granularities).toContain(t.world.granularity);
    expect(["verified", "unverified"]).toContain(t.status);
    for (const p of t.parents) {
      expect(REGISTRY[p.type], `parent type ${p.type}`).toBeDefined();
      expect(t.granularities).toContain(p.granularity);
      expect(t.fields[p.field], `parent field ${p.field}`).toBeDefined();
    }
    const scope = scopeOf(t);
    if (t.list) {
      const pt = t.list.parentType;
      expect(pt === "none" || pt === "user" || REGISTRY[pt] !== undefined, pt).toBe(true);
      expect(t.verbs).toContain("list");
      expect(t.list.path).toMatch(/^[a-z_]+(\/[a-z_]+)?$/);
    }
    if (scope === "world" && t.name !== "world" && t.verbs.length > 0) {
      expect(reachesWorld(t.name), "needs a way to reach its world").toBe(true);
      // Its list parent is a world element too, so lists can be access-checked.
      if (t.list) expect(scopeOf(REGISTRY[t.list.parentType]!)).toBe("world");
    }
    if (scope !== "world") {
      // Account data and shared lists are read-only here.
      expect(t.verbs.filter((v) => v !== "get" && v !== "list")).toEqual([]);
    }
    for (const [name, f] of Object.entries(t.fields)) {
      expect(["verified", "unverified"], name).toContain(f.status);
      if (f.bbcode) expect(f.kind, name).toBe("string");
      if (f.refType && f.refType !== "internal" && REGISTRY[f.refType] === undefined) {
        // Links to unregistered types are refused on writes; they must not be required.
        expect(f.requiredOnCreate, name).not.toBe(true);
      }
      if (f.hidden) expect(f.writable, `${name} hidden fields are never sent`).toBe(false);
    }
    for (const [k] of Object.entries(t.createDefaults ?? {}))
      expect(t.fields[k], `default for ${k}`).toBeDefined();
    expect(t.path).toMatch(/^[a-z_]+$/);
  });

  it("keeps account data and shared lists read-only, and knows what the API could do", () => {
    for (const name of ["user", "blocktemplate", "blocktemplatepart"])
      expect(scopeOf(REGISTRY[name]!), name).toBe("account");
    for (const name of ["markertype", "rpgsystem"])
      expect(scopeOf(REGISTRY[name]!), name).toBe("catalog");
    expect(REGISTRY.user!.verbs).toEqual(["get"]);
    expect(REGISTRY.user!.apiVerbs).toContain("update");
    expect(REGISTRY.blocktemplate!.list).toEqual({
      path: "user/blocktemplates",
      parentType: "user",
    });
    expect(REGISTRY.markertype!.list?.parentType).toBe("none");
  });

  it("knows what the E1 live run found: required fields, read-only manuscripts, no API-made collections", () => {
    expect(REGISTRY.note!.fields.content!.requiredOnCreate).toBe(true);
    expect(REGISTRY.canvas!.fields.data!.requiredOnCreate).toBe(true);
    expect(REGISTRY.manuscript_part!.fields.type!.requiredOnCreate).toBe(true);
    for (const name of Object.keys(REGISTRY).filter((n) => n.startsWith("manuscript"))) {
      expect(REGISTRY[name]!.verbs, name).toEqual(["get", "list"]);
      expect(REGISTRY[name]!.refusals?.create, name).toMatch(/read-only/);
    }
    expect(REGISTRY.variablecollection!.verbs).not.toContain("create");
    expect(REGISTRY.notebook!.list).toBeUndefined();
    expect(REGISTRY.notebook!.refusals?.list).toMatch(/cannot be listed/);
    expect(REGISTRY.canvas!.fields.data!.note).toMatch(/granularities 0 and 2, not at -1/);
    expect(REGISTRY.canvas!.fields.data).toMatchObject({
      kind: "object",
      status: "verified",
      kindConfirmed: true,
    });
    expect(Object.keys(REGISTRY.era!.fields)).toEqual(
      expect.arrayContaining([
        "isDraft",
        "isWip",
        "slug",
        "tags",
        "updateDate",
        "subscribergroups",
      ]),
    );
  });

  it("knows the quirks: images never created, eras without a route, notes typed by default", () => {
    expect(REGISTRY.image!.verbs).not.toContain("create");
    expect(REGISTRY.era!.verbs).toEqual([]);
    expect(REGISTRY.era!.quirks.join(" ")).toMatch(/No API route/);
    expect(REGISTRY.timeline!.fields.eras).toMatchObject({ refType: "era", writable: false });
    expect(REGISTRY.note!.createDefaults).toEqual({ type: "default" });
    expect(REGISTRY.variablecollection!.path).toBe("variablecollection");
    expect(REGISTRY.variablecollection!.quirks.join(" ")).toMatch(/variable_collection/);
    expect(REGISTRY.map!.fields.image).toMatchObject({ refType: "image", requiredOnCreate: true });
  });

  it("hides rendered duplicates and the profile's secrets", () => {
    expect(REGISTRY.history!.fields.parsedContent).toMatchObject({ hidden: true, writable: false });
    for (const f of ["token", "email", "discordToken", "discordRefreshToken", "dob"])
      expect(REGISTRY.user!.fields[f], f).toMatchObject({ hidden: true });
    // The profile is shown through an explicit allowlist; every other field is hidden.
    const allow = REGISTRY.user!.outputAllowlist!;
    expect(allow).toEqual(
      expect.arrayContaining(["id", "username", "title", "url", "locale", "timezone"]),
    );
    for (const [k, f] of Object.entries(REGISTRY.user!.fields))
      expect(Boolean(f.hidden), k).toBe(!allow.includes(k));
    for (const def of Object.values(REGISTRY))
      for (const k of def.outputAllowlist ?? [])
        expect(def.fields[k], `${def.name}.${k}`).toBeDefined();
  });

  it("records the owner's timeline and event observations, verified by the E1 runs", () => {
    const h = REGISTRY.history!.fields;
    // lane: from the owner's reads, then seen live as JSON text (E1 coverage and timeline runs).
    expect(h.lane).toMatchObject({ kind: "string", status: "verified", kindConfirmed: true });
    expect(h.year).toMatchObject({ kind: "string", kindConfirmed: true });
    for (const k of ["month", "day", "hour", "minute"])
      expect(h[k], k).toMatchObject({ kind: "integer", status: "verified", kindConfirmed: true });
    expect(h.parsedContent).toMatchObject({ hidden: true, status: "verified" });
    const t = REGISTRY.timeline!.fields;
    for (const k of ["type", "version", "displayRenderType", "showInToc", "allowComments", "eras"])
      expect(t[k]!.status, k).toBe("verified");
  });

  it("marks the spec-only types unverified, and the types seen live verified", () => {
    for (const name of [
      "world",
      "article",
      "category",
      "secret",
      "subscribergroup",
      "timeline",
      "history",
      // E1 runs.
      "map",
      "marker",
      "markertype",
      "notebook",
      "notesection",
      "note",
      "blockfolder",
      "canvas",
      "chronicle",
      "image",
      "era",
      "user",
      "rpgsystem",
    ])
      expect(REGISTRY[name]!.status, name).toBe("verified");
    // Never seen in a real response; an empty list confirms the list verb only.
    for (const name of ["layer", "markergroup", "block", "variable", "manuscript", "blocktemplate"])
      expect(REGISTRY[name]!.status, name).toBe("unverified");
    for (const name of [
      "layer",
      "markergroup",
      "variablecollection",
      "manuscript",
      "blocktemplate",
    ])
      expect(REGISTRY[name]!.verifiedVerbs, name).toEqual(["list"]);
    expect(REGISTRY.notebook!.verifiedVerbs).toEqual(["get", "create", "update", "delete"]);
    expect(REGISTRY.article!.verifiedVerbs).toEqual(["get", "list", "create", "update", "delete"]);
  });

  it("marks verified exactly the fields observed live, nothing else", () => {
    const verified = Object.values(REGISTRY).flatMap((t) =>
      Object.entries(t.fields)
        .filter(([, f]) => f.status === "verified")
        .map(([n]) => `${t.name}.${n}`),
    );
    const observed = Object.entries(LIVE_OBSERVED).flatMap(([t, o]) =>
      o.fields.map((f) => `${t}.${f}`),
    );
    expect(verified.sort()).toEqual(observed.sort());
  });

  it("keeps unverified exactly the fields no live run has observed", () => {
    const unverified = (name: string) =>
      Object.entries(REGISTRY[name]!.fields)
        .filter(([, f]) => f.status !== "verified")
        .map(([k]) => k)
        .sort();
    // Seen in real read responses but deliberately unverified and read-only (E1 coverage run).
    const seenOnly = (name: string) =>
      Object.entries(REGISTRY[name]!.fields)
        .filter(([, f]) => f.writeRefusal === NOT_YET_WRITABLE)
        .map(([k]) => k)
        .sort();
    expect(unverified("subscribergroup")).toEqual([]);
    expect(unverified("category")).toEqual(seenOnly("category"));
    expect(unverified("timeline")).toEqual([]);
    expect(unverified("history")).toEqual([
      "alternativeDisplayRange",
      "characters",
      "organizations",
    ]);
    expect(unverified("article")).toEqual(["histories", "secrets", ...seenOnly("article")].sort());
  });

  it("adds the fields seen in E1 responses as unverified and read-only, refused on write", () => {
    const expected: Record<string, string[]> = {
      category: ["custom2", "custom5", "parsedDescription", "systemMeta", "views"],
      secret: ["cssClasses", "seeded"],
      marker: ["geoZ", "isDeleted", "type"],
      image: ["character"],
      article: ["allowComments", "displaySidebar", "metaTitle", "orgchart", "views"],
      notebook: ["activeNoteId", "coverSource", "editor", "metadata"],
      notesection: ["editor"],
      note: ["editor", "metadata"],
      chronicle: ["almanac", "author", "description"],
    };
    for (const [type, names] of Object.entries(expected))
      for (const k of names)
        expect(REGISTRY[type]!.fields[k], `${type}.${k}`).toMatchObject({
          status: "unverified",
          source: "probe",
          writable: false,
          writeRefusal: NOT_YET_WRITABLE,
        });
    expect(
      Object.keys(REGISTRY.article!.fields).filter((k) => {
        const f = REGISTRY.article!.fields[k]!;
        return f.writeRefusal === NOT_YET_WRITABLE;
      }),
    ).toHaveLength(40);
    // Template fields (and ancestry, descendants: never on a plain article) stay out of the generic fields.
    for (const k of ["ancestry", "descendants", "motto", "demonym"])
      expect(REGISTRY.article!.fields, k).not.toHaveProperty(k);
    for (const k of ["parsedCustom1", "parsedCustom5", "parsedDescription"])
      expect(REGISTRY.category!.fields[k]!.hidden, k).toBe(true);
    for (const t of ["blockfolder", "image", "rpgsystem"])
      expect(REGISTRY[t]!.fields.id, t).toMatchObject({ kind: "integer", kindConfirmed: true });
  });

  it("knows the history fields wa_upsert_timeline_event will need, as links where they link", () => {
    const f = REGISTRY.history!.fields;
    for (const k of ["hour", "minute", "endingHour", "endingMinute"]) expect(f[k], k).toBeDefined();
    for (const k of ["location", "species", "report", "militaryConflict"]) {
      expect(f[k], k).toMatchObject({ kind: "ref", refType: "article", kindConfirmed: false });
    }
  });

  it("records the links observed in the stage B write run", () => {
    for (const name of ["subscribergroup", "timeline", "history"]) {
      expect(REGISTRY[name]!.world, name).toMatchObject({ granularity: "1", status: "verified" });
    }
    expect(REGISTRY.history!.parents[0]).toMatchObject({
      field: "timelines",
      granularity: "2",
      status: "verified",
    });
    expect(REGISTRY.category!.parents[0]).toMatchObject({
      field: "parent",
      granularity: "2",
      status: "verified",
    });
  });

  it("has no draft or visibility fields where World Anvil has none", () => {
    for (const name of ["timeline", "history", "category", "chronicle", "canvas"])
      expect(REGISTRY[name]!.fields, name).not.toHaveProperty("isDraft");
    // Ignored on create in the E1 types runs.
    expect(REGISTRY.note!.fields).not.toHaveProperty("state");
    expect(REGISTRY.note!.fields).not.toHaveProperty("isDraft");
    // Secrets (owner's check), maps and markers (always empty, never confirmed by a write):
    // isDraft is read-only, never sent by default, refused on write.
    for (const name of ["secret", "map", "marker"])
      expect(REGISTRY[name]!.fields.isDraft, name).toMatchObject({
        writable: false,
        writeRefusal: expect.any(String),
      });
    expect(REGISTRY.map!.fields.isDraft!.writeRefusal).toMatch(/no live write has shown/);
    // Layers, marker groups and blocks: never observed, unchanged.
    for (const name of ["layer", "markergroup", "block"])
      expect(REGISTRY[name]!.fields.isDraft?.writable, name).not.toBe(false);
    // Returned on read but not stored when sent (E1 types runs): read-only, refused on write.
    for (const name of ["notebook", "notesection", "blockfolder"])
      for (const k of ["state", "isDraft"])
        expect(REGISTRY[name]!.fields[k], `${name}.${k}`).toMatchObject({
          writable: false,
          writeRefusal: expect.stringMatching(/does not store the value sent/),
        });
    expect(REGISTRY.subscribergroup!.fields).not.toHaveProperty("state");
    expect(REGISTRY.subscribergroup!.fields).not.toHaveProperty("isDraft");
  });

  it("marks every probed template field verified, with kinds confirmed only where a value was seen", () => {
    const templates = REGISTRY.article!.templates!;
    const probe = LIVE_OBSERVED.article!.templates!;
    // Fields outside the probe list are inverse relations seen on hand-made articles: read-only.
    const readOnly = (d: { writable?: false; writeRefusal?: string }) =>
      d.writable === false && d.writeRefusal !== undefined;
    const probedNames = Object.keys(templates).filter((n) => templates[n]!.probed);
    expect(probedNames.sort()).toEqual(Object.keys(probe).sort());
    expect(probedNames).toHaveLength(24);
    for (const name of probedNames) {
      const t = templates[name]!;
      for (const f of probe[name]!.fields) expect(t.fields, `${name}.${f}`).toHaveProperty(f);
      for (const [f, d] of Object.entries(t.fields)) {
        if (!probe[name]!.fields.includes(f)) {
          expect(readOnly(d), `${name}.${f}`).toBe(true);
          continue;
        }
        expect(d.status, `${name}.${f}`).toBe("verified");
        expect(d.kindConfirmed, `${name}.${f}`).toBe(f in probe[name]!.kinds ? true : false);
      }
    }
    expect(Object.keys(templates.person!.fields)).toHaveLength(133);
    expect(templates.person!.fields.organization).toMatchObject({
      kind: "ref",
      refType: "article",
      kindConfirmed: true,
    });
    expect(templates.person!.fields.portrait).toMatchObject({
      kind: "ref",
      refType: "image",
      kindConfirmed: true,
    });
    expect(templates.organization!.fields.type).toMatchObject({ refType: "internal" });
    // Location (E1 types run, then the 2026-12-14 probe): settlement's own fields
    // without children, plus the inverse lists each one was seen with.
    const own = (t: string) =>
      Object.entries(templates[t]!.fields)
        .filter(([, d]) => d.writable !== false)
        .map(([k]) => k);
    expect(own("location").sort()).toEqual(
      own("settlement")
        .filter((k) => k !== "children")
        .sort(),
    );
    expect(templates.location!.fields).not.toHaveProperty("history");
    // Inverse relations seen on hand-made articles: read-only, refused with the reason.
    for (const [t, f] of [
      ["organization", "familymembers"],
      ["settlement", "claimedCapitals"],
      ["settlement", "includedOrganizations"],
      ["location", "includedOrganizations"],
    ] as const)
      expect(templates[t]!.fields[f], `${t}.${f}`).toMatchObject({
        kind: "refs",
        writable: false,
        writeRefusal: expect.stringMatching(
          /computed by World Anvil from the links of other articles/,
        ),
      });
    expect(templates.location!.fields).not.toHaveProperty("claimedCapitals");
    // Kinds corrected by real values (2026-12-14 probe).
    for (const [t, f] of [
      ["person", "birthplace"],
      ["person", "residence"],
      ["organization", "currency"],
      ["organization", "territory"],
      ["rank", "equatesTo"],
    ] as const)
      expect(templates[t]!.fields[f], `${t}.${f}`).toMatchObject({ kind: "string", bbcode: true });
    expect(templates.organization!.fields.formation).toMatchObject({
      kind: "ref",
      refType: "article",
    });
    expect(templates.rank!.fields.type).toMatchObject({ kind: "string", kindConfirmed: true });
    expect(templates.item!.fields.type).toMatchObject({ refType: "internal", kindConfirmed: true });
    expect(templates.location!.fields.type).toMatchObject({ refType: "internal" });
  });

  it("records the world links observed live at their granularity", () => {
    expect(REGISTRY.article!.world).toMatchObject({ granularity: "1", status: "verified" });
    expect(REGISTRY.category!.world).toMatchObject({ granularity: "2", status: "verified" });
    expect(REGISTRY.secret!.world).toMatchObject({ granularity: "2", status: "verified" });
    expect(REGISTRY.secret!.parents[0]).toMatchObject({
      field: "article",
      granularity: "2",
      status: "verified",
    });
  });

  it("only observes fields that exist in the registry", () => {
    for (const [t, o] of Object.entries(LIVE_OBSERVED)) {
      for (const f of o.fields) expect(REGISTRY[t]!.fields[f], `${t}.${f}`).toBeDefined();
    }
  });

  it("wa_describe lists types and details one type and one template", async () => {
    const { call } = await connect();
    const all = await call("wa_describe");
    expect(all.text).toMatch(/not created or deleted/);
    expect(all.text).toContain('"type": "history"');
    const cat = await call("wa_describe", { type: "category" });
    expect(cat.text).toContain("parentCategory");
    const tpl = await call("wa_describe", { type: "article", template: "organization" });
    expect(tpl.text).toContain("internal type ID");
    const bad = await call("wa_describe", { type: "secret", template: "person" });
    expect(bad.isError).toBe(true);
  });
});
