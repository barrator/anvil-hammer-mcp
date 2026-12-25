/**
 * What the stage L live runs showed when the read-only fields were written
 * (2026-12-25, test world, each value read back, then put back). With
 * observed.ts, the only place that marks a field verified, and the only one that
 * makes a field first seen on read writable. Add to it only from a live report
 * (test:live:fields, test:live:links, test:live:world-settings).
 */
import { ignoredWhenSent } from "./build.js";
import { LINK_TARGETS } from "./link-targets.js";
import { COMPUTED_LISTS, LIVE_LINKS } from "./live-links.js";
import type { FieldDef } from "./types.js";

export interface LiveWrites {
  /** Written, read back equal. A definition gives what the value showed: a better kind, a risk. */
  stored: readonly (string | readonly [string, Partial<FieldDef>])[];
  /** Accepted by World Anvil, not stored. */
  ignored?: readonly string[];
  /** Answered with an error, for every form tried. */
  refused?: Readonly<Record<string, string>>;
  /** Could not be tested; allowed, the read-back tells. */
  untested?: readonly (readonly [string, Partial<FieldDef>])[];
}

const RUN = "stage L live run";
const text = { bbcode: true } as const;
const image = { kind: "ref", refType: "image" } as const;
const technical = {
  risk: "technical data of World Anvil's editor or pages; a wrong value may make the page display badly or hard to edit on the site.",
} as const;
const css = {
  risk: "changes the look of the page; a mistake can make it hard to read.",
} as const;
const worldCss = {
  risk: "changes the look of every page of the world; a mistake can make them hard to read.",
} as const;
const worldScript = {
  risk: "loads code on every page of the world, run in every visitor's browser.",
} as const;

export const LIVE_WRITES: Readonly<Record<string, LiveWrites>> = {
  world: {
    stored: [
      "activateVisibilityToggle",
      [
        "articlesPrivateOnCreation",
        { risk: "turned off, articles created on the site may be public from the start." },
      ],
      ["copyright", text],
      "discord",
      "displayArticleTooltips",
      "displayBlockHeaders",
      ["displayBootstrapVersion", technical],
      "displayCalendars",
      "displayCampaigns",
      "displayCommunityFeatures",
      ["displayCss", worldCss],
      "displayDefaultTheme",
      "displayDiscussionBoards",
      ["displayFak", worldScript],
      "displayFollowers",
      "displayHeroes",
      ["displayJs", worldScript],
      "displayMaps",
      "displayOtherArticles",
      ["displayPanelCss", worldCss],
      "displayRecentArticles",
      "displaySecureLinks",
      "displaySharingButtons",
      "displaySocials",
      ["displayStyles", technical],
      "displayTimelines",
      "displayToC",
      "displayWorldMeta",
      ["editor", technical],
      "facebook",
      "followersNominal",
      "followersPlural",
      "foundationDramaExpanded",
      "foundationGoal",
      "foundationMetaExpanded",
      "foundationMotivation",
      "foundationThemeAgency",
      "foundationThemeFeel",
      "foundationThemeGenre",
      "foundationThemeThemes",
      "foundationThemeTone",
      "foundationUsp",
      [
        "gatrackingcode",
        {
          risk: "sends the visits of the world's pages to the Google Analytics account of this code.",
        },
      ],
      ["globalFooter", text],
      ["globalcover", image],
      "goalWords",
      ["homepageContent1", text],
      ["homepageContent2", text],
      ["homepageContent3", text],
      ["homepageContent4", text],
      "inspirationBooks",
      "inspirationImages",
      "inspirationMoviesAndTv",
      "inspirationMusic",
      ["jsonMetadata", technical],
      "lockSlug",
      "markCompleteWorldMeta",
      "metaDescription",
      "metaTitle",
      ["openSecrets", { risk: "may show the world's secrets to its readers." }],
      "patreon",
      ["placementCalendars", { note: 'Side of the page, e.g. "left" or "right".' }],
      ["placementMaps", { note: 'Side of the page, e.g. "left" or "right".' }],
      ["placementTimelines", { note: 'Side of the page, e.g. "left" or "right".' }],
      ["placementToc", { note: 'Side of the page, e.g. "left" or "right".' }],
      ["rpgsystems", { kind: "refs", refType: "rpgsystem" }],
      "settingCosmology",
      "settingGeography",
      "settingNeedsAndRelations",
      "settingPeopleAndHistory",
      "settingPeopleSpeciesAndCultures",
      "settingRules",
      "settingSize",
      "timeCurrentDay",
      "timeCurrentDescription",
      "timeCurrentMonth",
      ["timeCurrentYear", { note: "A year, sent as text: words are refused." }],
      "timeNeg",
      "timeNegAbbr",
      "timePos",
      "timePosAbbr",
      "twitch",
      "twitter",
      [
        "webhookGlobal",
        {
          risk: "World Anvil sends the world's updates to this address: whoever holds it receives them.",
        },
      ],
      ["worldCreditsOverride", text],
      ["weight", { note: "A number, sent as text." }],
      "worldDateFormat",
      "worldScrapBook",
      ["worldmap", { kind: "ref", refType: "map" }],
    ],
    ignored: ["accessDeniedPage", "coverSource", "defaultCalendar"],
    refused: {
      activationDescription: "World Anvil answers 403 when it is sent",
      prepareJs: "World Anvil answers 403 when it is sent",
    },
  },
  article: {
    stored: [
      "allowComments",
      "allowContentCopy",
      ["articleMetadata", technical],
      [
        "articleNext",
        { kind: "string", refType: undefined, note: "The ID of an article, as text." },
      ],
      [
        "articlePrevious",
        { kind: "string", refType: undefined, note: "The ID of an article, as text." },
      ],
      "commentPlaceholder",
      "coverIsMap",
      "cssClasses",
      "displayChildrenUnder",
      ["displayCss", css],
      "displaySheet",
      "displaySidebar",
      "displayTitle",
      ["editor", technical],
      "isAdultContent",
      "isEmphasized",
      "isFeaturedArticle",
      "isLocked",
      "metaDescription",
      "metaTitle",
      "passcodecta",
      "seeded",
      "showInToc",
      "showSeeded",
      "snippet",
      ["userMetadata", technical],
      [
        "webhookUpdate",
        { risk: "may announce the article's next changes at the world's webhook address." },
      ],
    ],
    refused: {
      customArticleTemplate: "World Anvil answers that this field may not be changed",
      notificationDate: "World Anvil answers that this field may not be changed",
      timeline: "World Anvil answers that this link belongs to the timeline's side",
    },
    ignored: ["badge", "communityUpdate", "coverSource", "gallery", "orgchart", "prompt"],
    untested: [["block", {}]],
  },
  category: {
    stored: [
      "custom2",
      "custom3",
      "custom4",
      "custom5",
      "bookcover",
      "pagecover",
      "defaultarticlecover",
      "displayBookTitle",
      "cssClasses",
      ["editor", technical],
    ],
    refused: {
      systemMeta: "World Anvil stores something else than the value sent",
      articles: "World Anvil answers with an error; set the category on each article instead",
      children: "World Anvil answers with an error; set the parent on each category instead",
    },
  },
  secret: {
    stored: ["cssClasses", "seeded"],
  },
  subscribergroup: {
    stored: [],
    refused: {
      campaign: "World Anvil answers with an error",
      paidsubscribers: "World Anvil answers with an error",
      party: "World Anvil answers with an error",
    },
  },
  chronicle: {
    stored: ["description"],
    refused: { almanac: "World Anvil answers with an error" },
  },
  notebook: {
    stored: ["activeNoteId", ["editor", technical], ["metadata", technical]],
    ignored: ["coverSource"],
  },
  notesection: { stored: [["editor", technical]] },
  note: {
    stored: [
      ["editor", technical],
      ["metadata", technical],
    ],
  },
  marker: {
    stored: [
      "geoZ",
      ["isDeleted", { risk: "may take the marker off its map, as if it were deleted." }],
      "type",
    ],
    untested: [
      ["labelDesign", {}],
      ["lineStyle", {}],
    ],
  },
  image: { stored: [], untested: [["character", { refType: "article" }]] },
};

/** The same for the templates' own fields (dates as objects: every form was ignored). */
export const LIVE_TEMPLATE_WRITES: Readonly<Record<string, LiveWrites>> = {
  person: { stored: ["hideRelationshipsSection", "showFamilyTree"] },
  formation: { stored: ["flag"] },
  species: {
    stored: [
      "firstnamesFemale",
      "firstnamesMale",
      "isExtinct",
      "isIntelligent",
      "isSentient",
      "lastnames",
      "majorReligions",
    ],
    untested: [["datasheet", {}]],
  },
  vehicle: { stored: ["class"], untested: [["datasheet", {}]] },
};

const articles = (names: readonly string[] | undefined) =>
  names?.length ? `${names.join(" or ")} articles` : "articles";

/** Apply a template's live link results: which lists can be written, and what fills the others. */
export function applyLiveLinks(
  template: string,
  fields: Record<string, FieldDef>,
): Record<string, FieldDef> {
  const out = { ...fields };
  const field = (f: string): FieldDef => {
    const d = fields[f];
    if (!d) throw new Error(`Live link ${template}.${f} is not in the registry.`);
    return { ...d };
  };
  for (const [f, other] of Object.entries(LIVE_LINKS[template] ?? {})) {
    const d = field(f);
    delete d.writable;
    delete d.writeRefusal;
    delete d.computed;
    out[f] = {
      ...d,
      status: "verified",
      kindConfirmed: true,
      note:
        `Links to ${articles(LINK_TARGETS[template]?.[f])}. The list sent replaces the whole list; [] empties it.` +
        (other
          ? ` World Anvil also updates "${other}" on each linked article: set the link on one side only.`
          : ""),
    };
  }
  for (const [f, sources] of Object.entries(COMPUTED_LISTS[template] ?? {})) {
    const why = sources.length
      ? `World Anvil fills this list from the linked articles: set ${sources.join(" or ")} on each of them instead`
      : "World Anvil fills this list by itself and refuses a value sent (stage L live run)";
    out[f] = { ...field(f), writable: false, writeRefusal: `${why}.`, note: `Read only: ${why}.` };
  }
  return out;
}

/** Apply a type's (or a template's) live writes to its fields. A name the registry lacks is a mistake. */
export function applyLiveWrites(
  label: string,
  fields: Record<string, FieldDef>,
  w: LiveWrites | undefined,
): Record<string, FieldDef> {
  if (!w) return fields;
  const out = { ...fields };
  const base = (f: string): FieldDef => {
    const d = fields[f];
    if (!d) throw new Error(`Live write ${label}.${f} is not in the registry.`);
    const rest: FieldDef = { ...d };
    delete rest.writable;
    delete rest.writeRefusal;
    delete rest.note;
    delete rest.computed;
    return rest;
  };
  for (const e of w.stored) {
    const [f, extra] = typeof e === "string" ? [e, {}] : e;
    const merged = { ...base(f), ...extra };
    out[f] = { ...merged, status: "verified", kindConfirmed: true };
  }
  for (const [f, extra] of w.untested ?? [])
    out[f] = {
      ...base(f),
      ...extra,
      note: "No live write has shown it stored yet: check the result.",
    };
  for (const f of w.ignored ?? []) {
    const d = base(f);
    out[f] = { ...ignoredWhenSent(d.kind, RUN), source: d.source, status: d.status };
  }
  for (const [f, why] of Object.entries(w.refused ?? {}))
    out[f] = {
      ...base(f),
      writable: false,
      writeRefusal: `${why} (${RUN}).`,
      note: `Read only: ${why} (${RUN}).`,
    };
  return out;
}
