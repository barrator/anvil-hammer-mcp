# Article templates

Generated from the registry (`src/registry/`) by `npm run docs:templates`. Do not edit by hand: a test fails when this file is out of date.

Every article has the generic fields below; each template adds its own. **verified** means a live test saw the field in a real World Anvil response at granularity 2 in the test world; **kind inferred** means the kind comes from the name or the spec and no real value confirmed it yet. Probed templates refuse unknown fields in `wa_create_article` and `wa_update_article`; other templates accept them with a warning.

Templates: condition (16 fields), document (21 fields), ethnicity (30 fields), formation (22 fields), item (23 fields), landmark (46 fields), language (18 fields), law (3 fields), location (47 fields), material (34 fields), militaryconflict (19 fields), myth (12 fields), organization (76 fields), person (133 fields), plot (47 fields), profession (16 fields), prose (3 fields), rank (30 fields), ritual (5 fields), settlement (49 fields), species (53 fields), spell (16 fields), technology (7 fields), vehicle (35 fields).

## Generic article fields

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `allowComments` | boolean |  | unverified, kind inferred | read-only |
| `allowContentCopy` | boolean |  | unverified, kind inferred | read-only |
| `articleMetadata` | object |  | unverified, kind inferred | read-only |
| `articleNext` | ref | article | unverified, kind inferred | read-only |
| `articleParent` | ref | article | verified | read, write |
| `articlePrevious` | ref | article | unverified, kind inferred | read-only |
| `author` | ref | user | verified | read-only |
| `authornotes` | text (BBCode) |  | verified | read, write |
| `badge` | string |  | unverified, kind inferred | read-only |
| `block` | ref | block | unverified, kind inferred | read-only |
| `category` | ref | category | verified | read, write |
| `commentPlaceholder` | string |  | unverified, kind inferred | read-only |
| `communityUpdate` | string |  | unverified, kind inferred | read-only |
| `content` | text (BBCode) |  | verified | read, write |
| `cover` | ref | image | verified | read, write |
| `coverIsMap` | boolean |  | unverified, kind inferred | read-only |
| `coverSource` | string |  | unverified, kind inferred | read-only |
| `creationDate` | date |  | verified | read-only |
| `credits` | text (BBCode) |  | verified | read, write |
| `cssClasses` | string |  | unverified, kind inferred | read-only |
| `customArticleTemplate` | string |  | unverified, kind inferred | read-only |
| `displayAuthor` | boolean |  | unverified, kind inferred | read-only |
| `displayChildrenUnder` | boolean |  | unverified, kind inferred | read-only |
| `displayCss` | string |  | unverified, kind inferred | read-only |
| `displaySheet` | boolean |  | unverified, kind inferred | read-only |
| `displaySidebar` | boolean |  | unverified, kind inferred | read-only |
| `displayTitle` | boolean |  | unverified, kind inferred | read-only |
| `editor` | string |  | unverified, kind inferred | read-only |
| `editURL` | string |  | verified | read-only |
| `entityClass` | string |  | verified | read-only |
| `excerpt` | string |  | verified | read, write |
| `folderId` | string |  | verified | read, write |
| `footnotes` | text (BBCode) |  | verified | read, write |
| `fullfooter` | text (BBCode) |  | verified | read, write |
| `gallery` | string |  | unverified, kind inferred | read-only |
| `histories` | refs | history | unverified | read, write |
| `history` | text (BBCode) |  | verified | read, write |
| `icon` | string |  | verified | read, write |
| `id` | string |  | verified | read-only |
| `isAdultContent` | boolean |  | unverified, kind inferred | read-only |
| `isDraft` | boolean |  | verified | read, write |
| `isEditable` | boolean |  | verified | read-only |
| `isEmphasized` | boolean |  | unverified, kind inferred | read-only |
| `isFeaturedArticle` | boolean |  | unverified, kind inferred | read-only |
| `isLocked` | boolean |  | unverified, kind inferred | read-only |
| `isWip` | boolean |  | verified | read, write |
| `likes` | integer |  | unverified, kind inferred | read-only |
| `metaDescription` | string |  | unverified, kind inferred | read-only |
| `metaTitle` | string |  | unverified, kind inferred | read-only |
| `notificationDate` | date |  | unverified, kind inferred | read-only |
| `orgchart` | string |  | unverified, kind inferred | read-only |
| `passcodecta` | string |  | unverified, kind inferred | read-only |
| `position` | integer |  | verified | read, write |
| `prompt` | string |  | unverified, kind inferred | read-only |
| `pronunciation` | string |  | verified | read, write |
| `publicationDate` | date |  | verified | read, write |
| `scrapbook` | text (BBCode) |  | verified | read, write |
| `secrets` | refs | secret | unverified | read, write |
| `seeded` | string |  | unverified, kind inferred | read-only |
| `showInToc` | boolean |  | unverified, kind inferred | read-only |
| `showSeeded` | boolean |  | unverified, kind inferred | read-only |
| `sidebarcontent` | text (BBCode) |  | verified | read, write |
| `sidebarcontentbottom` | text (BBCode) |  | verified | read, write |
| `sidepanelcontent` | text (BBCode) |  | verified | read, write |
| `sidepanelcontenttop` | text (BBCode) |  | verified | read, write |
| `slug` | string |  | verified | read-only |
| `snippet` | string |  | unverified, kind inferred | read-only |
| `state` | string |  | verified | read, write |
| `subheading` | string |  | verified | read, write |
| `subscribergroups` | refs | subscribergroup | verified | read, write |
| `tags` | string |  | verified | read, write |
| `templateType` | string |  | verified | read, write |
| `timeline` | ref | timeline | unverified, kind inferred | read-only |
| `title` | string |  | verified | read, write |
| `updateDate` | date |  | verified | read-only |
| `url` | string |  | verified | read-only |
| `userMetadata` | object |  | unverified, kind inferred | read-only |
| `views` | integer |  | unverified, kind inferred | read-only |
| `webhookUpdate` | string |  | unverified, kind inferred | read-only |
| `wordcount` | integer |  | verified | read-only |
| `world` | ref | world | verified | read, write |

## condition

Condition template (diseases, curses, afflictions). Probed: unknown fields are refused.

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `affectedgroups` | text (BBCode) |  | verified, kind inferred | read, write |
| `causes` | text (BBCode) |  | verified, kind inferred | read, write |
| `cycle` | text (BBCode) |  | verified, kind inferred | read, write |
| `epidimiology` | text (BBCode) |  | verified, kind inferred | read, write |
| `hosts` | text (BBCode) |  | verified, kind inferred | read, write |
| `origin` | text (BBCode) |  | verified, kind inferred | read, write |
| `parent` | ref | article | verified, kind inferred | read, write |
| `prevention` | text (BBCode) |  | verified, kind inferred | read, write |
| `prognosis` | text (BBCode) |  | verified, kind inferred | read, write |
| `rarity` | text (BBCode) |  | verified, kind inferred | read, write |
| `reception` | text (BBCode) |  | verified, kind inferred | read, write |
| `sequela` | text (BBCode) |  | verified, kind inferred | read, write |
| `symptoms` | text (BBCode) |  | verified, kind inferred | read, write |
| `transmissionvectors` | text (BBCode) |  | verified, kind inferred | read, write |
| `treatment` | text (BBCode) |  | verified, kind inferred | read, write |
| `type` | string |  | verified, kind inferred | read-only |

## document

Document template. Probed: unknown fields are refused.

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `authoringDate` | string |  | verified, kind inferred | read, write |
| `background` | text (BBCode) |  | verified, kind inferred | read, write |
| `caveats` | text (BBCode) |  | verified, kind inferred | read, write |
| `clauses` | text (BBCode) |  | verified, kind inferred | read, write |
| `contents` | text (BBCode) |  | verified, kind inferred | read, write |
| `dateOfAuthoringDate` | object |  | verified, kind inferred | read-only |
| `dateOfExpirationDate` | object |  | verified, kind inferred | read-only |
| `dateOfRatificationDate` | object |  | verified, kind inferred | read-only |
| `expirationDate` | string |  | verified, kind inferred | read, write |
| `legacy` | text (BBCode) |  | verified, kind inferred | read, write |
| `legality` | text (BBCode) |  | verified, kind inferred | read, write |
| `medium` | text (BBCode) |  | verified, kind inferred | read, write |
| `myth` | text (BBCode) |  | verified, kind inferred | read, write |
| `publicity` | text (BBCode) |  | verified, kind inferred | read, write |
| `publicreaction` | text (BBCode) |  | verified, kind inferred | read, write |
| `purpose` | text (BBCode) |  | verified, kind inferred | read, write |
| `ratificationDate` | string |  | verified, kind inferred | read, write |
| `relatedlocation` | text (BBCode) |  | verified, kind inferred | read, write |
| `term` | text (BBCode) |  | verified, kind inferred | read, write |
| `textreferences` | text (BBCode) |  | verified, kind inferred | read, write |
| `type` | string |  | verified, kind inferred | read-only |

## ethnicity

Ethnicity template (the editor calls it Culture / ethnicity). Probed: unknown fields are refused.

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `art` | text (BBCode) |  | verified, kind inferred | read, write |
| `beautyIdeals` | text (BBCode) |  | verified, kind inferred | read, write |
| `birthrights` | text (BBCode) |  | verified, kind inferred | read, write |
| `comingofagerights` | text (BBCode) |  | verified, kind inferred | read, write |
| `courtshipIdeals` | text (BBCode) |  | verified, kind inferred | read, write |
| `culture` | text (BBCode) |  | verified, kind inferred | read, write |
| `customs` | text (BBCode) |  | verified, kind inferred | read, write |
| `dresscode` | text (BBCode) |  | verified, kind inferred | read, write |
| `etiquette` | text (BBCode) |  | verified, kind inferred | read, write |
| `familynames` | text (BBCode) |  | verified, kind inferred | read, write |
| `femalenames` | text (BBCode) |  | verified, kind inferred | read, write |
| `foodsAndCuisine` | text (BBCode) |  | verified, kind inferred | read, write |
| `funeraryCustoms` | text (BBCode) |  | verified, kind inferred | read, write |
| `genderIdeals` | text (BBCode) |  | verified, kind inferred | read, write |
| `historicalFigures` | text (BBCode) |  | verified, kind inferred | read, write |
| `languages` | text (BBCode) |  | verified, kind inferred | read, write |
| `majorOrganizations` | text (BBCode) |  | verified, kind inferred | read, write |
| `majorReligions` | text (BBCode) |  | verified, kind inferred | read, write |
| `malenames` | text (BBCode) |  | verified, kind inferred | read, write |
| `mythsAndLegends` | text (BBCode) |  | verified, kind inferred | read, write |
| `organizations` | refs | article | verified | read-only |
| `othernames` | text (BBCode) |  | verified, kind inferred | read, write |
| `people` | refs | article | verified | read-only |
| `persons` | refs | article | verified | read-only |
| `portrait` | ref | image | verified, kind inferred | read, write |
| `relationshipsIdeals` | text (BBCode) |  | verified, kind inferred | read, write |
| `sharedValues` | text (BBCode) |  | verified, kind inferred | read, write |
| `taboos` | text (BBCode) |  | verified, kind inferred | read, write |
| `technologicalLevel` | text (BBCode) |  | verified, kind inferred | read, write |
| `unisexnames` | text (BBCode) |  | verified, kind inferred | read, write |

## formation

Formation template (the editor calls it Military formation). Probed: unknown fields are refused.

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `dateOfDissolutionDate` | object |  | verified, kind inferred | read-only |
| `dateOfFoundingDate` | object |  | verified, kind inferred | read-only |
| `dissolutionDate` | string |  | verified, kind inferred | read, write |
| `equipment` | text (BBCode) |  | verified, kind inferred | read, write |
| `flag` | ref | image | verified, kind inferred | read, write |
| `foundingDate` | string |  | verified, kind inferred | read, write |
| `logistics` | text (BBCode) |  | verified, kind inferred | read, write |
| `loyalties` | text (BBCode) |  | verified, kind inferred | read, write |
| `manpower` | text (BBCode) |  | verified, kind inferred | read, write |
| `parent` | ref | article | verified, kind inferred | read, write |
| `recruitment` | text (BBCode) |  | verified, kind inferred | read, write |
| `structure` | text (BBCode) |  | verified, kind inferred | read, write |
| `support` | text (BBCode) |  | verified, kind inferred | read, write |
| `tactics` | text (BBCode) |  | verified, kind inferred | read, write |
| `training` | text (BBCode) |  | verified, kind inferred | read, write |
| `trainingLevel` | text (BBCode) |  | verified, kind inferred | read, write |
| `type` | string |  | verified, kind inferred | read-only |
| `units` | refs | article | verified | read-only |
| `upkeep` | text (BBCode) |  | verified, kind inferred | read, write |
| `vehicles` | text (BBCode) |  | verified, kind inferred | read, write |
| `veterancy` | text (BBCode) |  | verified, kind inferred | read, write |
| `weaponry` | text (BBCode) |  | verified, kind inferred | read, write |

## item

Item template. Probed: unknown fields are refused.

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `condition` | text (BBCode) |  | verified, kind inferred | read, write |
| `creator` | text (BBCode) |  | verified, kind inferred | read, write |
| `currentHolder` | text (BBCode) |  | verified, kind inferred | read, write |
| `currentLocation` | text (BBCode) |  | verified, kind inferred | read, write |
| `datasheet` | ref | block | verified, kind inferred | read, write |
| `dateOfCreationDate` | object |  | verified, kind inferred | read-only |
| `dateOfDestructionDate` | object |  | verified, kind inferred | read-only |
| `dimensions` | text (BBCode) |  | verified, kind inferred | read, write |
| `itemCreationDate` | string |  | verified, kind inferred | read, write |
| `itemDestructionDate` | string |  | verified, kind inferred | read, write |
| `manufacturer` | text (BBCode) |  | verified, kind inferred | read, write |
| `manufacturingProcess` | text (BBCode) |  | verified, kind inferred | read, write |
| `mechanics` | text (BBCode) |  | verified, kind inferred | read, write |
| `organization` | text (BBCode) |  | verified, kind inferred | read, write |
| `parent` | ref | article | verified, kind inferred | read, write |
| `portrait` | ref | image | verified, kind inferred | read, write |
| `price` | text (BBCode) |  | verified | read, write |
| `rarity` | text (BBCode) |  | verified, kind inferred | read, write |
| `rawMaterials` | text (BBCode) |  | verified, kind inferred | read, write |
| `significance` | text (BBCode) |  | verified, kind inferred | read, write |
| `tooling` | text (BBCode) |  | verified, kind inferred | read, write |
| `type` | ref | internal ID | verified | read, write |
| `weight` | text (BBCode) |  | verified, kind inferred | read, write |

## landmark

Landmark template (the editor calls it Building). A location-family template: settlement's fields, without the city ones. Probed: unknown fields are refused.

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `alterations` | text (BBCode) |  | verified, kind inferred | read, write |
| `alternativename` | string |  | verified, kind inferred | read, write |
| `architecture` | text (BBCode) |  | verified, kind inferred | read, write |
| `areaSize` | string |  | verified, kind inferred | read, write |
| `assets` | text (BBCode) |  | verified, kind inferred | read, write |
| `climate` | text (BBCode) |  | verified, kind inferred | read, write |
| `constructed` | string |  | verified, kind inferred | read, write |
| `contents` | text (BBCode) |  | verified, kind inferred | read, write |
| `dateOfConstructionDate` | object |  | verified, kind inferred | read-only |
| `dateOfRuinDate` | object |  | verified, kind inferred | read-only |
| `defences` | text (BBCode) |  | verified, kind inferred | read, write |
| `demographics` | text (BBCode) |  | verified, kind inferred | read, write |
| `demonym` | string |  | verified, kind inferred | read, write |
| `denizens` | text (BBCode) |  | verified, kind inferred | read, write |
| `design` | text (BBCode) |  | verified, kind inferred | read, write |
| `district` | text (BBCode) |  | verified, kind inferred | read, write |
| `ecosystem` | text (BBCode) |  | verified, kind inferred | read, write |
| `ecosystemCycles` | text (BBCode) |  | verified, kind inferred | read, write |
| `effects` | text (BBCode) |  | verified, kind inferred | read, write |
| `entries` | text (BBCode) |  | verified, kind inferred | read, write |
| `florafauna` | text (BBCode) |  | verified, kind inferred | read, write |
| `geography` | text (BBCode) |  | verified, kind inferred | read, write |
| `government` | text (BBCode) |  | verified, kind inferred | read, write |
| `guilds` | text (BBCode) |  | verified, kind inferred | read, write |
| `hazards` | text (BBCode) |  | verified, kind inferred | read, write |
| `industry` | text (BBCode) |  | verified, kind inferred | read, write |
| `infrastructure` | text (BBCode) |  | verified, kind inferred | read, write |
| `localizedPhenomena` | text (BBCode) |  | verified, kind inferred | read, write |
| `locationTemplateType` | string |  | verified, kind inferred | read, write |
| `naturalresources` | text (BBCode) |  | verified, kind inferred | read, write |
| `organization` | ref | article | verified, kind inferred | read, write |
| `parent` | ref | article | verified, kind inferred | read, write |
| `people` | refs | article | verified | read-only |
| `person` | ref | article | verified, kind inferred | read, write |
| `pointOfInterest` | text (BBCode) |  | verified, kind inferred | read, write |
| `population` | string |  | verified, kind inferred | read, write |
| `portrait` | ref | image | verified, kind inferred | read, write |
| `properties` | text (BBCode) |  | verified, kind inferred | read, write |
| `purpose` | text (BBCode) |  | verified, kind inferred | read, write |
| `rank` | ref | article | verified, kind inferred | read, write |
| `ruined` | string |  | verified, kind inferred | read, write |
| `sensory` | text (BBCode) |  | verified, kind inferred | read, write |
| `tourism` | text (BBCode) |  | verified, kind inferred | read, write |
| `type` | ref | internal ID | verified, kind inferred | read, write |
| `valuables` | text (BBCode) |  | verified, kind inferred | read, write |
| `vehicle` | ref | article | verified, kind inferred | read, write |

## language

Language template. Probed: unknown fields are refused.

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `adjectiveOrder` | text (BBCode) |  | verified, kind inferred | read, write |
| `alphabet` | text (BBCode) |  | verified, kind inferred | read, write |
| `dictionary` | object |  | verified | read-only |
| `familynames` | text (BBCode) |  | verified, kind inferred | read, write |
| `femalenames` | text (BBCode) |  | verified, kind inferred | read, write |
| `geographicdistribution` | text (BBCode) |  | verified, kind inferred | read, write |
| `malenames` | text (BBCode) |  | verified, kind inferred | read, write |
| `morphology` | text (BBCode) |  | verified, kind inferred | read, write |
| `organizations` | refs | article | verified | read-only |
| `phonetics` | text (BBCode) |  | verified, kind inferred | read, write |
| `phonology` | text (BBCode) |  | verified, kind inferred | read, write |
| `phrases` | text (BBCode) |  | verified, kind inferred | read, write |
| `sentenceStructure` | text (BBCode) |  | verified, kind inferred | read, write |
| `structuralMarkers` | text (BBCode) |  | verified, kind inferred | read, write |
| `syntax` | text (BBCode) |  | verified, kind inferred | read, write |
| `tenses` | text (BBCode) |  | verified, kind inferred | read, write |
| `unisexnames` | text (BBCode) |  | verified, kind inferred | read, write |
| `vocabulary` | text (BBCode) |  | verified, kind inferred | read, write |

## law

Law template (the editor calls it Natural law). Probed: unknown fields are refused.

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `lawtype` | text (BBCode) |  | verified, kind inferred | read, write |
| `localization` | text (BBCode) |  | verified, kind inferred | read, write |
| `manifestation` | text (BBCode) |  | verified, kind inferred | read, write |

## location

Location template (the only template the spec documents). Probed in the E1 types run: settlement's fields without children. Probed: unknown fields are refused.

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `alterations` | text (BBCode) |  | verified, kind inferred | read, write |
| `alternativename` | string |  | verified | read, write |
| `architecture` | text (BBCode) |  | verified, kind inferred | read, write |
| `areaSize` | string |  | verified, kind inferred | read, write |
| `assets` | text (BBCode) |  | verified, kind inferred | read, write |
| `climate` | text (BBCode) |  | verified, kind inferred | read, write |
| `constructed` | string |  | verified, kind inferred | read, write |
| `contents` | text (BBCode) |  | verified, kind inferred | read, write |
| `dateOfConstructionDate` | object |  | verified, kind inferred | read-only |
| `dateOfRuinDate` | object |  | verified, kind inferred | read-only |
| `defences` | text (BBCode) |  | verified, kind inferred | read, write |
| `demographics` | text (BBCode) |  | verified, kind inferred | read, write |
| `demonym` | string |  | verified | read, write |
| `denizens` | text (BBCode) |  | verified, kind inferred | read, write |
| `design` | text (BBCode) |  | verified, kind inferred | read, write |
| `district` | text (BBCode) |  | verified, kind inferred | read, write |
| `ecosystem` | text (BBCode) |  | verified, kind inferred | read, write |
| `ecosystemCycles` | text (BBCode) |  | verified, kind inferred | read, write |
| `effects` | text (BBCode) |  | verified, kind inferred | read, write |
| `entries` | text (BBCode) |  | verified, kind inferred | read, write |
| `florafauna` | text (BBCode) |  | verified, kind inferred | read, write |
| `geography` | text (BBCode) |  | verified, kind inferred | read, write |
| `government` | text (BBCode) |  | verified, kind inferred | read, write |
| `guilds` | text (BBCode) |  | verified, kind inferred | read, write |
| `hazards` | text (BBCode) |  | verified, kind inferred | read, write |
| `includedOrganizations` | refs | article | verified | read-only |
| `industry` | text (BBCode) |  | verified, kind inferred | read, write |
| `infrastructure` | text (BBCode) |  | verified, kind inferred | read, write |
| `localizedPhenomena` | text (BBCode) |  | verified, kind inferred | read, write |
| `locationTemplateType` | string |  | verified, kind inferred | read, write |
| `naturalresources` | text (BBCode) |  | verified, kind inferred | read, write |
| `organization` | ref | article | verified, kind inferred | read, write |
| `parent` | ref | article | verified, kind inferred | read, write |
| `person` | ref | article | verified, kind inferred | read, write |
| `pointOfInterest` | text (BBCode) |  | verified, kind inferred | read, write |
| `population` | string |  | verified | read, write |
| `portrait` | ref | image | verified, kind inferred | read, write |
| `properties` | text (BBCode) |  | verified, kind inferred | read, write |
| `purpose` | text (BBCode) |  | verified, kind inferred | read, write |
| `rank` | ref | article | verified, kind inferred | read, write |
| `ranks` | refs | article | verified | read-only |
| `ruined` | string |  | verified, kind inferred | read, write |
| `sensory` | text (BBCode) |  | verified, kind inferred | read, write |
| `tourism` | text (BBCode) |  | verified, kind inferred | read, write |
| `type` | ref | internal ID | verified, kind inferred | read, write |
| `valuables` | text (BBCode) |  | verified, kind inferred | read, write |
| `vehicle` | ref | article | verified, kind inferred | read, write |

## material

Material template. Probed: unknown fields are refused.

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `characteristics` | text (BBCode) |  | verified, kind inferred | read, write |
| `colour` | text (BBCode) |  | verified, kind inferred | read, write |
| `commonState` | text (BBCode) |  | verified, kind inferred | read, write |
| `compounds` | text (BBCode) |  | verified, kind inferred | read, write |
| `density` | text (BBCode) |  | verified, kind inferred | read, write |
| `discovery` | text (BBCode) |  | verified, kind inferred | read, write |
| `elementAbbreviation` | text (BBCode) |  | verified, kind inferred | read, write |
| `elementNumber` | text (BBCode) |  | verified, kind inferred | read, write |
| `elementWeight` | text (BBCode) |  | verified, kind inferred | read, write |
| `environment` | text (BBCode) |  | verified, kind inferred | read, write |
| `expiry` | text (BBCode) |  | verified, kind inferred | read, write |
| `freezingpoint` | text (BBCode) |  | verified, kind inferred | read, write |
| `geo` | text (BBCode) |  | verified, kind inferred | read, write |
| `halflife` | text (BBCode) |  | verified, kind inferred | read, write |
| `hazards` | text (BBCode) |  | verified, kind inferred | read, write |
| `manufacturing` | text (BBCode) |  | verified, kind inferred | read, write |
| `market` | text (BBCode) |  | verified, kind inferred | read, write |
| `meltingpoint` | text (BBCode) |  | verified, kind inferred | read, write |
| `odor` | text (BBCode) |  | verified, kind inferred | read, write |
| `origin` | text (BBCode) |  | verified, kind inferred | read, write |
| `portrait` | ref | image | verified, kind inferred | read, write |
| `products` | text (BBCode) |  | verified, kind inferred | read, write |
| `properties` | text (BBCode) |  | verified, kind inferred | read, write |
| `rarity` | text (BBCode) |  | verified, kind inferred | read, write |
| `refinement` | text (BBCode) |  | verified, kind inferred | read, write |
| `regulation` | text (BBCode) |  | verified, kind inferred | read, write |
| `reusability` | text (BBCode) |  | verified, kind inferred | read, write |
| `storage` | text (BBCode) |  | verified, kind inferred | read, write |
| `taste` | text (BBCode) |  | verified, kind inferred | read, write |
| `type` | string |  | verified, kind inferred | read-only |
| `useCommon` | text (BBCode) |  | verified, kind inferred | read, write |
| `useCultural` | text (BBCode) |  | verified, kind inferred | read, write |
| `useIndustrial` | text (BBCode) |  | verified, kind inferred | read, write |
| `value` | text (BBCode) |  | verified, kind inferred | read, write |

## militaryconflict

Military conflict template (the editor calls it Conflict). Probed: unknown fields are refused.

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `aftermath` | text (BBCode) |  | verified, kind inferred | read, write |
| `battlefield` | text (BBCode) |  | verified, kind inferred | read, write |
| `battlefieldtype` | text (BBCode) |  | verified, kind inferred | read, write |
| `conditions` | text (BBCode) |  | verified, kind inferred | read, write |
| `deployment` | text (BBCode) |  | verified, kind inferred | read, write |
| `endDate` | string |  | verified, kind inferred | read, write |
| `endingDate` | string |  | verified, kind inferred | read, write |
| `engagement` | text (BBCode) |  | verified, kind inferred | read, write |
| `legacy` | text (BBCode) |  | verified, kind inferred | read, write |
| `literature` | text (BBCode) |  | verified, kind inferred | read, write |
| `location` | text (BBCode) |  | verified, kind inferred | read, write |
| `outcome` | text (BBCode) |  | verified, kind inferred | read, write |
| `parent` | ref | article | verified, kind inferred | read, write |
| `prelude` | text (BBCode) |  | verified, kind inferred | read, write |
| `result` | text (BBCode) |  | verified, kind inferred | read, write |
| `startDate` | string |  | verified, kind inferred | read, write |
| `startingDate` | string |  | verified, kind inferred | read, write |
| `technology` | text (BBCode) |  | verified, kind inferred | read, write |
| `type` | string |  | verified, kind inferred | read-only |

## myth

Myth template. Probed: unknown fields are refused.

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `art` | text (BBCode) |  | verified, kind inferred | read, write |
| `culturalreception` | text (BBCode) |  | verified, kind inferred | read, write |
| `dateofrecording` | text (BBCode) |  | verified, kind inferred | read, write |
| `dateOfRecordingDate` | object |  | verified, kind inferred | read-only |
| `dateofsetting` | text (BBCode) |  | verified, kind inferred | read, write |
| `dateOfSettingDate` | object |  | verified, kind inferred | read-only |
| `historicalbasis` | text (BBCode) |  | verified, kind inferred | read, write |
| `literature` | text (BBCode) |  | verified, kind inferred | read, write |
| `spread` | text (BBCode) |  | verified, kind inferred | read, write |
| `summary` | text (BBCode) |  | verified, kind inferred | read, write |
| `telling` | text (BBCode) |  | verified, kind inferred | read, write |
| `variations` | text (BBCode) |  | verified, kind inferred | read, write |

## organization

Organization template (nations, guilds, families, religions…). Probed: unknown fields are refused.

Quirk: `type` needs an internal type ID; a type name is silently ignored.

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `agricultureAndIndustry` | text (BBCode) |  | verified | read, write |
| `alternativeNames` | string |  | verified | read, write |
| `assets` | text (BBCode) |  | verified | read, write |
| `capital` | ref | article | verified | read, write |
| `children` | refs | article | verified | read-only |
| `childrenArticles` | refs | article | verified | read-only |
| `cosmology` | text (BBCode) |  | verified | read, write |
| `culture` | text (BBCode) |  | verified | read, write |
| `currency` | text (BBCode) |  | verified | read, write |
| `dateOfDissolutionDate` | object |  | verified, kind inferred | read-only |
| `dateOfFoundingDate` | object |  | verified, kind inferred | read-only |
| `deities` | refs | article | verified | read, write |
| `demographics` | text (BBCode) |  | verified | read, write |
| `demonym` | string |  | verified | read, write |
| `disbandment` | text (BBCode) |  | verified | read, write |
| `dissolutionDate` | string |  | verified | read, write |
| `divinepowers` | text (BBCode) |  | verified | read, write |
| `divines` | refs | article | verified | read-only |
| `economicsystem` | text (BBCode) |  | verified | read, write |
| `education` | text (BBCode) |  | verified | read, write |
| `ethics` | text (BBCode) |  | verified | read, write |
| `ethnicities` | refs | article | verified | read, write |
| `executive` | text (BBCode) |  | verified | read, write |
| `exports` | text (BBCode) |  | verified | read, write |
| `familyleader` | ref | article | verified | read, write |
| `familymembers` | refs | article | verified | read-only |
| `flag` | ref | image | verified | read, write |
| `foreignrelations` | text (BBCode) |  | verified | read, write |
| `formation` | ref | article | verified | read, write |
| `founders` | refs | article | verified | read, write |
| `foundingDate` | string |  | verified | read, write |
| `gazetteer` | text (BBCode) |  | verified | read, write |
| `geographicLocation` | ref | article | verified | read, write |
| `governmentsystem` | text (BBCode) |  | verified | read, write |
| `headofgovernment` | ref | article | verified | read, write |
| `headofstate` | ref | article | verified | read, write |
| `imports` | text (BBCode) |  | verified | read, write |
| `infrastructure` | text (BBCode) |  | verified | read, write |
| `intrigue` | text (BBCode) |  | verified | read, write |
| `judicial` | text (BBCode) |  | verified | read, write |
| `languages` | refs | article | verified | read, write |
| `laws` | text (BBCode) |  | verified | read, write |
| `leader` | ref | article | verified | read, write |
| `leadertitle` | ref | article | verified | read, write |
| `legislative` | text (BBCode) |  | verified | read, write |
| `locations` | refs | article | verified | read-only |
| `military` | text (BBCode) |  | verified | read, write |
| `motto` | string |  | verified | read, write |
| `mythos` | text (BBCode) |  | verified | read, write |
| `neighbors` | refs | article | verified | read, write |
| `organizationranks` | refs | article | verified | read-only |
| `origins` | text (BBCode) |  | verified | read, write |
| `otherpeople` | refs | article | verified | read, write |
| `parent` | ref | article | verified | read, write |
| `people` | refs | article | verified | read, write |
| `permeatedOrganizations` | refs | article | verified | read-only |
| `powerstructure` | text (BBCode) |  | verified | read, write |
| `predecessors` | refs | article | verified | read, write |
| `priesthood` | text (BBCode) |  | verified | read, write |
| `publicAgenda` | text (BBCode) |  | verified | read, write |
| `relatedSpecies` | refs | article | verified | read, write |
| `religion` | text (BBCode) |  | verified | read, write |
| `rulingorganization` | ref | article | verified | read, write |
| `sects` | text (BBCode) |  | verified | read, write |
| `showDiplomacy` | boolean |  | verified | read, write |
| `statereligion` | ref | article | verified | read, write |
| `structure` | text (BBCode) |  | verified | read, write |
| `successors` | refs | article | verified | read, write |
| `technology` | text (BBCode) |  | verified | read, write |
| `tenets` | text (BBCode) |  | verified | read, write |
| `territory` | text (BBCode) |  | verified | read, write |
| `tradeAndTransport` | text (BBCode) |  | verified | read, write |
| `trainingLevel` | text (BBCode) |  | verified | read, write |
| `type` | ref | internal ID | verified | read, write |
| `veterancy` | text (BBCode) |  | verified | read, write |
| `worship` | text (BBCode) |  | verified | read, write |

## person

Person (character) template. Probed: unknown fields are refused.

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `achievements` | text (BBCode) |  | verified | read, write |
| `age` | string |  | verified | read, write |
| `artifacts` | text (BBCode) |  | verified | read, write |
| `birthplace` | text (BBCode) |  | verified | read, write |
| `bodyFeatures` | text (BBCode) |  | verified | read, write |
| `character` | text (BBCode) |  | verified, kind inferred | read, write |
| `characterPrototype` | string |  | verified | read, write |
| `church` | ref | article | verified | read, write |
| `circumstancesBirth` | text (BBCode) |  | verified | read, write |
| `circumstancesDeath` | text (BBCode) |  | verified | read, write |
| `classification` | string |  | verified | read, write |
| `clothing` | text (BBCode) |  | verified | read, write |
| `codes` | text (BBCode) |  | verified | read, write |
| `currentLocation` | ref | article | verified | read, write |
| `currentRanks` | refs | article | verified | read-only |
| `currentstatus` | string |  | verified | read, write |
| `datasheet` | ref | block | verified, kind inferred | read, write |
| `dateOfBirthDate` | object |  | verified, kind inferred | read-only |
| `dateOfDeathDate` | object |  | verified, kind inferred | read-only |
| `deathplace` | text (BBCode) |  | verified | read, write |
| `deity` | text (BBCode) |  | verified | read, write |
| `dob` | string |  | verified | read, write |
| `dobDisplay` | string |  | verified | read, write |
| `dod` | string |  | verified | read, write |
| `dodDisplay` | string |  | verified | read, write |
| `domains` | text (BBCode) |  | verified | read, write |
| `education` | text (BBCode) |  | verified | read, write |
| `employment` | text (BBCode) |  | verified | read, write |
| `ethnicity` | ref | article | verified | read, write |
| `eyes` | string |  | verified | read, write |
| `facialFeatures` | text (BBCode) |  | verified | read, write |
| `failures` | text (BBCode) |  | verified | read, write |
| `families` | refs | article | verified | read-only |
| `family` | text (BBCode) |  | verified | read, write |
| `familyorganization` | ref | article | verified | read, write |
| `firstHeldRanks` | refs | article | verified | read-only |
| `firstname` | string |  | verified | read, write |
| `gender` | string |  | verified | read, write |
| `genderidentity` | string |  | verified | read, write |
| `ggmbiography` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmcompetence` | integer |  | verified, kind inferred | read, write |
| `ggmcoolness` | integer |  | verified, kind inferred | read, write |
| `ggmdescangry` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmdescbody` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmdescemotional` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmdescfacial` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmdeschappy` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmdescsad` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmdescsight` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmdescsmell` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmdescsound` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmdescspeech` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmdesctouch` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmdesire` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmequipment` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmfear` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmgoal` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmgoaladditional` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmjob` | string |  | verified, kind inferred | read, write |
| `ggmlikeability` | integer |  | verified, kind inferred | read, write |
| `ggmproactivity` | integer |  | verified, kind inferred | read, write |
| `ggmquirk` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmsubtype` | string |  | verified, kind inferred | read, write |
| `ggmtitle` | string |  | verified, kind inferred | read, write |
| `ggmtype` | string |  | verified, kind inferred | read, write |
| `ggmuse` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmwhyfollowing` | text (BBCode) |  | verified, kind inferred | read, write |
| `goals` | text (BBCode) |  | verified | read, write |
| `hair` | string |  | verified | read, write |
| `height` | string |  | verified | read, write |
| `hobbies` | text (BBCode) |  | verified | read, write |
| `holidays` | text (BBCode) |  | verified | read, write |
| `holysymbols` | text (BBCode) |  | verified | read, write |
| `honorific` | string |  | verified | read, write |
| `hygiene` | text (BBCode) |  | verified | read, write |
| `identifyingCharacteristics` | text (BBCode) |  | verified | read, write |
| `intellectualCharacteristics` | text (BBCode) |  | verified | read, write |
| `items` | text (BBCode) |  | verified | read, write |
| `languages` | text (BBCode) |  | verified | read, write |
| `lastname` | string |  | verified | read, write |
| `likesDislikes` | text (BBCode) |  | verified | read, write |
| `maidenname` | string |  | verified | read, write |
| `mannerisms` | text (BBCode) |  | verified | read, write |
| `mentalTraumas` | text (BBCode) |  | verified | read, write |
| `middlename` | string |  | verified | read, write |
| `morality` | text (BBCode) |  | verified | read, write |
| `motivation` | text (BBCode) |  | verified | read, write |
| `nickname` | string |  | verified | read, write |
| `organization` | ref | article | verified | read, write |
| `organizations` | refs | article | verified | read, write |
| `otherethnicities` | refs | article | verified | read-only |
| `parentAdopting1` | ref | article | verified, kind inferred | read, write |
| `parentAdopting2` | ref | article | verified, kind inferred | read, write |
| `parentBiological1` | ref | article | verified, kind inferred | read, write |
| `parentBiological2` | ref | article | verified, kind inferred | read, write |
| `parentSurrogate` | ref | article | verified, kind inferred | read, write |
| `pastRanks` | refs | article | verified | read-only |
| `perceptionPhysical` | text (BBCode) |  | verified, kind inferred | read, write |
| `physique` | text (BBCode) |  | verified | read, write |
| `portrait` | ref | image | verified | read, write |
| `presentation` | text (BBCode) |  | verified | read, write |
| `pronouns` | string |  | verified | read, write |
| `proses` | refs | article | verified | read-only |
| `quirksPersonality` | text (BBCode) |  | verified | read, write |
| `quirksPhysical` | text (BBCode) |  | verified | read, write |
| `quotes` | text (BBCode) |  | verified | read, write |
| `realm` | ref | article | verified | read, write |
| `reign` | text (BBCode) |  | verified | read, write |
| `relatedorganizations` | refs | article | verified | read-only |
| `relations` | text (BBCode) |  | verified | read, write |
| `religion` | text (BBCode) |  | verified | read, write |
| `religions` | refs | article | verified | read-only |
| `representationLegacy` | text (BBCode) |  | verified | read, write |
| `residence` | text (BBCode) |  | verified | read, write |
| `rpgAlignment` | string |  | verified | read, write |
| `savviesIneptitudes` | text (BBCode) |  | verified | read, write |
| `sex` | string |  | verified | read, write |
| `sexuality` | string |  | verified | read, write |
| `skin` | string |  | verified | read, write |
| `socialAptitude` | text (BBCode) |  | verified | read, write |
| `specialAbilities` | text (BBCode) |  | verified | read, write |
| `species` | ref | article | verified | read, write |
| `speciesDisplay` | string |  | verified, kind inferred | read, write |
| `speech` | text (BBCode) |  | verified | read, write |
| `suffix` | string |  | verified | read, write |
| `taboos` | text (BBCode) |  | verified | read, write |
| `tenets` | text (BBCode) |  | verified | read, write |
| `titles` | text (BBCode) |  | verified | read, write |
| `vehicle` | ref | article | verified | read, write |
| `vices` | text (BBCode) |  | verified | read, write |
| `virtues` | text (BBCode) |  | verified | read, write |
| `wealth` | text (BBCode) |  | verified | read, write |
| `weight` | string |  | verified | read, write |

## plot

Plot template. Probed: unknown fields are refused.

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `adversaries` | text (BBCode) |  | verified, kind inferred | read, write |
| `allies` | text (BBCode) |  | verified, kind inferred | read, write |
| `climax` | text (BBCode) |  | verified, kind inferred | read, write |
| `competitors` | text (BBCode) |  | verified, kind inferred | read, write |
| `completionDate` | string |  | verified, kind inferred | read, write |
| `conflict` | text (BBCode) |  | verified, kind inferred | read, write |
| `crueltricks` | text (BBCode) |  | verified, kind inferred | read, write |
| `dateOfCompletionDate` | object |  | verified, kind inferred | read-only |
| `encounters` | text (BBCode) |  | verified, kind inferred | read, write |
| `exposition` | text (BBCode) |  | verified, kind inferred | read, write |
| `fallingaction` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventure1enemy` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventure1goal` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventure1situation` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventure2attempt` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventure2setup` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventure3false` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventure3showdown` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventureadversarytype` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventurechanges` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventurecoolness` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventureexpectation` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventurefocustype` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventurelearnings` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventurenames` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventureobjective` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventureopening` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventuresenses` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventuretheme` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventuretype` | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmtype` | text (BBCode) |  | verified, kind inferred | read, write |
| `goals` | text (BBCode) |  | verified, kind inferred | read, write |
| `hooks` | text (BBCode) |  | verified, kind inferred | read, write |
| `locations` | text (BBCode) |  | verified, kind inferred | read, write |
| `moralquandaries` | text (BBCode) |  | verified, kind inferred | read, write |
| `neutrals` | text (BBCode) |  | verified, kind inferred | read, write |
| `parent` | ref | article | verified, kind inferred | read, write |
| `pastevents` | text (BBCode) |  | verified, kind inferred | read, write |
| `protagonists` | text (BBCode) |  | verified, kind inferred | read, write |
| `redherrings` | text (BBCode) |  | verified, kind inferred | read, write |
| `resolution` | text (BBCode) |  | verified, kind inferred | read, write |
| `risingaction` | text (BBCode) |  | verified, kind inferred | read, write |
| `scenes` | text (BBCode) |  | verified, kind inferred | read, write |
| `stakes` | text (BBCode) |  | verified, kind inferred | read, write |
| `themes` | text (BBCode) |  | verified, kind inferred | read, write |
| `threats` | text (BBCode) |  | verified, kind inferred | read, write |
| `type` | string |  | verified, kind inferred | read-only |

## profession

Profession template. Probed: unknown fields are refused.

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `alternativeNames` | text (BBCode) |  | verified, kind inferred | read, write |
| `benefits` | text (BBCode) |  | verified, kind inferred | read, write |
| `demand` | text (BBCode) |  | verified, kind inferred | read, write |
| `demographics` | text (BBCode) |  | verified, kind inferred | read, write |
| `hazards` | text (BBCode) |  | verified, kind inferred | read, write |
| `legality` | text (BBCode) |  | verified, kind inferred | read, write |
| `materials` | text (BBCode) |  | verified, kind inferred | read, write |
| `pay` | text (BBCode) |  | verified, kind inferred | read, write |
| `purpose` | text (BBCode) |  | verified, kind inferred | read, write |
| `qualifications` | text (BBCode) |  | verified, kind inferred | read, write |
| `services` | text (BBCode) |  | verified, kind inferred | read, write |
| `socialStatus` | text (BBCode) |  | verified, kind inferred | read, write |
| `structure` | text (BBCode) |  | verified, kind inferred | read, write |
| `tools` | text (BBCode) |  | verified, kind inferred | read, write |
| `type` | string |  | verified, kind inferred | read-only |
| `workplace` | text (BBCode) |  | verified, kind inferred | read, write |

## prose

Prose template. Probed: unknown fields are refused.

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `people` | refs | article | verified | read-only |
| `prose` | text (BBCode) |  | verified, kind inferred | read, write |
| `sidenotes` | text (BBCode) |  | verified, kind inferred | read, write |

## rank

Rank (title) template. Probed: unknown fields are refused.

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `alternativeTitle` | string |  | verified | read, write |
| `appointment` | text (BBCode) |  | verified | read, write |
| `authoritySource` | text (BBCode) |  | verified | read, write |
| `benefits` | text (BBCode) |  | verified | read, write |
| `children` | refs | article | verified | read-only |
| `culturalSignificance` | text (BBCode) |  | verified | read, write |
| `currentHolders` | refs | article | verified | read, write |
| `duties` | text (BBCode) |  | verified | read, write |
| `equatesTo` | text (BBCode) |  | verified | read, write |
| `equipment` | text (BBCode) |  | verified | read, write |
| `firstholder` | ref | article | verified | read, write |
| `formofaddress` | string |  | verified | read, write |
| `heraldry` | text (BBCode) |  | verified, kind inferred | read, write |
| `heredity` | text (BBCode) |  | verified, kind inferred | read, write |
| `leaders` | refs | article | verified | read, write |
| `lengthOfTerm` | string |  | verified | read, write |
| `notableHolders` | text (BBCode) |  | verified | read, write |
| `parent` | ref | article | verified | read, write |
| `pastHolders` | refs | article | verified | read, write |
| `portrait` | ref | image | verified | read, write |
| `qualifications` | text (BBCode) |  | verified | read, write |
| `rankCreation` | text (BBCode) |  | verified | read, write |
| `rankStatus` | string |  | verified | read, write |
| `relatedlocations` | refs | article | verified | read, write |
| `relatedorganizations` | refs | article | verified | read, write |
| `removal` | text (BBCode) |  | verified | read, write |
| `requirements` | text (BBCode) |  | verified | read, write |
| `responsibilities` | text (BBCode) |  | verified | read, write |
| `type` | string |  | verified | read, write |
| `weight` | integer |  | verified | read, write |

## ritual

Ritual template (the editor calls it Tradition). Probed: unknown fields are refused.

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `components` | text (BBCode) |  | verified, kind inferred | read, write |
| `execution` | text (BBCode) |  | verified, kind inferred | read, write |
| `location` | text (BBCode) |  | verified, kind inferred | read, write |
| `observance` | text (BBCode) |  | verified, kind inferred | read, write |
| `participants` | text (BBCode) |  | verified, kind inferred | read, write |

## settlement

Settlement template. Probed: unknown fields are refused.

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `alterations` | text (BBCode) |  | verified, kind inferred | read, write |
| `alternativename` | string |  | verified, kind inferred | read, write |
| `architecture` | text (BBCode) |  | verified, kind inferred | read, write |
| `areaSize` | string |  | verified, kind inferred | read, write |
| `assets` | text (BBCode) |  | verified, kind inferred | read, write |
| `children` | refs | article | verified | read, write |
| `claimedCapitals` | refs | article | verified | read-only |
| `climate` | text (BBCode) |  | verified, kind inferred | read, write |
| `constructed` | string |  | verified, kind inferred | read, write |
| `contents` | text (BBCode) |  | verified, kind inferred | read, write |
| `dateOfConstructionDate` | object |  | verified, kind inferred | read-only |
| `dateOfRuinDate` | object |  | verified, kind inferred | read-only |
| `defences` | text (BBCode) |  | verified, kind inferred | read, write |
| `demographics` | text (BBCode) |  | verified, kind inferred | read, write |
| `demonym` | string |  | verified, kind inferred | read, write |
| `denizens` | text (BBCode) |  | verified, kind inferred | read, write |
| `design` | text (BBCode) |  | verified, kind inferred | read, write |
| `district` | text (BBCode) |  | verified, kind inferred | read, write |
| `ecosystem` | text (BBCode) |  | verified, kind inferred | read, write |
| `ecosystemCycles` | text (BBCode) |  | verified, kind inferred | read, write |
| `effects` | text (BBCode) |  | verified, kind inferred | read, write |
| `entries` | text (BBCode) |  | verified, kind inferred | read, write |
| `florafauna` | text (BBCode) |  | verified, kind inferred | read, write |
| `geography` | text (BBCode) |  | verified, kind inferred | read, write |
| `government` | text (BBCode) |  | verified, kind inferred | read, write |
| `guilds` | text (BBCode) |  | verified, kind inferred | read, write |
| `hazards` | text (BBCode) |  | verified, kind inferred | read, write |
| `includedOrganizations` | refs | article | unverified, kind inferred | read-only |
| `industry` | text (BBCode) |  | verified, kind inferred | read, write |
| `infrastructure` | text (BBCode) |  | verified, kind inferred | read, write |
| `localizedPhenomena` | text (BBCode) |  | verified, kind inferred | read, write |
| `locationTemplateType` | string |  | verified, kind inferred | read, write |
| `naturalresources` | text (BBCode) |  | verified, kind inferred | read, write |
| `organization` | ref | article | verified | read, write |
| `parent` | ref | article | verified | read, write |
| `people` | refs | article | verified | read-only |
| `person` | ref | article | verified, kind inferred | read, write |
| `pointOfInterest` | text (BBCode) |  | verified, kind inferred | read, write |
| `population` | string |  | verified, kind inferred | read, write |
| `portrait` | ref | image | verified | read, write |
| `properties` | text (BBCode) |  | verified, kind inferred | read, write |
| `purpose` | text (BBCode) |  | verified, kind inferred | read, write |
| `rank` | ref | article | verified, kind inferred | read, write |
| `ruined` | string |  | verified, kind inferred | read, write |
| `sensory` | text (BBCode) |  | verified, kind inferred | read, write |
| `tourism` | text (BBCode) |  | verified, kind inferred | read, write |
| `type` | ref | internal ID | verified | read, write |
| `valuables` | text (BBCode) |  | verified, kind inferred | read, write |
| `vehicle` | ref | article | verified, kind inferred | read, write |

## species

Species template. Probed: unknown fields are refused.

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `anatomy` | text (BBCode) |  | verified, kind inferred | read, write |
| `ancenstry` | text (BBCode) |  | verified, kind inferred | read, write |
| `averageHeight` | text (BBCode) |  | verified, kind inferred | read, write |
| `averageIntelligence` | text (BBCode) |  | verified, kind inferred | read, write |
| `averageLength` | text (BBCode) |  | verified, kind inferred | read, write |
| `averagePhysique` | text (BBCode) |  | verified, kind inferred | read, write |
| `averageWeight` | text (BBCode) |  | verified, kind inferred | read, write |
| `beautyIdeals` | text (BBCode) |  | verified, kind inferred | read, write |
| `behaviour` | text (BBCode) |  | verified, kind inferred | read, write |
| `biocycle` | text (BBCode) |  | verified, kind inferred | read, write |
| `conservation` | text (BBCode) |  | verified, kind inferred | read, write |
| `courtshipIdeals` | text (BBCode) |  | verified, kind inferred | read, write |
| `culture` | text (BBCode) |  | verified, kind inferred | read, write |
| `customs` | text (BBCode) |  | verified, kind inferred | read, write |
| `datasheet` | ref | block | verified, kind inferred | read, write |
| `diet` | text (BBCode) |  | verified, kind inferred | read, write |
| `discoverer` | text (BBCode) |  | verified, kind inferred | read, write |
| `domestication` | text (BBCode) |  | verified, kind inferred | read, write |
| `dresscode` | text (BBCode) |  | verified, kind inferred | read, write |
| `ecology` | text (BBCode) |  | verified, kind inferred | read, write |
| `etiquette` | text (BBCode) |  | verified, kind inferred | read, write |
| `facialCharacteristics` | text (BBCode) |  | verified, kind inferred | read, write |
| `firstnamesFemale` | text (BBCode) |  | verified, kind inferred | read, write |
| `firstnamesMale` | text (BBCode) |  | verified, kind inferred | read, write |
| `genderIdeals` | text (BBCode) |  | verified, kind inferred | read, write |
| `genetics` | text (BBCode) |  | verified, kind inferred | read, write |
| `geographicalOrigin` | text (BBCode) |  | verified, kind inferred | read, write |
| `growthrate` | text (BBCode) |  | verified, kind inferred | read, write |
| `historicalFigures` | text (BBCode) |  | verified, kind inferred | read, write |
| `interspeciesRelations` | text (BBCode) |  | verified, kind inferred | read, write |
| `isExtinct` | boolean |  | verified, kind inferred | read, write |
| `isIntelligent` | boolean |  | verified, kind inferred | read, write |
| `isSentient` | boolean |  | verified, kind inferred | read, write |
| `languages` | text (BBCode) |  | verified, kind inferred | read, write |
| `lastnames` | text (BBCode) |  | verified, kind inferred | read, write |
| `lifespan` | text (BBCode) |  | verified, kind inferred | read, write |
| `majorOrganizations` | text (BBCode) |  | verified, kind inferred | read, write |
| `majorReligions` | text (BBCode) |  | verified, kind inferred | read, write |
| `mythsAndLegends` | text (BBCode) |  | verified, kind inferred | read, write |
| `namingTraditions` | text (BBCode) |  | verified, kind inferred | read, write |
| `people` | refs | article | verified | read-only |
| `perception` | text (BBCode) |  | verified, kind inferred | read, write |
| `portrait` | ref | image | verified, kind inferred | read, write |
| `relatedOrganizations` | refs | article | verified | read-only |
| `relationshipsIdeals` | text (BBCode) |  | verified, kind inferred | read, write |
| `skinHairColor` | text (BBCode) |  | verified, kind inferred | read, write |
| `socialstructure` | text (BBCode) |  | verified, kind inferred | read, write |
| `symbiotic` | text (BBCode) |  | verified, kind inferred | read, write |
| `taboos` | text (BBCode) |  | verified, kind inferred | read, write |
| `technologicalLevel` | text (BBCode) |  | verified, kind inferred | read, write |
| `traits` | text (BBCode) |  | verified, kind inferred | read, write |
| `trinominal` | text (BBCode) |  | verified, kind inferred | read, write |
| `uses` | text (BBCode) |  | verified, kind inferred | read, write |

## spell

Spell template. Probed: unknown fields are refused.

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `castingtime` | text (BBCode) |  | verified, kind inferred | read, write |
| `deity` | text (BBCode) |  | verified, kind inferred | read, write |
| `discipline` | text (BBCode) |  | verified, kind inferred | read, write |
| `discovery` | text (BBCode) |  | verified, kind inferred | read, write |
| `duration` | text (BBCode) |  | verified, kind inferred | read, write |
| `effect` | text (BBCode) |  | verified, kind inferred | read, write |
| `element` | text (BBCode) |  | verified, kind inferred | read, write |
| `gestures` | text (BBCode) |  | verified, kind inferred | read, write |
| `level` | text (BBCode) |  | verified, kind inferred | read, write |
| `manifestation` | text (BBCode) |  | verified, kind inferred | read, write |
| `material` | text (BBCode) |  | verified, kind inferred | read, write |
| `restrictions` | text (BBCode) |  | verified, kind inferred | read, write |
| `school` | text (BBCode) |  | verified, kind inferred | read, write |
| `sideeffects` | text (BBCode) |  | verified, kind inferred | read, write |
| `source` | text (BBCode) |  | verified, kind inferred | read, write |
| `spellrange` | text (BBCode) |  | verified, kind inferred | read, write |

## technology

Technology template. Probed: unknown fields are refused.

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `access` | text (BBCode) |  | verified, kind inferred | read, write |
| `complexity` | text (BBCode) |  | verified, kind inferred | read, write |
| `discovery` | text (BBCode) |  | verified, kind inferred | read, write |
| `inventor` | text (BBCode) |  | verified, kind inferred | read, write |
| `manufacturing` | text (BBCode) |  | verified, kind inferred | read, write |
| `socialImpact` | text (BBCode) |  | verified, kind inferred | read, write |
| `utility` | text (BBCode) |  | verified, kind inferred | read, write |

## vehicle

Vehicle template. Probed: unknown fields are refused.

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `armament` | text (BBCode) |  | verified, kind inferred | read, write |
| `beam` | text (BBCode) |  | verified, kind inferred | read, write |
| `cargocapacity` | text (BBCode) |  | verified, kind inferred | read, write |
| `class` | text (BBCode) |  | verified, kind inferred | read, write |
| `communication` | text (BBCode) |  | verified, kind inferred | read, write |
| `compliment` | text (BBCode) |  | verified, kind inferred | read, write |
| `crew` | refs | article | verified | read-only |
| `datasheet` | ref | block | verified, kind inferred | read, write |
| `dateOfCreationDate` | object |  | verified, kind inferred | read-only |
| `dateOfDecommissionDate` | object |  | verified, kind inferred | read-only |
| `dateOfDestructionDate` | object |  | verified, kind inferred | read-only |
| `defenses` | text (BBCode) |  | verified, kind inferred | read, write |
| `designation` | text (BBCode) |  | verified, kind inferred | read, write |
| `hangar` | text (BBCode) |  | verified, kind inferred | read, write |
| `height` | text (BBCode) |  | verified, kind inferred | read, write |
| `length` | text (BBCode) |  | verified, kind inferred | read, write |
| `manufacturer` | text (BBCode) |  | verified, kind inferred | read, write |
| `motto` | text (BBCode) |  | verified, kind inferred | read, write |
| `nickname` | text (BBCode) |  | verified, kind inferred | read, write |
| `organization` | text (BBCode) |  | verified, kind inferred | read, write |
| `owner` | text (BBCode) |  | verified, kind inferred | read, write |
| `parent` | ref | article | verified, kind inferred | read, write |
| `portrait` | ref | image | verified, kind inferred | read, write |
| `power` | text (BBCode) |  | verified, kind inferred | read, write |
| `price` | text (BBCode) |  | verified, kind inferred | read, write |
| `propulsion` | text (BBCode) |  | verified, kind inferred | read, write |
| `rarity` | text (BBCode) |  | verified, kind inferred | read, write |
| `sensors` | text (BBCode) |  | verified, kind inferred | read, write |
| `speed` | text (BBCode) |  | verified, kind inferred | read, write |
| `systems` | text (BBCode) |  | verified, kind inferred | read, write |
| `vehicleCreationDate` | string |  | verified, kind inferred | read, write |
| `vehicleDecommissionDate` | string |  | verified, kind inferred | read, write |
| `vehicleDestructionDate` | string |  | verified, kind inferred | read, write |
| `vehicleLocation` | text (BBCode) |  | verified, kind inferred | read, write |
| `weight` | text (BBCode) |  | verified, kind inferred | read, write |
