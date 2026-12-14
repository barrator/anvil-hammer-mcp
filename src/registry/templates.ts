/**
 * Article template fields. The probed templates list exactly the field names
 * seen in real granularity-2 responses: person, organization, settlement and
 * rank by the stage B template probe, location by the E1 types run (2026-11-28),
 * and 19 more templates by the template probe of 2026-12-14, which also read a
 * second world, read-only (`probeWorldIds`), where one article of each template
 * had been made by hand. World Anvil returns every field of a template, empty
 * ones as null, even on a draft.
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
/** Statblock reference. */
const statblock = () => base({ kind: "ref", refType: "block", note: "Statblock reference." });

const PROBE_2026_12 = "Seen in the template probe of 2026-12-14";
/** BBCode text where the registry first guessed a link: real values were text. */
const textSeen = () =>
  base({
    kind: "string",
    bbcode: true,
    note: "Text in real responses (2026-12-14 probe), not a link to an article.",
  });
/**
 * A list of references seen only on articles that had no other value (or on the
 * side of a link set elsewhere): most likely computed by World Anvil from other
 * articles' links. Read-only until a live write shows it is stored.
 */
const computed = (template: string) =>
  base({
    kind: "refs",
    refType: "article",
    writable: false,
    writeRefusal: `it looks computed by World Anvil from other articles' links (seen on ${template} articles that had no other value); set the link on the other article, or ask for a live write test.`,
    note: `${PROBE_2026_12}: a list of references, probably computed from other articles' links. Read-only.`,
  });
/** A list of references whose direction (set here or computed) is not known yet. */
const refsUnsure = () =>
  base({
    kind: "refs",
    refType: "article",
    writable: false,
    writeRefusal:
      "it is not known yet whether World Anvil stores it or computes it from other articles; it becomes writable once a live write test confirms it.",
    note: `${PROBE_2026_12}: a list of references; set here or computed, not known yet. Read-only.`,
  });
/** A date object ({date, timezone_type, timezone}) seen only empty: read-only. */
const dateObject = () =>
  base({
    kind: "object",
    writable: false,
    writeRefusal:
      "it is a date object that has only been seen empty; write the text date field of the same name instead.",
    note: `${PROBE_2026_12}, always empty: probably the editor's date picker. Read-only.`,
  });
/** A JSON object seen in a response (e.g. a language's dictionary): read-only. */
const readOnlyObject = () =>
  base({
    kind: "object",
    writable: false,
    writeRefusal:
      "its structure is not known; it becomes writable once a live write test confirms it.",
    note: `${PROBE_2026_12}: a JSON object. Read-only.`,
  });
/** A `type` seen only empty: an internal ID or text, not known yet. */
const unknownKind = () =>
  base({
    kind: "string",
    writable: false,
    writeRefusal:
      "its kind is not known yet (an internal type ID or text): set it once in the World Anvil editor, then run the template probe again.",
    note: `${PROBE_2026_12}, always empty; an internal type ID or text. Read-only until a real value is seen.`,
  });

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
  currency: textSeen(),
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
  formation: link("A formation article (a reference in real responses, 2026-12-14 probe)."),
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
  religion: textSeen(),
  rulingorganization: link(),
  sects: text(),
  showDiplomacy: bool(),
  statereligion: link(),
  structure: text(),
  technology: text(),
  tenets: text(),
  territory: textSeen(),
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
  equatesTo: textSeen(),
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
  type: short(
    "Text in real responses (2026-12-14 probe), e.g. a category name; not an internal ID.",
  ),
  weight: int(),
};

const person: Record<string, FieldDef> = {
  achievements: text(),
  age: short(),
  artifacts: text(),
  birthplace: textSeen(),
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
  deathplace: textSeen(),
  deity: textSeen(),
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
  family: textSeen(),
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
  religion: textSeen(),
  representationLegacy: text(),
  residence: textSeen(),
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

// Template probe of 2026-12-14 (two worlds, articles made by hand for it).
for (const t of [settlement, location]) {
  t.dateOfConstructionDate = dateObject();
  t.dateOfRuinDate = dateObject();
}
settlement.people = computed("settlement");
location.includedOrganizations = settlement.includedOrganizations;
location.ranks = computed("location");
// Lists set in the editor on a hand-made article: writable like the other links.
for (const f of [
  "deities",
  "ethnicities",
  "founders",
  "languages",
  "neighbors",
  "otherpeople",
  "predecessors",
  "relatedSpecies",
  "successors",
])
  organization[f] = links();
for (const f of [
  "children",
  "childrenArticles",
  "divines",
  "locations",
  "organizationranks",
  "permeatedOrganizations",
])
  organization[f] = computed("organization");
organization.dateOfDissolutionDate = dateObject();
organization.dateOfFoundingDate = dateObject();
for (const f of ["currentHolders", "pastHolders", "relatedlocations", "relatedorganizations"])
  rank[f] = links();
rank.children = computed("rank");
for (const f of ["currentRanks", "firstHeldRanks", "pastRanks", "families", "proses"])
  person[f] = computed("person");
for (const f of ["otherethnicities", "relatedorganizations", "religions"]) person[f] = refsUnsure();
person.dateOfBirthDate = dateObject();
person.dateOfDeathDate = dateObject();

const landmark: Record<string, FieldDef> = {
  alterations: settlement.alterations ?? text(),
  alternativename: settlement.alternativename ?? text(),
  architecture: settlement.architecture ?? text(),
  areaSize: settlement.areaSize ?? text(),
  assets: settlement.assets ?? text(),
  climate: settlement.climate ?? text(),
  constructed: settlement.constructed ?? text(),
  contents: settlement.contents ?? text(),
  dateOfConstructionDate: dateObject(),
  dateOfRuinDate: dateObject(),
  defences: settlement.defences ?? text(),
  demographics: settlement.demographics ?? text(),
  demonym: settlement.demonym ?? text(),
  denizens: settlement.denizens ?? text(),
  design: settlement.design ?? text(),
  district: settlement.district ?? text(),
  ecosystem: settlement.ecosystem ?? text(),
  ecosystemCycles: settlement.ecosystemCycles ?? text(),
  effects: settlement.effects ?? text(),
  entries: settlement.entries ?? text(),
  florafauna: settlement.florafauna ?? text(),
  geography: settlement.geography ?? text(),
  government: settlement.government ?? text(),
  guilds: settlement.guilds ?? text(),
  hazards: settlement.hazards ?? text(),
  industry: settlement.industry ?? text(),
  infrastructure: settlement.infrastructure ?? text(),
  localizedPhenomena: settlement.localizedPhenomena ?? text(),
  locationTemplateType: settlement.locationTemplateType ?? text(),
  naturalresources: settlement.naturalresources ?? text(),
  organization: settlement.organization ?? text(),
  parent: settlement.parent ?? text(),
  people: computed("landmark"),
  person: settlement.person ?? text(),
  pointOfInterest: settlement.pointOfInterest ?? text(),
  population: settlement.population ?? text(),
  portrait: settlement.portrait ?? text(),
  properties: settlement.properties ?? text(),
  purpose: settlement.purpose ?? text(),
  rank: settlement.rank ?? text(),
  ruined: settlement.ruined ?? text(),
  sensory: settlement.sensory ?? text(),
  tourism: settlement.tourism ?? text(),
  type: settlement.type ?? unknownKind(),
  valuables: settlement.valuables ?? text(),
  vehicle: settlement.vehicle ?? text(),
};

const condition: Record<string, FieldDef> = {
  affectedgroups: text(),
  causes: text(),
  cycle: text(),
  epidimiology: text(),
  hosts: text(),
  origin: text(),
  parent: link(),
  prevention: text(),
  prognosis: text(),
  rarity: text(),
  reception: text(),
  sequela: text(),
  symptoms: text(),
  transmissionvectors: text(),
  treatment: text(),
  type: unknownKind(),
};

const militaryconflict: Record<string, FieldDef> = {
  aftermath: text(),
  battlefield: text(),
  battlefieldtype: text(),
  conditions: text(),
  deployment: text(),
  endDate: short("Date written as text."),
  endingDate: short("Date written as text."),
  engagement: text(),
  legacy: text(),
  literature: text(),
  location: text(),
  outcome: text(),
  parent: link(),
  prelude: text(),
  result: text(),
  startDate: short("Date written as text."),
  startingDate: short("Date written as text."),
  technology: text(),
  type: unknownKind(),
};

const ethnicity: Record<string, FieldDef> = {
  art: text(),
  beautyIdeals: text(),
  birthrights: text(),
  comingofagerights: text(),
  courtshipIdeals: text(),
  culture: text(),
  customs: text(),
  dresscode: text(),
  etiquette: text(),
  familynames: text(),
  femalenames: text(),
  foodsAndCuisine: text(),
  funeraryCustoms: text(),
  genderIdeals: text(),
  historicalFigures: text(),
  languages: text(),
  majorOrganizations: text(),
  majorReligions: text(),
  malenames: text(),
  mythsAndLegends: text(),
  organizations: computed("ethnicity"),
  othernames: text(),
  people: computed("ethnicity"),
  persons: computed("ethnicity"),
  portrait: image(),
  relationshipsIdeals: text(),
  sharedValues: text(),
  taboos: text(),
  technologicalLevel: text(),
  unisexnames: text(),
};

const document: Record<string, FieldDef> = {
  authoringDate: short("Date written as text."),
  background: text(),
  caveats: text(),
  clauses: text(),
  contents: text(),
  dateOfAuthoringDate: dateObject(),
  dateOfExpirationDate: dateObject(),
  dateOfRatificationDate: dateObject(),
  expirationDate: short("Date written as text."),
  legacy: text(),
  legality: text(),
  medium: text(),
  myth: text(),
  publicity: text(),
  publicreaction: text(),
  purpose: text(),
  ratificationDate: short("Date written as text."),
  relatedlocation: text(),
  term: text(),
  textreferences: text(),
  type: unknownKind(),
};

const item: Record<string, FieldDef> = {
  condition: text(),
  creator: text(),
  currentHolder: text(),
  currentLocation: text(),
  datasheet: statblock(),
  dateOfCreationDate: dateObject(),
  dateOfDestructionDate: dateObject(),
  dimensions: text(),
  itemCreationDate: short("Date written as text."),
  itemDestructionDate: short("Date written as text."),
  manufacturer: text(),
  manufacturingProcess: text(),
  mechanics: text(),
  organization: text(),
  parent: link(),
  portrait: image(),
  price: text(),
  rarity: text(),
  rawMaterials: text(),
  significance: text(),
  tooling: text(),
  type: internal("Item type, an internal ID (a reference seen in the stage H probe)."),
  weight: text(),
};

const language: Record<string, FieldDef> = {
  adjectiveOrder: text(),
  alphabet: text(),
  dictionary: readOnlyObject(),
  familynames: text(),
  femalenames: text(),
  geographicdistribution: text(),
  malenames: text(),
  morphology: text(),
  organizations: computed("language"),
  phonetics: text(),
  phonology: text(),
  phrases: text(),
  sentenceStructure: text(),
  structuralMarkers: text(),
  syntax: text(),
  tenses: text(),
  unisexnames: text(),
  vocabulary: text(),
};

const material: Record<string, FieldDef> = {
  characteristics: text(),
  colour: text(),
  commonState: text(),
  compounds: text(),
  density: text(),
  discovery: text(),
  elementAbbreviation: text(),
  elementNumber: text(),
  elementWeight: text(),
  environment: text(),
  expiry: text(),
  freezingpoint: text(),
  geo: text(),
  halflife: text(),
  hazards: text(),
  manufacturing: text(),
  market: text(),
  meltingpoint: text(),
  odor: text(),
  origin: text(),
  portrait: image(),
  products: text(),
  properties: text(),
  rarity: text(),
  refinement: text(),
  regulation: text(),
  reusability: text(),
  storage: text(),
  taste: text(),
  type: unknownKind(),
  useCommon: text(),
  useCultural: text(),
  useIndustrial: text(),
  value: text(),
};

const formation: Record<string, FieldDef> = {
  dateOfDissolutionDate: dateObject(),
  dateOfFoundingDate: dateObject(),
  dissolutionDate: short("Date written as text."),
  equipment: text(),
  flag: image(),
  foundingDate: short("Date written as text."),
  logistics: text(),
  loyalties: text(),
  manpower: text(),
  parent: link(),
  recruitment: text(),
  structure: text(),
  support: text(),
  tactics: text(),
  training: text(),
  trainingLevel: text(),
  type: unknownKind(),
  units: computed("formation"),
  upkeep: text(),
  vehicles: text(),
  veterancy: text(),
  weaponry: text(),
};

const myth: Record<string, FieldDef> = {
  art: text(),
  culturalreception: text(),
  dateOfRecordingDate: dateObject(),
  dateOfSettingDate: dateObject(),
  dateofrecording: text(),
  dateofsetting: text(),
  historicalbasis: text(),
  literature: text(),
  spread: text(),
  summary: text(),
  telling: text(),
  variations: text(),
};

const law: Record<string, FieldDef> = {
  lawtype: text(),
  localization: text(),
  manifestation: text(),
};

const plot: Record<string, FieldDef> = {
  adversaries: text(),
  allies: text(),
  climax: text(),
  competitors: text(),
  completionDate: short("Date written as text."),
  conflict: text(),
  crueltricks: text(),
  dateOfCompletionDate: dateObject(),
  encounters: text(),
  exposition: text(),
  fallingaction: text(),
  ggmadventure1enemy: text(),
  ggmadventure1goal: text(),
  ggmadventure1situation: text(),
  ggmadventure2attempt: text(),
  ggmadventure2setup: text(),
  ggmadventure3false: text(),
  ggmadventure3showdown: text(),
  ggmadventureadversarytype: text(),
  ggmadventurechanges: text(),
  ggmadventurecoolness: text(),
  ggmadventureexpectation: text(),
  ggmadventurefocustype: text(),
  ggmadventurelearnings: text(),
  ggmadventurenames: text(),
  ggmadventureobjective: text(),
  ggmadventureopening: text(),
  ggmadventuresenses: text(),
  ggmadventuretheme: text(),
  ggmadventuretype: text(),
  ggmtype: text(),
  goals: text(),
  hooks: text(),
  locations: text(),
  moralquandaries: text(),
  neutrals: text(),
  parent: link(),
  pastevents: text(),
  protagonists: text(),
  redherrings: text(),
  resolution: text(),
  risingaction: text(),
  scenes: text(),
  stakes: text(),
  themes: text(),
  threats: text(),
  type: unknownKind(),
};

const profession: Record<string, FieldDef> = {
  alternativeNames: text(),
  benefits: text(),
  demand: text(),
  demographics: text(),
  hazards: text(),
  legality: text(),
  materials: text(),
  pay: text(),
  purpose: text(),
  qualifications: text(),
  services: text(),
  socialStatus: text(),
  structure: text(),
  tools: text(),
  type: unknownKind(),
  workplace: text(),
};

const prose: Record<string, FieldDef> = {
  people: computed("prose"),
  prose: text(),
  sidenotes: text(),
};

const species: Record<string, FieldDef> = {
  anatomy: text(),
  ancenstry: text(),
  averageHeight: text(),
  averageIntelligence: text(),
  averageLength: text(),
  averagePhysique: text(),
  averageWeight: text(),
  beautyIdeals: text(),
  behaviour: text(),
  biocycle: text(),
  conservation: text(),
  courtshipIdeals: text(),
  culture: text(),
  customs: text(),
  datasheet: statblock(),
  diet: text(),
  discoverer: text(),
  domestication: text(),
  dresscode: text(),
  ecology: text(),
  etiquette: text(),
  facialCharacteristics: text(),
  firstnamesFemale: text(),
  firstnamesMale: text(),
  genderIdeals: text(),
  genetics: text(),
  geographicalOrigin: text(),
  growthrate: text(),
  historicalFigures: text(),
  interspeciesRelations: text(),
  isExtinct: bool(),
  isIntelligent: bool(),
  isSentient: bool(),
  languages: text(),
  lastnames: text(),
  lifespan: text(),
  majorOrganizations: text(),
  majorReligions: text(),
  mythsAndLegends: text(),
  namingTraditions: text(),
  people: computed("species"),
  perception: text(),
  portrait: image(),
  relatedOrganizations: computed("species"),
  relationshipsIdeals: text(),
  skinHairColor: text(),
  socialstructure: text(),
  symbiotic: text(),
  taboos: text(),
  technologicalLevel: text(),
  traits: text(),
  trinominal: text(),
  uses: text(),
};

const spell: Record<string, FieldDef> = {
  castingtime: text(),
  deity: text(),
  discipline: text(),
  discovery: text(),
  duration: text(),
  effect: text(),
  element: text(),
  gestures: text(),
  level: text(),
  manifestation: text(),
  material: text(),
  restrictions: text(),
  school: text(),
  sideeffects: text(),
  source: text(),
  spellrange: text(),
};

const technology: Record<string, FieldDef> = {
  access: text(),
  complexity: text(),
  discovery: text(),
  inventor: text(),
  manufacturing: text(),
  socialImpact: text(),
  utility: text(),
};

const ritual: Record<string, FieldDef> = {
  components: text(),
  execution: text(),
  location: text(),
  observance: text(),
  participants: text(),
};

const vehicle: Record<string, FieldDef> = {
  armament: text(),
  beam: text(),
  cargocapacity: text(),
  class: text(),
  communication: text(),
  compliment: text(),
  crew: computed("vehicle"),
  datasheet: statblock(),
  dateOfCreationDate: dateObject(),
  dateOfDecommissionDate: dateObject(),
  dateOfDestructionDate: dateObject(),
  defenses: text(),
  designation: text(),
  hangar: text(),
  height: text(),
  length: text(),
  manufacturer: text(),
  motto: text(),
  nickname: text(),
  organization: text(),
  owner: text(),
  parent: link(),
  portrait: image(),
  power: text(),
  price: text(),
  propulsion: text(),
  rarity: text(),
  sensors: text(),
  speed: text(),
  systems: text(),
  vehicleCreationDate: short("Date written as text."),
  vehicleDecommissionDate: short("Date written as text."),
  vehicleDestructionDate: short("Date written as text."),
  vehicleLocation: text(),
  weight: text(),
};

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
  landmark: {
    description:
      "Landmark template (the editor calls it Building). A location-family template: settlement's fields, without the city ones.",
    probed: true,
    fields: landmark,
  },
  condition: {
    description: "Condition template (diseases, curses, afflictions).",
    probed: true,
    fields: condition,
  },
  militaryconflict: {
    description: "Military conflict template (the editor calls it Conflict).",
    probed: true,
    fields: militaryconflict,
  },
  ethnicity: {
    description: "Ethnicity template (the editor calls it Culture / ethnicity).",
    probed: true,
    fields: ethnicity,
  },
  document: { description: "Document template.", probed: true, fields: document },
  item: { description: "Item template.", probed: true, fields: item },
  language: { description: "Language template.", probed: true, fields: language },
  material: { description: "Material template.", probed: true, fields: material },
  formation: {
    description: "Formation template (the editor calls it Military formation).",
    probed: true,
    fields: formation,
  },
  myth: { description: "Myth template.", probed: true, fields: myth },
  law: {
    description: "Law template (the editor calls it Natural law).",
    probed: true,
    fields: law,
  },
  plot: { description: "Plot template.", probed: true, fields: plot },
  profession: { description: "Profession template.", probed: true, fields: profession },
  prose: { description: "Prose template.", probed: true, fields: prose },
  species: { description: "Species template.", probed: true, fields: species },
  spell: { description: "Spell template.", probed: true, fields: spell },
  technology: { description: "Technology template.", probed: true, fields: technology },
  ritual: {
    description: "Ritual template (the editor calls it Tradition).",
    probed: true,
    fields: ritual,
  },
  vehicle: { description: "Vehicle template.", probed: true, fields: vehicle },
};
