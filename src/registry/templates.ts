/**
 * Article template fields. The probed templates list exactly the field names
 * seen in real granularity-2 responses: person, organization, settlement and
 * rank by the stage B template probe, location by the E1 types run (2026-11-28).
 * Their status becomes `verified` through observed.ts; their kind is inferred
 * from the name and the spec (`kindConfirmed: false`) unless observed.ts
 * confirms it from a real value.
 */
import type { FieldDef, TemplateDef } from "./types.js";

const base = (extra: Partial<FieldDef>): FieldDef => ({
  kind: "string",
  status: "unverified",
  source: "probe",
  kindConfirmed: false,
  ...extra,
});

/** Long text, stored as BBCode. */
const text = () => base({ kind: "string", bbcode: true });
/** Short plain value (name, number written as text, date written as text). */
const short = (note?: string) => base({ kind: "string", ...(note ? { note } : {}) });
const int = () => base({ kind: "integer" });
const bool = () => base({ kind: "boolean" });
/** Link to another article, sent as {"id": ...}. */
const link = (note?: string) =>
  base({ kind: "ref", refType: "article", ...(note ? { note } : {}) });
/** List of links to articles. */
const links = () => base({ kind: "refs", refType: "article" });
/** Reference to an image already uploaded on World Anvil (no upload through the API). */
const image = () =>
  base({
    kind: "ref",
    refType: "image",
    note: "Image reference only; uploading is not possible through the API.",
  });
/** World Anvil internal ID (no world, no listing route). */
const internal = (note: string) => base({ kind: "ref", refType: "internal", note });

const settlement: Record<string, FieldDef> = {
  alterations: text(),
  alternativename: short(),
  architecture: text(),
  areaSize: short(),
  assets: text(),
  children: links(),
  climate: text(),
  constructed: short(),
  contents: text(),
  defences: text(),
  demographics: text(),
  demonym: short(),
  denizens: text(),
  design: text(),
  district: text(),
  ecosystem: text(),
  ecosystemCycles: text(),
  effects: text(),
  entries: text(),
  florafauna: text(),
  geography: text(),
  government: text(),
  guilds: text(),
  hazards: text(),
  industry: text(),
  infrastructure: text(),
  localizedPhenomena: text(),
  locationTemplateType: short(),
  naturalresources: text(),
  organization: link(),
  parent: link(),
  person: link(),
  pointOfInterest: text(),
  population: short(),
  portrait: image(),
  properties: text(),
  purpose: text(),
  rank: link(),
  ruined: short(),
  sensory: text(),
  tourism: text(),
  type: internal("Location type, an internal ID."),
  valuables: text(),
  vehicle: link(),
};

const organization: Record<string, FieldDef> = {
  agricultureAndIndustry: text(),
  alternativeNames: short(),
  assets: text(),
  capital: link(),
  cosmology: text(),
  culture: text(),
  currency: link(),
  demographics: text(),
  demonym: short(),
  disbandment: text(),
  dissolutionDate: short("Date written as text."),
  divinepowers: text(),
  economicsystem: text(),
  education: text(),
  ethics: text(),
  executive: text(),
  exports: text(),
  familyleader: link(),
  flag: image(),
  foreignrelations: text(),
  formation: text(),
  foundingDate: short("Date written as text."),
  gazetteer: text(),
  geographicLocation: link(),
  governmentsystem: text(),
  headofgovernment: link(),
  headofstate: link(),
  imports: text(),
  infrastructure: text(),
  intrigue: text(),
  judicial: text(),
  laws: text(),
  leader: link(),
  leadertitle: link("Usually a rank article."),
  legislative: text(),
  military: text(),
  motto: short(),
  mythos: text(),
  origins: text(),
  parent: link(),
  people: links(),
  powerstructure: text(),
  priesthood: text(),
  publicAgenda: text(),
  religion: link(),
  rulingorganization: link(),
  sects: text(),
  showDiplomacy: bool(),
  statereligion: link(),
  structure: text(),
  technology: text(),
  tenets: text(),
  territory: links(),
  tradeAndTransport: text(),
  trainingLevel: text(),
  type: internal(
    "Organization type, an internal ID. Sending the type's name returns 200 and stores nothing. No route lists the types.",
  ),
  veterancy: text(),
  worship: text(),
};

const rank: Record<string, FieldDef> = {
  alternativeTitle: short(),
  appointment: text(),
  authoritySource: text(),
  benefits: text(),
  culturalSignificance: text(),
  duties: text(),
  equatesTo: link(),
  equipment: text(),
  firstholder: link(),
  formofaddress: short(),
  heraldry: text(),
  heredity: text(),
  leaders: links(),
  lengthOfTerm: short(),
  notableHolders: text(),
  parent: link(),
  portrait: image(),
  qualifications: text(),
  rankCreation: text(),
  rankStatus: short(),
  removal: text(),
  requirements: text(),
  responsibilities: text(),
  type: internal("Rank type, an internal ID."),
  weight: int(),
};

const person: Record<string, FieldDef> = {
  achievements: text(),
  age: short(),
  artifacts: text(),
  birthplace: link(),
  bodyFeatures: text(),
  character: text(),
  characterPrototype: short(),
  church: link(),
  circumstancesBirth: text(),
  circumstancesDeath: text(),
  classification: short(),
  clothing: text(),
  codes: text(),
  currentLocation: link(),
  currentstatus: short(),
  datasheet: base({ kind: "ref", refType: "block", note: "Statblock reference." }),
  deathplace: link(),
  deity: link(),
  dob: short("Date written as text."),
  dobDisplay: short(),
  dod: short("Date written as text."),
  dodDisplay: short(),
  domains: text(),
  education: text(),
  employment: text(),
  ethnicity: link(),
  eyes: short(),
  facialFeatures: text(),
  failures: text(),
  family: link(),
  familyorganization: link(),
  firstname: short(),
  gender: short(),
  genderidentity: short(),
  ggmbiography: text(),
  ggmcompetence: int(),
  ggmcoolness: int(),
  ggmdescangry: text(),
  ggmdescbody: text(),
  ggmdescemotional: text(),
  ggmdescfacial: text(),
  ggmdeschappy: text(),
  ggmdescsad: text(),
  ggmdescsight: text(),
  ggmdescsmell: text(),
  ggmdescsound: text(),
  ggmdescspeech: text(),
  ggmdesctouch: text(),
  ggmdesire: text(),
  ggmequipment: text(),
  ggmfear: text(),
  ggmgoal: text(),
  ggmgoaladditional: text(),
  ggmjob: short(),
  ggmlikeability: int(),
  ggmproactivity: int(),
  ggmquirk: text(),
  ggmsubtype: short(),
  ggmtitle: short(),
  ggmtype: short(),
  ggmuse: text(),
  ggmwhyfollowing: text(),
  goals: text(),
  hair: short(),
  height: short(),
  hobbies: text(),
  holidays: text(),
  holysymbols: text(),
  honorific: short(),
  hygiene: text(),
  identifyingCharacteristics: text(),
  intellectualCharacteristics: text(),
  items: text(),
  languages: text(),
  lastname: short(),
  likesDislikes: text(),
  maidenname: short(),
  mannerisms: text(),
  mentalTraumas: text(),
  middlename: short(),
  morality: text(),
  motivation: text(),
  nickname: short(),
  organization: link(),
  organizations: links(),
  parentAdopting1: link(),
  parentAdopting2: link(),
  parentBiological1: link(),
  parentBiological2: link(),
  parentSurrogate: link(),
  perceptionPhysical: text(),
  physique: text(),
  portrait: image(),
  presentation: text(),
  pronouns: short(),
  quirksPersonality: text(),
  quirksPhysical: text(),
  quotes: text(),
  realm: link(),
  reign: text(),
  relations: text(),
  religion: link(),
  representationLegacy: text(),
  residence: link(),
  rpgAlignment: short(),
  savviesIneptitudes: text(),
  sex: short(),
  sexuality: short(),
  skin: short(),
  socialAptitude: text(),
  specialAbilities: text(),
  species: link(),
  speciesDisplay: short(),
  speech: text(),
  suffix: short(),
  taboos: text(),
  tenets: text(),
  titles: text(),
  vehicle: link(),
  vices: text(),
  virtues: text(),
  wealth: text(),
  weight: short(),
};

/**
 * Location: the 43 fields the E1 types run saw on a new location article, beside
 * a plain one. They are settlement's fields without children; the spec's
 * Location fields are all among them (history is a generic article field).
 */
const location: Record<string, FieldDef> = Object.fromEntries(
  Object.entries(settlement).filter(([k]) => k !== "children"),
);

/**
 * Inverse relations World Anvil computes from other articles' links: lists of
 * references (id, title…), seen at granularity 2 on hand-made articles (owner's
 * reads, 2026-11-29). Unverified and read-only, like every field seen only on
 * read; a write that gives one is refused and points to the link to set instead.
 */
const inverse = (of: string) =>
  base({
    kind: "refs",
    refType: "article",
    writable: false,
    writeRefusal: `it is computed by World Anvil from the links of other articles (${of}); set that link on the other article instead.`,
    note: `Inverse relation computed by World Anvil (${of}); seen on hand-made articles at granularity 2. Read-only.`,
  });
// Not on new location articles (E1 types run), so not copied into location above.
settlement.claimedCapitals = inverse("organizations that name this settlement as their capital");
settlement.includedOrganizations = inverse("organizations linked to this settlement");
organization.familymembers = inverse("people who name this organization as their family");

export const TEMPLATES: Record<string, TemplateDef> = {
  person: { description: "Person (character) template.", probed: true, fields: person },
  organization: {
    description: "Organization template (nations, guilds, families, religions…).",
    probed: true,
    fields: organization,
    quirks: ["`type` needs an internal type ID; a type name is silently ignored."],
  },
  settlement: { description: "Settlement template.", probed: true, fields: settlement },
  location: {
    description:
      "Location template (the only template the spec documents). Probed in the E1 types run: settlement's fields without children.",
    probed: true,
    fields: location,
  },
  rank: { description: "Rank (title) template.", probed: true, fields: rank },
};
