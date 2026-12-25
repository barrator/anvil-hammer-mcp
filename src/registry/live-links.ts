/**
 * The lists of links World Anvil stores, by template (stage L live run,
 * 2026-12-25: each list was set, read back, replaced and emptied in the test
 * world). A sent list replaces the old one. The value is the field World Anvil
 * changes by itself in the linked article ("" when none was seen). The lists it
 * refused, because it computes them from the other article, are in COMPUTED_LISTS.
 */
export const LIVE_LINKS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  condition: {
    people: "conditions",
    species: "conditions",
  },
  document: {
    documentauthors: "documentsauthored",
    signatorycharacters: "documentssigned",
    signatoryorganizations: "signeddocuments",
  },
  ethnicity: {
    children: "parents",
    items: "ethnicities",
    locations: "ethnicities",
    myths: "ethnicities",
    organizations: "ethnicities",
    parents: "children",
    persons: "otherethnicities",
    relatedlanguages: "ethnicities",
    species: "ethnicities",
  },
  formation: {
    relatedorganizations: "organizationformations",
    relatedranks: "rankformations",
    vehiclesUsed: "militaryFormationsUsage",
  },
  item: {
    ethnicities: "items",
    materials: "items",
    myths: "items",
    technologies: "items",
  },
  landmark: {
    additionalRulers: "ruledLocations",
    connectedRooms: "rooms",
    contenders: "contestedlocations",
    rooms: "connectedRooms",
  },
  language: {
    children: "parents",
    ethnicities: "relatedlanguages",
    organizations: "languages",
    parents: "children",
  },
  location: {
    additionalRulers: "ruledLocations",
    contenders: "contestedlocations",
    ethnicities: "locations",
    materials: "locations",
    myths: "locations",
    plots: "relatedlocations",
    professions: "relatedlocations",
    ranks: "relatedlocations",
    species: "locations",
  },
  material: {
    items: "materials",
    locations: "materials",
    professions: "rawmaterials",
    species: "materials",
    technologies: "materials",
  },
  militaryconflict: {},
  myth: {
    ethnicities: "myths",
    items: "myths",
    locations: "myths",
    organizations: "myths",
    people: "myths",
    species: "myths",
    vehicles: "myths",
  },
  organization: {
    contestedlocations: "contenders",
    deities: "religions",
    ethnicities: "organizations",
    founders: "",
    languages: "organizations",
    myths: "organizations",
    neighbors: "neighbors",
    organizationformations: "relatedorganizations",
    organizationranks: "relatedorganizations",
    otherpeople: "relatedorganizations",
    plots: "relatedorganizations",
    predecessors: "",
    professions: "relatedorganizations",
    relatedSpecies: "relatedOrganizations",
    signeddocuments: "signatoryorganizations",
    spells: "relatedorganizations",
    successors: "",
    traditions: "organizations",
  },
  person: {
    conditions: "people",
    currentRanks: "currentHolders",
    documentsauthored: "documentauthors",
    documentssigned: "signatorycharacters",
    foundedLocations: "founders",
    myths: "people",
    otherethnicities: "persons",
    pastRanks: "pastHolders",
    professions: "holders",
    proses: "people",
    relatedorganizations: "otherpeople",
    religions: "deities",
    ruledLocations: "additionalRulers",
  },
  plot: {
    relatedlocations: "plots",
    relatedorganizations: "plots",
    relatedpeople: "plots",
  },
  profession: {
    holders: "professions",
    rawmaterials: "professions",
    relatedlocations: "professions",
    relatedorganizations: "professions",
    relatedprofessions: "",
    relatedranks: "professions",
    relatedtechnologies: "professions",
    relatedvehicles: "professions",
  },
  prose: {
    people: "proses",
  },
  rank: {
    currentHolders: "currentRanks",
    pastHolders: "pastRanks",
    professions: "relatedranks",
    rankformations: "relatedranks",
    relatedlocations: "ranks",
    relatedorganizations: "organizationranks",
  },
  ritual: {
    ethnicities: "",
    importantLocations: "importantTraditions",
    organizations: "traditions",
  },
  settlement: {
    additionalRulers: "ruledLocations",
    founders: "foundedLocations",
    importantTraditions: "importantLocations",
  },
  species: {
    children: "parents",
    conditions: "species",
    ethnicities: "species",
    locations: "species",
    materials: "species",
    myths: "species",
    parents: "children",
    relatedOrganizations: "relatedSpecies",
    relatedTechnologies: "relatedSpecies",
  },
  spell: {
    relatedorganizations: "spells",
  },
  technology: {
    children: "parents",
    items: "technologies",
    materials: "technologies",
    parents: "children",
    professions: "relatedtechnologies",
    relatedSpecies: "relatedTechnologies",
    usedInVehicles: "technologiesUsed",
  },
  vehicle: {
    militaryFormationsUsage: "vehiclesUsed",
    myths: "vehicles",
    professions: "relatedvehicles",
    technologiesUsed: "usedInVehicles",
  },
};

/**
 * The lists World Anvil refuses ("association from owned side"): it fills them
 * from the other article. The value names the links that fill the list, as
 * "template.field" of the other article (second stage L live run: each single
 * link was set and the linked article read); empty when none was found. For
 * location.people and settlement.includedOrganizations, seen on another kind of location only.
 */
export const COMPUTED_LISTS: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>> =
  {
    condition: {
      children: ["condition.parent"],
      compounds: ["item.condition"],
    },
    ethnicity: {
      people: ["person.ethnicity"],
    },
    formation: {
      children: ["formation.parent"],
      units: ["organization.formation"],
    },
    item: {
      children: ["item.parent"],
    },
    landmark: {
      people: ["person.currentLocation"],
    },
    location: {
      children: ["settlement.parent"],
      conflicts: ["militaryconflict.location"],
      documents: ["document.relatedlocation"],
      includedOrganizations: ["organization.geographicLocation"],
      items: ["item.currentLocation"],
      people: ["person.currentLocation"],
      rituals: ["ritual.location"],
      vehiclesPresent: ["vehicle.vehicleLocation"],
    },
    militaryconflict: {
      children: ["militaryconflict.parent"],
    },
    myth: {
      documents: ["document.myth"],
    },
    organization: {
      children: ["organization.parent"],
      childrenArticles: [],
      divines: ["person.church"],
      familymembers: ["person.familyorganization"],
      items: ["item.organization"],
      locations: ["landmark.organization", "location.organization", "settlement.organization"],
      manufactureditems: ["item.manufacturer"],
      manufacturedvehicles: ["vehicle.manufacturer"],
      people: ["person.organization"],
      permeatedOrganizations: ["organization.statereligion"],
      vehicles: ["vehicle.organization"],
    },
    person: {
      createditems: ["item.creator"],
      families: ["organization.familyleader"],
      firstHeldRanks: ["rank.firstholder"],
      heldItems: ["item.currentHolder"],
      locations: ["landmark.person", "location.person", "settlement.person"],
      organizations: ["organization.leader"],
      plots: [],
      vehicles: ["vehicle.owner"],
    },
    plot: {
      children: ["plot.parent"],
    },
    prose: {
      myths: ["myth.telling"],
    },
    rank: {
      children: ["rank.parent"],
      leaders: ["organization.leadertitle"],
    },
    settlement: {
      children: ["landmark.parent", "location.parent", "settlement.parent"],
      claimedCapitals: ["organization.capital"],
      includedOrganizations: ["organization.geographicLocation"],
      people: ["person.currentLocation"],
    },
    species: {
      people: ["person.species"],
    },
    vehicle: {
      children: ["vehicle.parent"],
      crew: ["person.vehicle"],
      rooms: ["landmark.vehicle"],
    },
  };
