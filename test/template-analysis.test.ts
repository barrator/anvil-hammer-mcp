import { describe, expect, it } from "vitest";
import {
  analyzeTemplates,
  discoveryLabel,
  kindOf,
  linkTarget,
  mapTemplates,
  valueKind,
} from "../live/template-analysis.js";

const generic = {
  id: "a",
  title: "Invented",
  templateType: "article",
  content: "x",
  success: true,
  world: { id: "w" },
};

describe("template probe analysis", () => {
  it("separates template-specific fields using plain articles as the generic basis", () => {
    const r = analyzeTemplates(
      [
        { ...generic, extraGeneric: 1 },
        {
          ...generic,
          templateType: "person",
          extraGeneric: 1,
          nickname: "Invented",
          birthplace: { id: "a-2" },
          honorifics: "",
        },
        { ...generic, templateType: "Person", extraGeneric: 2, nickname: null },
        { ...generic, templateType: "organization", extraGeneric: 1, motto: "Invented motto" },
      ],
      ["id", "title"],
    );
    expect(r.genericBasis).toBe("plain-article-template");
    expect(r.templates.person).toEqual({
      articles: 2,
      specific: {
        birthplace: { kinds: ["ref"], nonEmpty: 1 },
        honorifics: { kinds: ["string"], nonEmpty: 0 },
        nickname: { kinds: ["null", "string"], nonEmpty: 1 },
      },
    });
    expect(r.templates.organization!.specific).toEqual({
      motto: { kinds: ["string"], nonEmpty: 1 },
    });
    expect(r.templates.article).toBeUndefined();
    expect(r.generic).not.toContain("success");
  });

  it("falls back to fields common to every template when no plain article exists", () => {
    const r = analyzeTemplates(
      [
        { id: "1", templateType: "person", shared: "x", nickname: "y" },
        { id: "2", templateType: "rank", shared: "x", insignia: "z" },
      ],
      [],
    );
    expect(r.genericBasis).toBe("common-to-all-templates");
    expect(Object.keys(r.templates.person!.specific)).toEqual(["nickname"]);
    expect(Object.keys(r.templates.rank!.specific)).toEqual(["insignia"]);
  });

  it("finds nothing specific in one template alone, and its fields once a plain article is added", () => {
    // E1 types run: a single location article gave 0 fields (everything is "common to all").
    const loc = { id: "1", templateType: "location", title: "t", demonym: "d", climate: null };
    const alone = analyzeTemplates([loc], ["id", "title"]);
    expect(alone.templates.location!.specific).toEqual({});
    const withPlain = analyzeTemplates(
      [loc, { id: "2", templateType: "article", title: "t" }],
      ["id", "title"],
    );
    expect(withPlain.genericBasis).toBe("plain-article-template");
    expect(Object.keys(withPlain.templates.location!.specific)).toEqual(["climate", "demonym"]);
  });

  it("records kinds, never values", () => {
    const r = analyzeTemplates(
      [{ id: "1", templateType: "person", secretName: "Invented Real-Looking Name" }],
      [],
    );
    expect(JSON.stringify(r)).not.toContain("Invented Real-Looking Name");
    expect([
      kindOf("s"),
      kindOf(1),
      kindOf(true),
      kindOf(null),
      kindOf([]),
      kindOf({ id: "x" }),
      kindOf({}),
    ]).toEqual(["string", "number", "boolean", "null", "array", "ref", "object"]);
  });
});

describe("template map (stage H)", () => {
  const ref = (id: string, type: string) => ({ id, title: "Invented", type });
  const base = (template: string, title: string) => ({
    id: `article-${title}`,
    title,
    templateType: template,
    slug: `${title}-slug`,
    url: `https://www.worldanvil.com/w/invented-world/a/${title}`,
    sidepanelcontenttop: "[p][b]Sidebar Panel Top[/b][/p]\n",
    success: true,
  });

  it("names the kind of every value and the target of every link", () => {
    expect(
      [
        null,
        "",
        [],
        {},
        "Given_Name",
        "[p][b]Family Ties[/b][/p]\n",
        "Of @[Invented](Article:article-x)",
        3,
        false,
        { date: "2026-12-12 21:15:45.000000", timezone: "UTC" },
        ref("a-1", "Person"),
        [ref("a-1", "Organization")],
        ["plain", "values"],
        { some: "object" },
      ].map(valueKind),
    ).toEqual([
      "empty",
      "empty",
      "empty",
      "empty",
      "text",
      "bbcode",
      "bbcode",
      "number",
      "boolean",
      "date",
      "link",
      "links",
      "array",
      "object",
    ]);
    expect(linkTarget({ id: 9, entityClass: "Image" })).toBe("image");
    expect(linkTarget({ id: "t-1", title: "Invented, Group", type: "OrganizationType" })).toBe(
      "internal",
    );
    expect(linkTarget(ref("a-1", "MilitaryConflict"))).toBe("militaryconflict");
    expect(linkTarget({ id: -1 })).toBeUndefined();
  });

  it("takes a label only from the editor's words: no link, ID, long text or title", () => {
    expect(discoveryLabel("[p][b]Circumstances of Birth[/b][/p]\n[p][/p]")).toBe(
      "Circumstances of Birth",
    );
    expect(discoveryLabel("x".repeat(61))).toBeUndefined();
    expect(discoveryLabel("https://www.worldanvil.com/w/invented")).toBeUndefined();
    expect(discoveryLabel("0a1b2c3d-1111-2222-3333-444455556666")).toBeUndefined();
    expect(discoveryLabel("[p]_discovery_country[/p]")).toBeUndefined();
    expect(discoveryLabel(42)).toBeUndefined();
  });

  it("maps every template against the registry, with labels from discovery articles only", () => {
    const m = mapTemplates([
      { ...base("article", "_discovery_generic"), content: null },
      {
        ...base("person", "_discovery_character"),
        firstname: "Given_Name",
        family: "[p][b]Family Ties[/b][/p]\n",
        birthplace: "Place of Birth",
        families: [ref("a-2", "Organization")],
        inventedRelatives: [ref("a-2", "Organization")],
        familyorganization: "Words, not a link",
        organization: ref("a-2", "Organization"),
        portrait: { id: 9, entityClass: "Image" },
        nickname: null,
      },
      { ...base("person", "Invented Real Person"), firstname: "Real words", family: null },
      {
        ...base("rank", "_discovery_title"),
        type: "Academic, Honorific",
        currentHolders: [ref("a-3", "Person")],
        equatesTo: ref("a-3", "Person"),
      },
      // A template the registry does not have (not added in stage H: no field was filled).
      { ...base("vehicle", "_discovery_vehicle"), constructed: "Constructed", owner: null },
    ]);
    const person = m.templates.person!;
    expect(person.inRegistry).toBe(true);
    expect(person.articles).toBe(2);
    expect(person.fields.firstname).toEqual({
      kinds: ["text"],
      targets: [],
      returned: 2,
      filled: 2,
      label: "Given_Name",
    });
    expect(person.fields.organization).toMatchObject({
      kinds: ["link"],
      targets: ["organization"],
    });
    expect(person.fields.nickname).toMatchObject({ kinds: [], filled: 0, returned: 1 });
    expect(person.notInRegistry).toEqual(["inventedRelatives"]);
    // family (BBCode), birthplace (text) and families (links) match the registry since stage H.
    expect(person.kindDiffers).toEqual([
      { field: "familyorganization", registry: "link", seen: "text" },
    ]);
    expect(person.kindDiffers.map((d) => d.field)).not.toContain("portrait");
    expect(m.templates.rank!.kindDiffers).toEqual([
      { field: "equatesTo", registry: "bbcode", seen: "link" },
    ]);
    expect(m.templates.rank!.notInRegistry).toEqual([]);
    expect(m.templates.vehicle).toMatchObject({
      inRegistry: false,
      articles: 1,
      notInRegistry: [],
      notReturned: [],
      fields: { constructed: { kinds: ["text"], label: "Constructed" }, owner: { filled: 0 } },
    });
    // Generic fields: a BBCode field gives its label; titles, slugs and URLs never do.
    expect(m.generic.fields.sidepanelcontenttop!.label).toBe("Sidebar Panel Top");
    for (const k of ["title", "slug", "url"]) expect(m.generic.fields[k]!.label).toBeUndefined();
    expect(m.discoveryArticles).toBe(4);
    // A real article's words are never kept.
    expect(JSON.stringify(m)).not.toContain("Real words");
    expect(JSON.stringify(m)).not.toContain("Invented Real Person");
  });
});
