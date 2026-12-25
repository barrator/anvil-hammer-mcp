/**
 * Element types added in stage E from the official OpenAPI spec (Boromir).
 * Everything here is `unverified` until a live-test run observes it; routes
 * come from the spec, except where a quirk says the live API differs.
 *
 * Text fields are marked BBCode only where World Anvil's editor uses BBCode
 * for them; the coverage probe reports whether real values hold BBCode tags.
 */
import {
  COMMON,
  bb,
  ignoredWhenSent,
  lockingAuthor,
  neverConfirmedStored,
  notes,
  parent,
  ref,
  refs,
  ro,
  seen,
  settableAuthor,
  spec,
  untestedAuthor,
  without,
  worldRef,
} from "./build.js";
import type { FieldDef, TypeDef } from "./types.js";

const G3 = ["-1", "0", "2"];
const G4 = ["-1", "0", "1", "2"];
const ALL = ["get", "list", "create", "update", "delete"] as const;

const world = () => ref("world");
const image = (extra: Partial<FieldDef> = {}) =>
  ref("image", { note: "Reference to an image already uploaded on World Anvil.", ...extra });
/** Seen in the E1 types run (2026-11-28): sent on create, never stored. */
/** Notebooks, note sections, block folders: state and isDraft are read back, but values sent are ignored. */
const readOnlyVisibility = (): Record<string, FieldDef> => ({
  state: ignoredWhenSent("string", "E1 live tests"),
  isDraft: ignoredWhenSent("boolean", "E1 live tests"),
});
const VISIBILITY_READ_ONLY =
  "state and isDraft come back on read (null on a new element), but the values sent are not stored (E1 types runs): read-only here, and a write that gives them is refused.";
const MANUSCRIPT_READ_ONLY =
  "Manuscripts are read-only here: in the E1 types run World Anvil ignored a new manuscript's world and its parts' links to their parents, so they cannot be tied to a world reliably.";
const manuscriptRefusals = {
  create: MANUSCRIPT_READ_ONLY,
  update: MANUSCRIPT_READ_ONLY,
  delete: MANUSCRIPT_READ_ONLY,
};

const assumedBb = () =>
  bb({ note: "BBCode assumed from the editor; the spec only says text.", kindConfirmed: false });

/** A world-scoped type: listed under a parent, resolved to its world by `world` or a parent chain. */
function worldType(
  t: Omit<TypeDef, "verbs" | "granularities" | "defaultGranularity" | "backupGranularity"> &
    Partial<Pick<TypeDef, "verbs" | "granularities" | "defaultGranularity" | "backupGranularity">>,
): TypeDef {
  const granularities = t.granularities ?? G3;
  return {
    verbs: [...ALL],
    defaultGranularity: "0",
    backupGranularity: granularities.at(-1) ?? "0",
    ...t,
    granularities,
  };
}

export const SPEC_TYPES: Record<string, TypeDef> = {
  // ---------- maps ----------
  map: worldType({
    name: "map",
    description: "An interactive map, built on an image already uploaded on World Anvil.",
    path: "map",
    list: { path: "world/maps", parentType: "world" },
    world: worldRef("2"),
    parents: [],
    fields: {
      ...COMMON,
      isDraft: neverConfirmedStored("boolean", "map"),
      title: spec("string", { requiredOnCreate: true }),
      world: ref("world", { requiredOnCreate: true }),
      image: image({ requiredOnCreate: true }),
      description: assumedBb(),
      legend: spec("string"),
      author: settableAuthor(),
      isDeleted: ro("boolean"),
      displayOnHomepage: spec("boolean"),
      views: ro("integer"),
      position: spec("integer"),
      zoomOriginal: spec("integer"),
      zoomMin: spec("integer"),
      zoomMax: spec("integer"),
      centerX: spec("integer"),
      centerY: spec("integer"),
      category: ref("category"),
      compass: image(),
      thumbnail: image(),
      organization: ref("article"),
      location: ref("article"),
      markers: refs("marker", { writable: false }),
    },
    quirks: [
      "isDraft comes back empty on every real map read so far (E1 coverage run) and no write confirmed it is stored: read-only, nothing is sent by default, and a write that gives it is refused.",
      "A map needs an image already uploaded on the site; the API cannot upload images (from notes).",
    ],
  }),

  layer: worldType({
    name: "layer",
    description: "A layer of a map.",
    path: "layer",
    list: { path: "map/layers", parentType: "map" },
    world: worldRef("2"),
    parents: [parent("map", "map", "2")],
    fields: {
      ...COMMON,
      title: spec("string", { requiredOnCreate: true }),
      map: ref("map", { requiredOnCreate: true }),
      description: assumedBb(),
      position: spec("integer"),
      image: image(),
      group: ref("markergroup"),
      world: world(),
      author: settableAuthor(),
    },
    quirks: [],
  }),

  markergroup: worldType({
    name: "markergroup",
    description: "A group of markers on a map.",
    path: "markergroup",
    list: { path: "map/markergroups", parentType: "map" },
    parents: [parent("map", "map", "2")],
    fields: {
      ...COMMON,
      title: spec("string", { requiredOnCreate: true }),
      map: ref("map", { requiredOnCreate: true }),
      activeOnLoad: spec("boolean"),
      position: spec("integer"),
      author: lockingAuthor("marker group"),
    },
    quirks: [],
  }),

  marker: worldType({
    name: "marker",
    description: "A marker (pin, label or shape) on a map, optionally linked to an article.",
    path: "marker",
    granularities: G4,
    list: { path: "map/markers", parentType: "map" },
    world: worldRef("2"),
    parents: [parent("map", "map", "2"), parent("group", "markergroup", "2")],
    fields: {
      ...COMMON,
      isDraft: neverConfirmedStored("boolean", "marker"),
      title: spec("string", { requiredOnCreate: true }),
      map: ref("map", { requiredOnCreate: true }),
      world: world(),
      description: assumedBb(),
      position: spec("integer"),
      htmlMarker: spec("string"),
      seeded: spec("string"),
      isDirectLink: spec("boolean"),
      isDraggable: spec("boolean"),
      labelTitle: spec("string"),
      labelType: spec("string"),
      className: spec("string"),
      geoX: spec("integer"),
      geoY: spec("integer"),
      polygonPoints: spec("string"),
      circleRadius: spec("integer"),
      linePoints: spec("string"),
      lineColor: spec("string"),
      lineWeight: spec("integer"),
      lineOpacity: spec("integer"),
      lineDash: spec("string"),
      colorOutline: spec("string"),
      colorFill: spec("string"),
      opacityOutline: spec("integer"),
      opacityFill: spec("integer"),
      markertype: ref("markertype"),
      // Seen in real responses (E1 coverage run): read-only until a live write.
      geoZ: seen("integer"),
      isDeleted: seen("boolean"),
      type: seen("string"),
      // Always empty so far (stage I coverage run): kind inferred from the name.
      labelDesign: seen("string"),
      lineStyle: seen("string"),
      group: ref("markergroup"),
      targetLocation: ref("article"),
      targetMap: ref("map"),
      targetOrganization: ref("article"),
      targetArticle: ref("article"),
      targetCategory: ref("category"),
      targetHistoricalEntry: ref("history"),
    },
    quirks: [
      "isDraft comes back empty on every real marker read so far (E1 coverage run) and no write confirmed it is stored: read-only, nothing is sent by default, and a write that gives it is refused.",
      "Markers are also listed per marker group (markergroup/markers).",
    ],
  }),

  markertype: {
    name: "markertype",
    description: "A marker type (pin style). A shared list, read-only through this server.",
    scope: "catalog",
    path: "markertype",
    granularities: G3,
    defaultGranularity: "0",
    backupGranularity: "2",
    list: { path: "markertypes", parentType: "none" },
    verbs: ["get", "list"],
    apiVerbs: [...ALL],
    world: worldRef("2"),
    parents: [],
    fields: {
      ...COMMON,
      title: spec("string"),
      iconSizeWidth: spec("integer"),
      iconSizeHeight: spec("integer"),
      shadowSizeWidth: spec("integer"),
      shadowSizeHeight: spec("integer"),
      iconAnchorX: spec("integer"),
      iconAnchorY: spec("integer"),
      popupAnchorX: spec("integer"),
      popupAnchorY: spec("integer"),
      className: spec("string"),
      identifier: spec("string"),
      isGuild: spec("boolean"),
      isPublic: spec("boolean"),
      theme: spec("string"),
      pin: image(),
      shadow: image(),
      world: world(),
      author: untestedAuthor(),
    },
    quirks: [
      "Listed without a parent (markertypes). A marker type that names a world follows that world's access level.",
    ],
  },

  // ---------- notebooks ----------
  notebook: worldType({
    name: "notebook",
    description: "A notebook of private notes, divided into sections.",
    path: "notebook",
    // No list: world/notebooks answers not found, even right after a create (E1 live runs).
    verbs: ["get", "create", "update", "delete"],
    refusals: {
      list: "Notebooks cannot be listed: World Anvil's notebook list (world/notebooks) answers not found, even right after a notebook is created (E1 live runs). Read a notebook by its ID.",
    },
    world: worldRef("2"),
    parents: [],
    fields: {
      ...COMMON,
      ...readOnlyVisibility(),
      title: spec("string", { requiredOnCreate: true }),
      world: world(),
      color: spec("string"),
      weight: spec("integer"),
      isSelected: spec("integer"),
      notesections: refs("notesection", { writable: false }),
      cover: image(),
      campaign: ref("campaign"),
      author: settableAuthor(),
      // Seen in real responses (E1 types run): read-only until a live write.
      activeNoteId: seen("string"),
      coverSource: seen("string"),
      editor: seen("string"),
      metadata: seen("object"),
    },
    quirks: [
      VISIBILITY_READ_ONLY,
      "No list route: world/notebooks (the spec's route) answers not found, even right after a notebook is created (E1 coverage and types runs). Read notebooks by ID; their sections and notes are listed under them.",
    ],
  }),

  notesection: worldType({
    name: "notesection",
    description: "A section of a notebook.",
    path: "notesection",
    list: { path: "notebook/notesections", parentType: "notebook" },
    parents: [parent("notebook", "notebook", "2")],
    fields: {
      ...COMMON,
      ...readOnlyVisibility(),
      title: spec("string", { requiredOnCreate: true }),
      notebook: ref("notebook", { requiredOnCreate: true }),
      color: spec("string"),
      weight: spec("integer"),
      isSelected: spec("integer"),
      notes: refs("note", { writable: false }),
      author: settableAuthor(),
      // Seen in real responses (E1 types run): read-only until a live write.
      editor: seen("string"),
    },
    quirks: [VISIBILITY_READ_ONLY],
  }),

  note: worldType({
    name: "note",
    description: "A note in a notebook section.",
    path: "note",
    list: { path: "notesection/notes", parentType: "notesection" },
    world: worldRef("2"),
    parents: [parent("notesection", "notesection", "2")],
    fields: {
      ...without(COMMON, "state", "isDraft"),
      title: spec("string", { requiredOnCreate: true }),
      notesection: ref("notesection", { requiredOnCreate: true }),
      type: notes("string", 'Required by World Anvil although undocumented; "default".'),
      content: bb({
        requiredOnCreate: true,
        kindConfirmed: false,
        note: "Required: World Anvil answers 422 without it (E1 types run). BBCode assumed from the editor.",
      }),
      importance: spec("string"),
      color: spec("string"),
      weight: spec("integer"),
      isSelected: spec("integer"),
      image: spec("string"),
      campaign: ref("campaign"),
      session: ref("session"),
      article: ref("article"),
      world: world(),
      author: settableAuthor(),
      // Seen in real responses (E1 types run): read-only until a live write.
      editor: seen("string"),
      metadata: seen("object"),
    },
    createDefaults: { type: "default" },
    quirks: [
      'Notes require an undocumented type: "default" (from notes); set by default.',
      "No state or isDraft: both were ignored on create (E1 types run, second pass); not set.",
    ],
  }),

  // ---------- statblocks ----------
  blockfolder: worldType({
    name: "blockfolder",
    description: "A folder of statblocks.",
    path: "blockfolder",
    list: { path: "world/blockfolders", parentType: "world" },
    world: worldRef("2"),
    parents: [],
    fields: {
      ...COMMON,
      ...readOnlyVisibility(),
      id: ro("integer", { note: "Block folder IDs are numbers (E1 types run)." }),
      title: spec("string", { requiredOnCreate: true }),
      world: ref("world", { requiredOnCreate: true }),
      identifier: spec("string"),
      blocks: refs("block", { writable: false }),
      author: settableAuthor(),
    },
    quirks: [VISIBILITY_READ_ONLY, "Block folder IDs are numbers, not UUIDs (E1 types run)."],
  }),

  block: worldType({
    name: "block",
    description: "A statblock, filled from a block template.",
    path: "block",
    list: { path: "blockfolder/blocks", parentType: "blockfolder" },
    parents: [parent("folder", "blockfolder", "2")],
    fields: {
      ...COMMON,
      title: spec("string", { requiredOnCreate: true }),
      template: ref("blocktemplate", { requiredOnCreate: true }),
      RPGSRD: ref("rpgsystem", { requiredOnCreate: true, note: "The block's RPG system." }),
      folder: ref("blockfolder"),
      identifier: spec("string"),
      dataParser: spec("string"),
      textualdata: spec("string"),
      tabulardata: spec("string"),
      jsondata: spec("string"),
      isShared: spec("boolean"),
      isSRD: spec("boolean"),
      author: untestedAuthor(),
    },
    quirks: [],
  }),

  // ---------- other world elements ----------
  canvas: worldType({
    name: "canvas",
    description: "A canvas (whiteboard of shapes, text and blocks).",
    path: "canvas",
    list: { path: "world/canvases", parentType: "world" },
    world: worldRef("2"),
    parents: [],
    fields: {
      ...without(COMMON, "isDraft"),
      title: spec("string", { requiredOnCreate: true }),
      world: world(),
      data: spec("object", {
        requiredOnCreate: true,
        kindConfirmed: false,
        note: "The canvas content (shapes, pages, settings) as a JSON object. Required on create (422 without it). Returned at granularities 0 and 2, not at -1. An empty {} comes back empty.",
      }),
      author: settableAuthor(),
    },
    quirks: [
      "No isDraft: ignored on create (E1 types run, second pass); not set.",
      "data is required on create (422 without it). A non-empty object is stored as sent and returned as an object at granularities 0 and 2, not at -1 (E1 types run, fourth commit); an empty {} came back empty (PHP turns {} into []), so JSON values are compared after normalization.",
    ],
  }),

  chronicle: worldType({
    name: "chronicle",
    description: "A chronicle. The API returns its metadata only, not its content.",
    path: "chronicle",
    granularities: G4,
    list: { path: "world/chronicles", parentType: "world" },
    world: worldRef("2"),
    parents: [],
    fields: {
      ...without(COMMON, "isDraft"),
      title: spec("string", { requiredOnCreate: true }),
      world: ref("world", { requiredOnCreate: true }),
      author: settableAuthor(),
      // Seen in real responses (E1 types run): read-only until a live write.
      description: seen("string", { bbcode: true }),
      almanac: seen("ref"),
    },
    quirks: [
      "No isDraft: ignored on create (E1 types run).",
      "The spec says the chronicle routes return metadata, not the chronicle's content.",
    ],
  }),

  image: worldType({
    name: "image",
    description:
      "An image uploaded on World Anvil. It can be read, updated and deleted, never created (no upload).",
    path: "image",
    verbs: ["get", "list", "update", "delete"],
    list: { path: "world/images", parentType: "world" },
    world: worldRef("2"),
    parents: [parent("article", "article", "2")],
    fields: {
      ...COMMON,
      id: ro("integer", { note: "Image IDs are numbers." }),
      title: spec("string"),
      world: world(),
      description: spec("string"),
      alt: spec("string"),
      filename: ro("string"),
      path: ro("string"),
      size: ro("integer"),
      width: ro("integer"),
      height: ro("integer"),
      extension: ro("string"),
      creditArtistName: spec("string"),
      creditArtistWebsite: spec("string"),
      creditArtTitle: spec("string"),
      creditArtUrl: spec("string"),
      views: ro("integer"),
      // Seen in a real response (E1 coverage run): read-only until a live write.
      character: seen("ref"),
      likes: ro("integer"),
      isFeatured: spec("boolean"),
      linkUrl: spec("string"),
      pageUrl: ro("string"),
      article: ref("article"),
      owner: ref("user", { writable: false }),
      charater: ref(undefined, { note: "Spelled this way in the spec." }),
      gallieries: refs("gallery", { note: "Spelled this way in the spec." }),
    },
    quirks: [
      "Image upload is not implemented by the API: images are created on the site only (from notes).",
      "Image IDs are numbers (e.g. [img:123] in text).",
    ],
  }),

  // ---------- variables ----------
  variablecollection: worldType({
    name: "variablecollection",
    description: "A collection of variables (values reused in articles).",
    path: "variablecollection",
    list: { path: "world/variablecollections", parentType: "world" },
    altPaths: ["variable_collection"],
    world: worldRef("2"),
    parents: [],
    fields: {
      ...COMMON,
      title: spec("string", { requiredOnCreate: true }),
      world: ref("world", { requiredOnCreate: true }),
      description: assumedBb(),
      prefix: spec("string"),
    },
    verbs: ["get", "list", "update", "delete"],
    refusals: {
      create:
        "Creating a variable collection is disabled: in the E1 types run, a collection created through the API could not be read back (403). Create it on the site.",
    },
    quirks: [
      "The spec says /variable_collection; the live API creates with /variablecollection (from notes, confirmed by the E1 types run).",
      "E1 types run: PUT /variablecollection created a collection, then GET /variablecollection on it answered 403 access_denied. Which read route works is being checked.",
    ],
  }),

  variable: worldType({
    name: "variable",
    description: "A variable: a key and a value in a variable collection.",
    path: "variable",
    granularities: ["0"],
    list: {
      path: "variablecollection/variables",
      parentType: "variablecollection",
      altPaths: ["variable_collection/variables"],
    },
    parents: [parent("collection", "variablecollection", "0")],
    fields: {
      id: ro("string"),
      title: spec("string"),
      k: spec("string", { note: "The key." }),
      v: spec("string", { note: "The value." }),
      type: spec("string"),
      collection: ref("variablecollection", { note: "The spec types it as text." }),
      world: ref("world", { note: "The spec types it as text." }),
      updateDate: ro("date"),
    },
    quirks: [
      "The spec gives no granularity for variables.",
      "List route assumed as variablecollection/variables (the spec says variable_collection/variables, see the collection quirk).",
    ],
  }),

  // ---------- manuscripts (the spec documents few fields) ----------
  manuscript: worldType({
    name: "manuscript",
    description: "A manuscript (long-form writing), made of versions, parts and beats.",
    path: "manuscript",
    granularities: ["0"],
    list: { path: "world/manuscripts", parentType: "world" },
    world: worldRef("0"),
    parents: [],
    fields: {
      id: ro("string"),
      title: spec("string", { requiredOnCreate: true }),
      world: ref("world", { requiredOnCreate: true }),
      updateDate: ro("date"),
    },
    verbs: ["get", "list"],
    apiVerbs: ["get", "list", "create", "update", "delete"],
    refusals: manuscriptRefusals,
    quirks: [
      "The spec documents very few manuscript fields and no granularity.",
      "E1 types run: the world sent on create was ignored on read-back. Read-only here; a manuscript is readable only if its world can be resolved.",
    ],
  }),

  manuscript_version: manuscriptChild("manuscript_version", "A version of a manuscript.", {
    list: { path: "manuscript/manuscript_versions", parentType: "manuscript" },
    parents: [parent("manuscript", "manuscript", "0")],
    fields: { manuscript: ref("manuscript"), activePart: ref("manuscript_part") },
  }),
  manuscript_part: manuscriptChild("manuscript_part", "A part (chapter, scene) of a version.", {
    list: { path: "manuscript_version/manuscript_parts", parentType: "manuscript_version" },
    parents: [parent("version", "manuscript_version", "0")],
    fields: {
      version: ref("manuscript_version"),
      type: spec("string", {
        requiredOnCreate: true,
        note: "Required: World Anvil answers 422 without it (E1 types run).",
      }),
      synopsis: spec("string"),
      image: image(),
    },
  }),
  manuscript_beat: manuscriptChild("manuscript_beat", "A beat: a block of text in a part.", {
    list: { path: "manuscript_part/manuscript_beats", parentType: "manuscript_part" },
    parents: [parent("part", "manuscript_part", "0")],
    fields: { part: ref("manuscript_part"), content: spec("string"), position: spec("string") },
  }),
  manuscript_bookmark: manuscriptChild("manuscript_bookmark", "A bookmark in a manuscript.", {
    list: { path: "manuscript/manuscript_bookmarks", parentType: "manuscript" },
    parents: [parent("manuscript", "manuscript", "0")],
    fields: { manuscript: ref("manuscript"), part: ref("manuscript_part") },
  }),
  manuscript_tag: manuscriptChild("manuscript_tag", "A tag of a manuscript.", {
    list: { path: "manuscript/manuscript_tags", parentType: "manuscript" },
    parents: [parent("manuscript", "manuscript", "0")],
    fields: { manuscript: ref("manuscript") },
  }),
  manuscript_label: manuscriptChild("manuscript_label", "A label of a manuscript.", {
    list: { path: "manuscript/manuscript_labels", parentType: "manuscript" },
    parents: [parent("manuscript", "manuscript", "0")],
    fields: {
      manuscript: ref("manuscript"),
      color: spec("string"),
      fontcolor: spec("string"),
    },
  }),
  manuscript_stat: manuscriptChild("manuscript_stat", "Writing statistics of a version.", {
    list: { path: "manuscript_version/manuscript_stats", parentType: "manuscript_version" },
    parents: [parent("version", "manuscript_version", "0")],
    fields: { version: ref("manuscript_version"), notes: spec("string") },
  }),
  manuscript_plot: manuscriptChild("manuscript_plot", "A plot line of a version.", {
    list: { path: "manuscript_version/manuscript_plots", parentType: "manuscript_version" },
    parents: [parent("version", "manuscript_version", "0")],
    fields: { version: ref("manuscript_version"), description: spec("string") },
  }),

  // ---------- eras: no route ----------
  era: {
    name: "era",
    description:
      "An era of a timeline. There is no API route for eras: read them in a timeline at granularity 2 (field eras).",
    path: "era",
    granularities: ["0"],
    defaultGranularity: "0",
    backupGranularity: "0",
    verbs: [],
    parents: [],
    // The E1 coverage run saw these keys on the references in timeline.eras (no dates).
    fields: Object.fromEntries(
      Object.entries(COMMON).map(([k, f]) => [k, { ...f, writable: false as const }]),
    ),
    quirks: [
      "No API route: GET era and POST timeline/eras answer the HTML 404 page (owner's reads, 2026-11-28).",
      "Eras appear only in timeline.eras at granularity 2, as references (id, title, state, isDraft, isWip, slug, tags, updateDate, subscribergroups…), without dates (E1 coverage run).",
    ],
  },

  // ---------- the token owner's account (read-only here) ----------
  user: {
    name: "user",
    description:
      "Your own World Anvil profile. Read-only through this server; tokens and personal details are never shown.",
    scope: "account",
    path: "user",
    granularities: G3,
    defaultGranularity: "0",
    backupGranularity: "2",
    verbs: ["get"],
    apiVerbs: ["get", "update"],
    parents: [],
    // Only these fields are ever shown; everything else the profile carries (tokens,
    // personal details, social links, login data…) is removed, registered or not.
    outputAllowlist: [
      "id",
      "username",
      "title",
      "url",
      "locale",
      "timezone",
      "membershipType",
      "worldsLimit",
      "activeWorld",
    ],
    fields: {
      id: ro("string"),
      title: ro("string"),
      username: ro("string"),
      url: ro("string"),
      locale: ro("string"),
      timezone: ro("string"),
      membershipType: ro("string"),
      activeWorld: ref("world", { writable: false }),
      worldsLimit: ro("integer"),
      // In the spec, never shown (not in the allowlist).
      membership: ro("boolean", { hidden: true }),
      bio: ro("string", { hidden: true }),
      registerDate: ro("date", { hidden: true }),
      updateDate: ro("date", { hidden: true }),
      avatar: image({ writable: false, hidden: true }),
      token: ro("string", { hidden: true }),
      email: ro("string", { hidden: true }),
      dob: ro("string", { hidden: true }),
      location: ro("string", { hidden: true }),
      firstname: ro("string", { hidden: true }),
      lastname: ro("string", { hidden: true }),
      discordToken: ro("string", { hidden: true }),
      discordRefreshToken: ro("string", { hidden: true }),
      discordTokenExpiry: ro("string", { hidden: true }),
      discordUserId: ro("string", { hidden: true }),
    },
    quirks: [
      "Only your own profile can be read (the token's user).",
      "The profile carries tokens and personal data (spec, and many more fields seen live): only a fixed list of fields is shown, everything else is removed.",
    ],
  },

  blocktemplate: {
    name: "blocktemplate",
    description: "One of your block templates (statblock layouts). Read-only through this server.",
    scope: "account",
    path: "blocktemplate",
    granularities: G4,
    defaultGranularity: "0",
    backupGranularity: "2",
    list: { path: "user/blocktemplates", parentType: "user" },
    verbs: ["get", "list"],
    apiVerbs: [...ALL],
    parents: [],
    fields: {
      ...COMMON,
      listtitle: spec("string"),
      identifier: spec("string"),
      description: spec("string"),
      articleTemplate: spec("string"),
      formSchemaParser: spec("string"),
      formSchema: spec("string"),
      formDisplayStructure: spec("string"),
      displayStructure: spec("string"),
      displayBadge: spec("string"),
      displayStyling: spec("string"),
      displayScripting: spec("string"),
      displayTrackable: spec("string"),
      displayStylingRaw: spec("string"),
      hasRawJson: spec("boolean"),
    },
    quirks: ["Block templates belong to your account, not to a world: listed under your user."],
  },

  blocktemplatepart: {
    name: "blocktemplatepart",
    description:
      "A part (form field) of one of your block templates. Read-only through this server.",
    scope: "account",
    path: "blocktemplatepart",
    granularities: G3,
    defaultGranularity: "0",
    backupGranularity: "2",
    list: { path: "blocktemplate/blocktemplateparts", parentType: "blocktemplate" },
    verbs: ["get", "list"],
    apiVerbs: [...ALL],
    parents: [],
    fields: {
      ...COMMON,
      template: ref("blocktemplate"),
      type: spec("string"),
      description: spec("string"),
      placeholder: spec("string"),
      required: spec("integer"),
      cssClass: spec("string"),
      position: spec("integer"),
      section: spec("string"),
      rows: spec("integer"),
      renderer: spec("string"),
      min: spec("integer"),
      max: spec("integer"),
      options: spec("string"),
      trackable: spec("string"),
    },
    quirks: [],
  },

  rpgsystem: {
    name: "rpgsystem",
    description: "An RPG system (shared list). Read-only.",
    scope: "catalog",
    path: "rpgsystem",
    granularities: ["-1", "0"],
    defaultGranularity: "0",
    backupGranularity: "0",
    list: { path: "rpgsystems", parentType: "none" },
    verbs: ["get", "list"],
    apiVerbs: ["get", "list"],
    parents: [],
    fields: {
      ...COMMON,
      id: ro("integer", { note: "RPG system IDs are numbers (E1 coverage run)." }),
      reference: spec("string"),
      description: spec("string"),
      publisher: spec("string"),
      copyright: spec("string"),
      logo: spec("string"),
      styles: spec("string"),
      heroesEnabled: spec("boolean"),
      weight: spec("string"),
    },
    quirks: [
      "Listed without a parent (rpgsystems); the API only reads them.",
      "RPG system IDs are numbers, not UUIDs (E1 coverage run).",
    ],
  },
};

/** Manuscript sub-elements: same shape, little documented. */
function manuscriptChild(
  name: string,
  description: string,
  t: Pick<TypeDef, "list" | "parents"> & { fields: Record<string, FieldDef> },
): TypeDef {
  return worldType({
    name,
    description,
    path: name,
    granularities: ["0"],
    list: t.list,
    parents: t.parents,
    fields: {
      id: ro("string"),
      title: spec("string"),
      updateDate: ro("date"),
      ...t.fields,
    },
    verbs: ["get", "list"],
    apiVerbs: ["get", "list", "create", "update", "delete"],
    refusals: manuscriptRefusals,
    quirks: [
      "The spec documents very few fields and no granularity for manuscript parts.",
      "E1 types run: the link to the parent was ignored on create. Read-only here; readable only if the chain to a world resolves.",
    ],
  });
}
