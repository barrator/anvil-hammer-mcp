import {
  COMMON,
  bb,
  ignoredWhenSent,
  lockingAuthor,
  notes,
  probe,
  ref,
  refs,
  ro,
  seen,
  settableAuthor,
  spec,
  without,
  worldRef,
} from "./build.js";
import {
  LIVE_TEMPLATE_WRITES,
  LIVE_WRITES,
  applyLiveLinks,
  applyLiveWrites,
} from "./live-writes.js";
import { LIVE_OBSERVED, type ObservedKind } from "./observed.js";
import { SPEC_TYPES } from "./spec-types.js";
import { GENERIC_LABELS } from "./labels.js";
import { TEMPLATES } from "./templates.js";
import type { FieldDef, FieldKind, TemplateDef, TypeDef } from "./types.js";

/** Like seen(), for fields the stage H coverage run saw. */
const seenH = (kind: FieldKind, extra: Partial<FieldDef> = {}): FieldDef =>
  seen(kind, {
    note: "Seen in a real response (stage H coverage run). Read-only until a live write confirms it.",
    ...extra,
  });

/**
 * World fields seen in real responses (stage H coverage run, two worlds) and in neither the spec
 * nor the registry: unverified and read-only. The kind comes from the values seen, a string when
 * every value was empty. Making one writable waits for a real need and a live write.
 */
const WORLD_SEEN: Record<string, FieldDef> = {
  accessCode: seenH("string", {
    hidden: true,
    note: "The world's access code (a kind of password): never shown (stage H probe).",
  }),
  accessDeniedPage: seenH("string"),
  activateVisibilityToggle: seenH("boolean"),
  activationDescription: seenH("string"),
  articlesPrivateOnCreation: seenH("boolean"),
  authors: seenH("list"),
  copyright: seenH("string"),
  countArticleLikes: seenH("string"),
  countComments: seenH("integer"),
  coverSource: seenH("string"),
  defaultCalendar: seenH("string"),
  descriptionParsed: seenH("string", { hidden: true }),
  discord: seenH("string"),
  displayArticleTooltips: seenH("boolean"),
  displayBlockHeaders: seenH("boolean"),
  displayBootstrapVersion: seenH("string"),
  displayCalendars: seenH("boolean"),
  displayCampaigns: seenH("boolean"),
  displayCommunityFeatures: seenH("boolean"),
  displayCss: seenH("string"),
  displayDefaultTheme: seenH("boolean"),
  displayDiscussionBoards: seenH("boolean"),
  displayFak: seenH("string"),
  displayFollowers: seenH("boolean"),
  displayHeroes: seenH("boolean"),
  displayJs: seenH("string"),
  displayMaps: seenH("boolean"),
  displayOtherArticles: seenH("boolean"),
  displayPanelCss: seenH("string"),
  displayRecentArticles: seenH("boolean"),
  displaySecureLinks: seenH("boolean"),
  displaySharingButtons: seenH("boolean"),
  displaySocials: seenH("boolean"),
  displayStyles: seenH("object"),
  displayTimelines: seenH("boolean"),
  displayToC: seenH("boolean"),
  displayWorldMeta: seenH("boolean"),
  editor: seenH("string"),
  facebook: seenH("string"),
  followersNominal: seenH("string"),
  followersPlural: seenH("string"),
  foundationDramaExpanded: seenH("string"),
  foundationGoal: seenH("string"),
  foundationMetaExpanded: seenH("string"),
  foundationMotivation: seenH("string"),
  foundationThemeAgency: seenH("string"),
  foundationThemeFeel: seenH("string"),
  foundationThemeGenre: seenH("string"),
  foundationThemeThemes: seenH("string"),
  foundationThemeTone: seenH("string"),
  foundationUsp: seenH("string"),
  gatrackingcode: seenH("string"),
  globalFooter: seenH("string"),
  globalcover: seenH("object"),
  goalWords: seenH("integer"),
  homepageContent1: seenH("string"),
  homepageContent2: seenH("string"),
  homepageContent3: seenH("string"),
  homepageContent4: seenH("string"),
  inspirationBooks: seenH("string"),
  inspirationImages: seenH("string"),
  inspirationMoviesAndTv: seenH("string"),
  inspirationMusic: seenH("string"),
  isCommunity: seenH("boolean"),
  isFeatured: seenH("boolean"),
  isStored: seenH("boolean"),
  isWhitelabel: seenH("boolean"),
  jsonMetadata: seenH("string"),
  lockSlug: seenH("boolean"),
  markCompleteWorldMeta: seenH("boolean"),
  metaDescription: seenH("string"),
  metaTitle: seenH("string"),
  openSecrets: seenH("boolean"),
  ownerMembershipPrototype: seenH("ref"),
  patreon: seenH("string"),
  placementCalendars: seenH("string"),
  placementMaps: seenH("string"),
  placementTimelines: seenH("string"),
  placementToc: seenH("string"),
  prepareJs: seenH("string"),
  rpgsystems: seenH("list"),
  settingCosmology: seenH("string"),
  settingGeography: seenH("string"),
  settingNeedsAndRelations: seenH("string"),
  settingPeopleAndHistory: seenH("string"),
  settingPeopleSpeciesAndCultures: seenH("string"),
  settingRules: seenH("string"),
  settingSize: seenH("string"),
  timeCurrentDay: seenH("integer"),
  timeCurrentDescription: seenH("string"),
  timeCurrentMonth: seenH("integer"),
  timeCurrentYear: seenH("string"),
  timeNeg: seenH("string"),
  timeNegAbbr: seenH("string"),
  timePos: seenH("string"),
  timePosAbbr: seenH("string"),
  twitch: seenH("string"),
  twitter: seenH("string"),
  views: seenH("integer"),
  webhookGlobal: seenH("string"),
  weight: seenH("string"),
  worldCreditsOverride: seenH("string"),
  worldDateFormat: seenH("string"),
  worldScrapBook: seenH("string"),
  worldmap: seenH("string"),
};

/** Subscriber group fields seen the same way. isDraft, isWip and state come back empty but are never stored: not added. */
const SUBSCRIBERGROUP_SEEN: Record<string, FieldDef> = {
  campaign: seenH("string"),
  paidsubscribers: seenH("list"),
  party: seenH("string"),
};

const CORE: Record<string, TypeDef> = {
  world: {
    name: "world",
    description: "A world: the top-level container for everything else.",
    path: "world",
    granularities: ["-1", "0", "1"],
    defaultGranularity: "0",
    backupGranularity: "1",
    list: { path: "user/worlds", parentType: "user" },
    // The API can create and delete worlds; this server never does.
    verbs: ["get", "list", "update"],
    apiVerbs: ["get", "list", "create", "update", "delete"],
    refusals: {
      create: "worlds cannot be created through this server; create them on World Anvil.",
      delete: "worlds cannot be deleted through this server; delete them on World Anvil.",
    },
    parents: [],
    fields: {
      ...COMMON,
      subtitle: spec("string"),
      description: bb(),
      excerpt: spec("string"),
      locale: spec("string"),
      owner: spec("ref", { refType: "user", writable: false }),
      countArticles: spec("integer", { writable: false }),
      countMaps: spec("integer", { writable: false }),
      countTimelines: spec("integer", { writable: false }),
      countFollowers: spec("integer", { writable: false }),
      worldSidebarContent: bb(),
      globalAnnouncement: bb(),
      globalHeader: bb(),
      globalSidebarFooter: bb(),
      globalArticleIntroduction: bb(),
      cover: spec("ref", { refType: "image" }),
      genres: spec("refs"),
      theme: spec("ref"),
      ...WORLD_SEEN,
    },
    quirks: [],
  },

  article: {
    name: "article",
    description:
      "An article. Persons, locations, organizations, ranks, settlements and other templates are all articles.",
    path: "article",
    granularities: ["-1", "0", "1", "2", "3"],
    defaultGranularity: "1",
    backupGranularity: "2",
    list: { path: "world/articles", parentType: "world" },
    verbs: ["get", "list", "create", "update", "delete"],
    world: worldRef("1"),
    parents: [],
    fields: {
      ...COMMON,
      title: spec("string", { requiredOnCreate: true }),
      templateType: spec("string", {
        requiredOnCreate: true,
        note: "Lowercase template name; the spec lists only 'article'.",
      }),
      world: spec("ref", { refType: "world", requiredOnCreate: true }),
      category: spec("ref", { refType: "category" }),
      author: settableAuthor(),
      displayAuthor: spec("boolean"),
      articleParent: spec("ref", { refType: "article" }),
      content: bb(),
      excerpt: spec("string"),
      subheading: spec("string"),
      pronunciation: spec("string"),
      sidebarcontent: bb(),
      sidepanelcontenttop: bb(),
      sidepanelcontent: bb(),
      sidebarcontentbottom: bb(),
      footnotes: bb(),
      fullfooter: bb(),
      authornotes: bb(),
      scrapbook: bb(),
      credits: bb(),
      // A generic article field: the template probe did not list it as template-specific, and the
      // stage C BBCode probe found BBCode in it (organization articles, second world).
      history: bb(),
      position: spec("integer"),
      wordcount: spec("integer", { writable: false }),
      publicationDate: spec("date"),
      cover: spec("ref", { refType: "image" }),
      secrets: spec("refs", { refType: "secret" }),
      histories: spec("refs", { refType: "history" }),
      editURL: spec("string", { writable: false }),
      // Seen in real responses (E1 coverage and types runs), on every template: read-only until a live write.
      allowComments: seen("boolean"),
      allowContentCopy: seen("boolean"),
      articleMetadata: seen("string"),
      articleNext: seen("ref", { refType: "article" }),
      articlePrevious: seen("ref", { refType: "article" }),
      badge: seen("string"),
      block: seen("ref", { refType: "block" }),
      commentPlaceholder: seen("string"),
      communityUpdate: seen("boolean"),
      coverIsMap: seen("boolean"),
      coverSource: seen("string"),
      cssClasses: seen("string"),
      customArticleTemplate: seen("string"),
      displayChildrenUnder: seen("boolean"),
      displayCss: seen("string"),
      displaySheet: seen("boolean"),
      displaySidebar: seen("boolean"),
      displayTitle: seen("boolean"),
      editor: seen("string"),
      gallery: seen("string"),
      isAdultContent: seen("boolean"),
      isEmphasized: seen("boolean"),
      isFeaturedArticle: seen("boolean"),
      isLocked: seen("boolean"),
      likes: seen("integer"),
      metaDescription: seen("string"),
      metaTitle: seen("string"),
      notificationDate: seen("date"),
      orgchart: seen("string", {
        note: "Seen on a plain article (E1 types run): a generic field. Read-only until a live write confirms it.",
      }),
      passcodecta: seen("string"),
      prompt: seen("string"),
      seeded: seen("string"),
      showInToc: seen("boolean"),
      showSeeded: seen("boolean"),
      snippet: seen("string"),
      timeline: seen("ref", { refType: "timeline" }),
      userMetadata: seen("object"),
      views: seen("integer"),
      webhookUpdate: seen("boolean"),
    },
    templates: {
      ...TEMPLATES,
    },
    quirks: [
      "templateType in lowercase works for every template even though the spec only lists 'article' (from notes).",
      "A new article is automatically marked WIP as well as draft (from notes).",
      "Template-specific fields: the spec documents Location only; person, organization, settlement and rank were probed in stage B, location in the E1 types run (the spec's Location fields were all seen), 13 more templates in the stage H probe and 6 in the stage I probe (World Anvil returns every field of a template, empty ones as null).",
    ],
  },

  category: {
    name: "category",
    description: "An article category in a world.",
    path: "category",
    granularities: ["-1", "0", "1", "2"],
    defaultGranularity: "1",
    backupGranularity: "2",
    list: { path: "world/categories", parentType: "world" },
    verbs: ["get", "list", "create", "update", "delete"],
    world: worldRef("2"),
    parents: [{ field: "parent", type: "category", granularity: "2", status: "unverified" }],
    fields: {
      ...without(COMMON, "isDraft"),
      title: spec("string", { requiredOnCreate: true }),
      world: spec("ref", { refType: "world", requiredOnCreate: true }),
      description: notes("string", "One of the two category text fields.", { bbcode: true }),
      custom1: notes("string", "The second category text field.", { bbcode: true }),
      excerpt: spec("string"),
      parent: notes("ref", "Parent category. The field is 'parent', not 'parentCategory'.", {
        refType: "category",
      }),
      position: spec("integer"),
      isBook: spec("boolean"),
      isCollapsed: spec("boolean"),
      articleRedirect: spec("ref", { refType: "article" }),
      editURL: spec("string", { writable: false }),
      // Seen in real responses (E1 coverage run): read-only until a live write.
      custom2: seen("string", { bbcode: true }),
      custom3: seen("string", { bbcode: true }),
      custom4: seen("string", { bbcode: true }),
      custom5: seen("string", { bbcode: true }),
      articles: seen("refs", { refType: "article" }),
      children: seen("refs", { refType: "category" }),
      bookcover: seen("ref", { refType: "image" }),
      pagecover: seen("ref", { refType: "image" }),
      defaultarticlecover: seen("ref", { refType: "image" }),
      displayBookTitle: seen("boolean"),
      cssClasses: seen("string"),
      editor: seen("string"),
      systemMeta: seen("object"),
      views: seen("integer"),
      // Rendered HTML duplicating the text fields: never shown.
      parsedDescription: seen("string", { hidden: true }),
      parsedCustom1: seen("string", { hidden: true }),
      parsedCustom2: seen("string", { hidden: true }),
      parsedCustom3: seen("string", { hidden: true }),
      parsedCustom4: seen("string", { hidden: true }),
      parsedCustom5: seen("string", { hidden: true }),
    },
    quirks: [
      "No isDraft: the key comes back empty but is never stored (stage B write run).",
      "Besides description and custom1, the E1 coverage run saw custom2 to custom5 and their rendered duplicates (parsedDescription, parsedCustom1-5, never shown); custom2-5 are read-only until a live write.",
      "Sending 'parentCategory' does nothing; use 'parent' (from notes).",
    ],
  },

  secret: {
    name: "secret",
    description:
      "A secret: hidden content, optionally attached to an article and restricted to subscriber groups.",
    path: "secret",
    granularities: ["-1", "0", "2"],
    defaultGranularity: "2",
    backupGranularity: "2",
    list: { path: "world/secrets", parentType: "world" },
    verbs: ["get", "list", "create", "update", "delete"],
    world: worldRef("2"),
    parents: [{ field: "article", type: "article", granularity: "2", status: "unverified" }],
    fields: {
      ...COMMON,
      isDraft: ignoredWhenSent("boolean", "seen when creating secrets"),
      title: spec("string", { requiredOnCreate: true }),
      world: spec("ref", { refType: "world", requiredOnCreate: true }),
      content: bb(),
      article: spec("ref", { refType: "article" }),
      author: lockingAuthor("secret"),
      editURL: spec("string", { writable: false }),
      // Seen in real responses (E1 coverage run): read-only until a live write.
      cssClasses: seen("string"),
      seeded: seen("string"),
    },
    quirks: [
      "isDraft comes back, but the value sent is not stored (seen when creating secrets): read-only, nothing is sent by default, and a write that gives it is refused.",
    ],
  },

  subscribergroup: {
    name: "subscribergroup",
    description:
      "A subscriber group: a set of readers or players with access to restricted content.",
    path: "subscribergroup",
    granularities: ["-1", "0", "1"],
    defaultGranularity: "1",
    backupGranularity: "1",
    list: { path: "world/subscribergroups", parentType: "world" },
    verbs: ["get", "list", "create", "update", "delete"],
    world: worldRef("1"),
    parents: [],
    fields: {
      ...without(COMMON, "isWip", "isDraft", "state"),
      title: spec("string", { requiredOnCreate: true }),
      world: spec("ref", { refType: "world", requiredOnCreate: true }),
      description: bb(),
      position: spec("integer"),
      isDefault: spec("boolean"),
      isHidden: spec("boolean"),
      isAssignable: spec("boolean"),
      ...SUBSCRIBERGROUP_SEEN,
    },
    quirks: [
      "No state, isDraft or isWip: the keys come back empty but are never stored (stage B write run).",
      "updateDate key present at every granularity but always empty: conflict detection compares content instead (stage B write run).",
    ],
  },

  timeline: {
    name: "timeline",
    description: "A timeline of historical entries.",
    path: "timeline",
    granularities: ["-1", "0", "1", "2"],
    defaultGranularity: "1",
    backupGranularity: "2",
    list: { path: "world/timelines", parentType: "world" },
    verbs: ["get", "list", "create", "update", "delete"],
    world: worldRef("1"),
    parents: [],
    fields: {
      ...without(COMMON, "isDraft"),
      title: spec("string", { requiredOnCreate: true }),
      world: spec("ref", { refType: "world", requiredOnCreate: true }),
      description: bb(),
      type: notes("string", 'Seen with the value "parallel" (owner\'s reads).'),
      histories: spec("refs", { refType: "history" }),
      article: spec("ref", { refType: "article" }),
      category: spec("ref", { refType: "category" }),
      eras: refs("era", {
        writable: false,
        note: "Granularity 2 only: references (id, title, state) without dates. No API route reads or writes eras.",
      }),
      // Names seen in the stage B write run (kinds not confirmed by a value yet).
      version: notes("string", 'Seen with the value "horae" (owner\'s reads).', {
        kindConfirmed: false,
      }),
      displayRenderType: notes("string", 'Seen with the value "scaled" (owner\'s reads).', {
        kindConfirmed: false,
      }),
      showInToc: spec("boolean"),
      allowComments: probe("boolean"),
      presentationParameters: spec("string"),
      utdOffset: spec("string"),
      calendar: ref("calendar"),
      almanac: probe("ref"),
      cover: probe("ref", { refType: "image" }),
      backgroundImage: probe("ref", { refType: "image" }),
      displayCenterYear: probe("string"),
      displayCss: probe("string"),
      author: settableAuthor(),
      views: ro("integer"),
      likes: ro("integer"),
    },
    quirks: [
      "No isDraft: the key comes back empty but is never stored (stage B write run).",
      "Eras are visible only in eras at granularity 2; there is no API route for eras (owner's reads).",
      "Adding an event does not change the timeline's updateDate (owner's reads).",
    ],
  },

  history: {
    name: "history",
    description: "A historical entry (dated event), shown on one or more timelines.",
    path: "history",
    granularities: ["-1", "0", "1", "2"],
    defaultGranularity: "1",
    backupGranularity: "2",
    list: { path: "world/histories", parentType: "world" },
    verbs: ["get", "list", "create", "update", "delete"],
    world: worldRef("1"),
    parents: [{ field: "timelines", type: "timeline", granularity: "2", status: "unverified" }],
    fields: {
      ...without(COMMON, "isDraft"),
      title: spec("string"),
      world: spec("ref", { refType: "world" }),
      content: bb(),
      fullcontent: bb(),
      year: spec("string", { note: "Text." }),
      month: spec("integer"),
      day: spec("integer"),
      endingYear: spec("string", {
        note: 'Text. A separate "End Year" field in the editor: an event may have an end month or day without it.',
      }),
      endingMonth: spec("integer"),
      endingDay: spec("integer"),
      significance: spec("integer"),
      timelines: spec("refs", { refType: "timeline" }),
      article: spec("ref", { refType: "article" }),
      characters: spec("refs", { refType: "article" }),
      organizations: spec("refs", { refType: "article" }),
      // Seen live in the stage B write run; added for wa_upsert_timeline_event (stage E):
      // finer dating and links to articles. Kinds come from the spec (or the name), not from a value.
      hour: spec("integer", { kindConfirmed: false }),
      minute: notes("integer", "The owner's reads show an integer; the spec types it as text.", {
        kindConfirmed: false,
      }),
      endingHour: spec("integer", { kindConfirmed: false }),
      endingMinute: spec("integer", { kindConfirmed: false }),
      location: spec("ref", { refType: "article", kindConfirmed: false }),
      species: spec("ref", { refType: "article", kindConfirmed: false }),
      report: spec("ref", { refType: "article", kindConfirmed: false }),
      militaryConflict: {
        kind: "ref",
        refType: "article",
        status: "unverified",
        source: "probe",
        kindConfirmed: false,
        note: "Not in the spec; kind inferred from the name.",
      },
      lane: notes(
        "string",
        'JSON text keyed by timeline ID, e.g. {"<timelineId>":5}: the editor\'s "Select Column" (the event\'s column in a "parallel" timeline).',
        { kindConfirmed: false },
      ),
      type: notes("string", 'Seen with the value "historical" (owner\'s reads).'),
      displayRange: spec("boolean"),
      alternativeDisplayRange: spec("string"),
      displayDateName: spec("string"),
      backgroundColor: spec("string"),
      category: ref("category"),
      cover: ref("image"),
      meta: spec("string"),
      parsedContent: probe("string", {
        writable: false,
        hidden: true,
        note: "Rendered HTML of the text: it duplicates content and fullcontent, so the tools never show it.",
      }),
      // Recurrence and fine-dating names seen in the stage B write run (kinds unknown).
      seconds: probe("string"),
      endingSeconds: probe("string"),
      dayOfRecurrence: probe("string"),
      monthsRecurrence: probe("string"),
      weekdaysRecurrence: probe("string"),
      recurrencePeriod: probe("string"),
      recurrenceUnit: probe("string"),
      recurringAlmanac: probe("string"),
      stellarBodyPhase: probe("string"),
      stellarBodyRecurrence: probe("string"),
      durationStartDay: probe("string"),
      durationStartWeekday: probe("string"),
      durationStartYear: probe("string"),
      author: settableAuthor(),
      likes: ro("refs", { refType: "user" }),
      editURL: ro("string"),
    },
    quirks: [
      "No isDraft: the key comes back empty but is never stored (stage B write run).",
      'lane is JSON text keyed by timeline ID (owner\'s reads), e.g. {"<timelineId>":5}.',
      "year is text; month, day, hour and minute are integers (owner's reads).",
    ],
  },
};

const BASE: Record<string, TypeDef> = { ...CORE, ...SPEC_TYPES };

/** Does a JSON kind seen live confirm the registry's inferred kind? */
function kindMatches(observed: ObservedKind, def: FieldDef): boolean {
  switch (observed) {
    case "string":
      return def.kind === "string";
    case "number":
      return def.kind === "integer";
    case "boolean":
      return def.kind === "boolean";
    case "ref":
      return def.kind === "ref" && def.refType !== "image";
    case "array":
      return def.kind === "refs" || def.kind === "list";
    case "object":
      // Image references (numeric id), World Anvil dates ({date, timezone_type, timezone}), JSON values.
      return (
        (def.kind === "ref" && def.refType === "image") ||
        def.kind === "date" ||
        def.kind === "object"
      );
  }
}

function applyTemplateObservations(
  type: string,
  templates: Record<string, TemplateDef>,
  observed: Readonly<
    Record<string, { fields: readonly string[]; kinds: Readonly<Record<string, ObservedKind>> }>
  >,
): Record<string, TemplateDef> {
  const out: Record<string, TemplateDef> = {};
  for (const [tname, tpl] of Object.entries(templates)) {
    const obs = observed[tname];
    if (!obs) {
      out[tname] = tpl;
      continue;
    }
    for (const f of obs.fields) {
      if (!(f in tpl.fields))
        throw new Error(`Observed field ${type}.${tname}.${f} is not in the registry.`);
    }
    const fields: Record<string, FieldDef> = {};
    for (const [f, d] of Object.entries(tpl.fields)) {
      if (!obs.fields.includes(f)) {
        fields[f] = d;
        continue;
      }
      const seen = obs.kinds[f];
      if (seen && !kindMatches(seen, d)) {
        throw new Error(
          `Observed kind ${seen} for ${type}.${tname}.${f} contradicts registry kind ${d.kind}.`,
        );
      }
      fields[f] = { ...d, status: "verified", ...(seen ? { kindConfirmed: true } : {}) };
    }
    out[tname] = { ...tpl, fields };
  }
  return out;
}

/**
 * Apply live observations: observed fields and links become `verified`.
 * A field listed as observed but missing from the registry is a mistake and fails loudly.
 */
function applyObservations(base: Record<string, TypeDef>): Record<string, TypeDef> {
  const out: Record<string, TypeDef> = {};
  for (const [name, def] of Object.entries(base)) {
    const obs = LIVE_OBSERVED[name];
    if (!obs) {
      out[name] = { ...def, status: "unverified" };
      continue;
    }
    const fields: Record<string, FieldDef> = {};
    for (const [f, d] of Object.entries(def.fields)) {
      if (!obs.fields.includes(f)) {
        fields[f] = d;
        continue;
      }
      const seen = obs.kinds?.[f];
      if (seen && !kindMatches(seen, d))
        throw new Error(
          `Observed kind ${seen} for ${name}.${f} contradicts registry kind ${d.kind}.`,
        );
      fields[f] = { ...d, status: "verified", ...(seen ? { kindConfirmed: true } : {}) };
    }
    for (const f of obs.fields) {
      if (!(f in def.fields))
        throw new Error(`Observed field ${name}.${f} is not in the registry.`);
    }
    for (const v of obs.verbs ?? [])
      if (!(def.apiVerbs ?? def.verbs).includes(v))
        throw new Error(`Observed verb ${v} for ${name} is not a registered verb.`);
    out[name] = {
      ...def,
      // A route that answered with nothing (an empty list) confirms the verb, not the type.
      status: obs.fields.length ? "verified" : "unverified",
      ...(obs.verbs ? { verifiedVerbs: [...obs.verbs] } : {}),
      fields,
      templates:
        def.templates && applyTemplateObservations(name, def.templates, obs.templates ?? {}),
      world: def.world && obs.worldLink ? { ...def.world, status: "verified" } : def.world,
      parents: def.parents.map((p) =>
        obs.parentLinks?.includes(p.field) ? { ...p, status: "verified" } : p,
      ),
    };
  }
  return out;
}

/** The editor's labels of the generic article fields (stage H probe; labels.ts). */
function withGenericLabels(reg: Record<string, TypeDef>): Record<string, TypeDef> {
  const article = reg.article;
  if (!article) return reg;
  const fields = Object.fromEntries(
    Object.entries(article.fields).map(([f, d]) => [
      f,
      GENERIC_LABELS[f] ? { ...d, label: GENERIC_LABELS[f] } : d,
    ]),
  );
  return { ...reg, article: { ...article, fields } };
}

/** Stage L: the fields a live write showed to be stored, ignored or refused (live-writes.ts). */
function withLiveWrites(reg: Record<string, TypeDef>): Record<string, TypeDef> {
  return Object.fromEntries(
    Object.entries(reg).map(([name, def]) => [
      name,
      {
        ...def,
        fields: applyLiveWrites(name, def.fields, LIVE_WRITES[name]),
        ...(def.templates
          ? {
              templates: Object.fromEntries(
                Object.entries(def.templates).map(([t, tpl]) => [
                  t,
                  {
                    ...tpl,
                    fields: applyLiveLinks(
                      t,
                      applyLiveWrites(`${name}.${t}`, tpl.fields, LIVE_TEMPLATE_WRITES[t]),
                    ),
                  },
                ]),
              ),
            }
          : {}),
      },
    ]),
  );
}

export const REGISTRY: Record<string, TypeDef> = withGenericLabels(
  withLiveWrites(applyObservations(BASE)),
);

export const TYPE_NAMES = Object.keys(REGISTRY) as [string, ...string[]];

export function getType(name: string): TypeDef {
  const t = REGISTRY[name];
  if (!t) throw new Error(`Unknown type "${name}". Known types: ${TYPE_NAMES.join(", ")}.`);
  return t;
}

export type { TypeDef, FieldDef } from "./types.js";

/** Scope of a type: "world" unless the registry says account or catalog. */
export function scopeOf(def: TypeDef): "world" | "account" | "catalog" {
  return def.scope ?? "world";
}

/**
 * What the read tools may show of an element: hidden fields removed (rendered
 * duplicates, tokens, personal data). A type with an output allowlist (the
 * user profile) shows only the listed fields: anything else, registered or
 * not, is removed, a nested object keeps only its id and title, and a
 * reference to a world that cannot be read is left out. Backups keep the whole element.
 */
export function visibleFields(
  def: TypeDef,
  element: Record<string, unknown>,
  opts: { canReadWorld?: (worldId: string) => boolean } = {},
) {
  const out: Record<string, unknown> = {};
  if (def.outputAllowlist) {
    for (const k of def.outputAllowlist) {
      const v = element[k];
      if (v === undefined || Array.isArray(v)) continue;
      if (v === null || typeof v !== "object") {
        out[k] = v;
        continue;
      }
      const o = v as Record<string, unknown>;
      const id = typeof o.id === "string" || typeof o.id === "number" ? String(o.id) : undefined;
      if (id === undefined || id === "-1") continue; // no reference, or the {"id": -1} placeholder
      if (def.fields[k]?.refType === "world" && opts.canReadWorld && !opts.canReadWorld(id))
        continue;
      out[k] = { id: o.id, ...(typeof o.title === "string" ? { title: o.title } : {}) };
    }
    return out;
  }
  for (const [k, v] of Object.entries(element)) {
    if (def.fields[k]?.hidden) continue;
    out[k] = v;
  }
  return out;
}
