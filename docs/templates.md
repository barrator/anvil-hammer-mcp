# Article templates

Generated from the registry (`src/registry/`) by `npm run docs:templates`. Do not edit by hand: a test fails when this file is out of date.

Every article has the generic fields below; each template adds its own. **Label** is the name the World Anvil editor shows for the field, where the template probe saw it. **verified** means a live test saw the field in a real World Anvil response at granularity 2 (in the test world, or in a second world read without writing); **kind inferred** means the kind comes from the name or the spec and no real value confirmed it yet. Probed templates refuse unknown fields in `wa_create_article` and `wa_update_article`; other templates accept them with a warning.

Templates: condition (20 fields), document (24 fields), ethnicity (37 fields), formation (26 fields), item (28 fields), landmark (50 fields), language (21 fields), law (3 fields), location (62 fields), material (39 fields), militaryconflict (21 fields), myth (20 fields), organization (89 fields), person (148 fields), plot (51 fields), profession (24 fields), prose (4 fields), rank (32 fields), ritual (8 fields), settlement (52 fields), species (61 fields), spell (17 fields), technology (14 fields), vehicle (41 fields).

## Generic article fields

| Field | Label | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- | --- |
| `allowComments` |  | boolean |  | unverified, kind inferred | read-only |
| `allowContentCopy` |  | boolean |  | unverified, kind inferred | read-only |
| `articleMetadata` |  | string |  | unverified, kind inferred | read-only |
| `articleNext` |  | ref | article | unverified, kind inferred | read-only |
| `articleParent` |  | ref | article | verified | read, write |
| `articlePrevious` |  | ref | article | unverified, kind inferred | read-only |
| `author` |  | ref | user | verified | read-only |
| `authornotes` | Author Notes | text (BBCode) |  | verified | read, write |
| `badge` |  | string |  | unverified, kind inferred | read-only |
| `block` |  | ref | block | unverified, kind inferred | read-only |
| `category` |  | ref | category | verified | read, write |
| `commentPlaceholder` |  | string |  | unverified, kind inferred | read-only |
| `communityUpdate` |  | boolean |  | unverified, kind inferred | read-only |
| `content` |  | text (BBCode) |  | verified | read, write |
| `cover` |  | ref | image | verified | read, write |
| `coverIsMap` |  | boolean |  | unverified, kind inferred | read-only |
| `coverSource` |  | string |  | unverified, kind inferred | read-only |
| `creationDate` |  | date |  | verified | read-only |
| `credits` |  | text (BBCode) |  | verified | read, write |
| `cssClasses` |  | string |  | unverified, kind inferred | read-only |
| `customArticleTemplate` |  | string |  | unverified, kind inferred | read-only |
| `displayAuthor` |  | boolean |  | unverified, kind inferred | read-only |
| `displayChildrenUnder` |  | boolean |  | unverified, kind inferred | read-only |
| `displayCss` |  | string |  | unverified, kind inferred | read-only |
| `displaySheet` |  | boolean |  | unverified, kind inferred | read-only |
| `displaySidebar` |  | boolean |  | unverified, kind inferred | read-only |
| `displayTitle` |  | boolean |  | unverified, kind inferred | read-only |
| `editor` |  | string |  | unverified, kind inferred | read-only |
| `editURL` |  | string |  | verified | read-only |
| `entityClass` |  | string |  | verified | read-only |
| `excerpt` |  | string |  | verified | read, write |
| `folderId` |  | string |  | verified | read, write |
| `footnotes` | Footnotes | text (BBCode) |  | verified | read, write |
| `fullfooter` | Full Width Footer | text (BBCode) |  | verified | read, write |
| `gallery` |  | string |  | unverified, kind inferred | read-only |
| `histories` |  | refs | history | unverified | read, write |
| `history` | History | text (BBCode) |  | verified | read, write |
| `icon` |  | string |  | verified | read, write |
| `id` |  | string |  | verified | read-only |
| `isAdultContent` |  | boolean |  | unverified, kind inferred | read-only |
| `isDraft` |  | boolean |  | verified | read, write |
| `isEditable` |  | boolean |  | verified | read-only |
| `isEmphasized` |  | boolean |  | unverified, kind inferred | read-only |
| `isFeaturedArticle` |  | boolean |  | unverified, kind inferred | read-only |
| `isLocked` |  | boolean |  | unverified, kind inferred | read-only |
| `isWip` |  | boolean |  | verified | read, write |
| `likes` |  | integer |  | unverified, kind inferred | read-only |
| `metaDescription` |  | string |  | unverified, kind inferred | read-only |
| `metaTitle` |  | string |  | unverified, kind inferred | read-only |
| `notificationDate` |  | date |  | unverified, kind inferred | read-only |
| `orgchart` |  | string |  | unverified, kind inferred | read-only |
| `passcodecta` |  | string |  | unverified, kind inferred | read-only |
| `position` |  | integer |  | verified | read, write |
| `prompt` |  | string |  | unverified, kind inferred | read-only |
| `pronunciation` |  | string |  | verified | read, write |
| `publicationDate` |  | date |  | verified | read, write |
| `scrapbook` |  | text (BBCode) |  | verified | read, write |
| `secrets` |  | refs | secret | unverified | read, write |
| `seeded` |  | string |  | unverified, kind inferred | read-only |
| `showInToc` |  | boolean |  | unverified, kind inferred | read-only |
| `showSeeded` |  | boolean |  | unverified, kind inferred | read-only |
| `sidebarcontent` |  | text (BBCode) |  | verified | read, write |
| `sidebarcontentbottom` | Sidebar Bottom | text (BBCode) |  | verified | read, write |
| `sidepanelcontent` | Sidebar Panel Bottom | text (BBCode) |  | verified | read, write |
| `sidepanelcontenttop` | Sidebar Panel Top | text (BBCode) |  | verified | read, write |
| `slug` |  | string |  | verified | read-only |
| `snippet` |  | string |  | unverified, kind inferred | read-only |
| `state` |  | string |  | verified | read, write |
| `subheading` |  | string |  | verified | read, write |
| `subscribergroups` |  | refs | subscribergroup | verified | read, write |
| `tags` |  | string |  | verified | read, write |
| `templateType` |  | string |  | verified | read, write |
| `timeline` |  | ref | timeline | unverified, kind inferred | read-only |
| `title` |  | string |  | verified | read, write |
| `updateDate` |  | date |  | verified | read-only |
| `url` |  | string |  | verified | read-only |
| `userMetadata` |  | object |  | unverified, kind inferred | read-only |
| `views` |  | integer |  | unverified, kind inferred | read-only |
| `webhookUpdate` |  | boolean |  | unverified, kind inferred | read-only |
| `wordcount` |  | integer |  | verified | read-only |
| `world` |  | ref | world | verified | read, write |

## condition

Condition template (diseases, curses…). Probed: unknown fields are refused.

| Field | Label | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- | --- |
| `affectedgroups` | Affected Groups | text (BBCode) |  | verified | read, write |
| `causes` | Cause | text (BBCode) |  | verified | read, write |
| `children` |  | refs | article | unverified, kind inferred | read-only |
| `compounds` |  | refs | article | unverified, kind inferred | read-only |
| `cycle` |  | string |  | verified | read, write |
| `epidimiology` | Epidemiology | text (BBCode) |  | verified | read, write |
| `hosts` | Hosts and Carriers | text (BBCode) |  | verified | read, write |
| `origin` |  | string |  | verified | read, write |
| `parent` |  | ref | article | verified | read, write |
| `people` |  | refs | article | unverified, kind inferred | read-only |
| `prevention` | Prevention | text (BBCode) |  | verified | read, write |
| `prognosis` | Prognosis | text (BBCode) |  | verified | read, write |
| `rarity` |  | string |  | verified | read, write |
| `reception` | Cultural Reception | text (BBCode) |  | verified | read, write |
| `sequela` | Sequela | text (BBCode) |  | verified | read, write |
| `species` |  | refs | article | unverified, kind inferred | read-only |
| `symptoms` | Symptoms | text (BBCode) |  | verified | read, write |
| `transmissionvectors` | Transmission / Vectors | text (BBCode) |  | verified | read, write |
| `treatment` | Treatment | text (BBCode) |  | verified | read, write |
| `type` |  | string |  | verified | read, write |

## document

Document template. Probed: unknown fields are refused.

| Field | Label | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- | --- |
| `authoringDate` | Authoring Date | string |  | verified | read, write |
| `background` | Background | text (BBCode) |  | verified | read, write |
| `caveats` | Caveats | text (BBCode) |  | verified | read, write |
| `clauses` | Clauses | text (BBCode) |  | verified | read, write |
| `contents` | Contents | text (BBCode) |  | verified | read, write |
| `dateOfAuthoringDate` |  | date |  | unverified, kind inferred | read-only |
| `dateOfExpirationDate` |  | date |  | unverified, kind inferred | read-only |
| `dateOfRatificationDate` |  | date |  | unverified, kind inferred | read-only |
| `documentauthors` |  | refs | article | unverified, kind inferred | read-only |
| `expirationDate` | Expiration Date | string |  | verified | read, write |
| `legacy` | Legacy | text (BBCode) |  | verified | read, write |
| `legality` | Legal Status | text (BBCode) |  | verified | read, write |
| `medium` |  | string |  | verified | read, write |
| `myth` |  | ref | article | verified | read, write |
| `publicity` | Publication Status | text (BBCode) |  | verified | read, write |
| `publicreaction` | Public Reaction | text (BBCode) |  | verified | read, write |
| `purpose` | Purpose | text (BBCode) |  | verified | read, write |
| `ratificationDate` | Ratification Date | string |  | verified | read, write |
| `relatedlocation` |  | ref | article | verified | read, write |
| `signatorycharacters` |  | refs | article | unverified, kind inferred | read-only |
| `signatoryorganizations` |  | refs | article | unverified, kind inferred | read-only |
| `term` | Term | text (BBCode) |  | verified | read, write |
| `textreferences` | References | text (BBCode) |  | verified | read, write |
| `type` |  | string |  | verified | read, write |

## ethnicity

Ethnicity template (the editor's "Culture / ethnicity"). Probed: unknown fields are refused.

| Field | Label | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- | --- |
| `art` | Art & Architecture | text (BBCode) |  | verified | read, write |
| `beautyIdeals` | Beauty Ideals | text (BBCode) |  | verified | read, write |
| `birthrights` | Birth/Baptismal Rites | text (BBCode) |  | verified | read, write |
| `children` |  | refs | article | unverified, kind inferred | read-only |
| `comingofagerights` | Coming of Age Rites | text (BBCode) |  | verified | read, write |
| `courtshipIdeals` | Courtship Ideals | text (BBCode) |  | verified | read, write |
| `culture` | Culture & Cultural Heritage | text (BBCode) |  | verified | read, write |
| `customs` | Common Customs & Observed Traditions | text (BBCode) |  | verified | read, write |
| `dresscode` | Common Dress Code | text (BBCode) |  | verified | read, write |
| `etiquette` | Common Etiquette | text (BBCode) |  | verified | read, write |
| `familynames` | Family Names | text (BBCode) |  | verified | read, write |
| `femalenames` | Feminine Names | text (BBCode) |  | verified | read, write |
| `foodsAndCuisine` | Foods & Cuisine | text (BBCode) |  | verified | read, write |
| `funeraryCustoms` | Funerary & Memorial Customs | text (BBCode) |  | verified | read, write |
| `genderIdeals` | Gender Ideals | text (BBCode) |  | verified | read, write |
| `historicalFigures` | Major Historical Figures | text (BBCode) |  | verified | read, write |
| `items` |  | refs | article | unverified, kind inferred | read-only |
| `languages` | Major language groups and dialects | text (BBCode) |  | verified | read, write |
| `locations` |  | refs | article | unverified, kind inferred | read-only |
| `majorOrganizations` | Major Organizations | text (BBCode) |  | verified | read, write |
| `majorReligions` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `malenames` | Masculine Names | text (BBCode) |  | verified | read, write |
| `myths` |  | refs | article | unverified, kind inferred | read-only |
| `mythsAndLegends` | Common Myths & Legends | text (BBCode) |  | verified | read, write |
| `organizations` |  | refs | article | unverified, kind inferred | read-only |
| `othernames` | Other Names | text (BBCode) |  | verified | read, write |
| `parents` |  | refs | article | unverified, kind inferred | read-only |
| `people` |  | refs | article | unverified, kind inferred | read-only |
| `persons` |  | refs | article | unverified, kind inferred | read-only |
| `portrait` |  | ref | image | verified | read, write |
| `relatedlanguages` |  | refs | article | unverified, kind inferred | read-only |
| `relationshipsIdeals` | Relationship Ideals | text (BBCode) |  | verified | read, write |
| `sharedValues` | Shared Customary Codes & Values | text (BBCode) |  | verified | read, write |
| `species` |  | refs | article | unverified, kind inferred | read-only |
| `taboos` | Common Taboos | text (BBCode) |  | verified | read, write |
| `technologicalLevel` | Average Technological Levels | text (BBCode) |  | verified | read, write |
| `unisexnames` | Unisex Names | text (BBCode) |  | verified | read, write |

## formation

Military formation template. Probed: unknown fields are refused.

| Field | Label | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- | --- |
| `children` |  | refs | article | unverified, kind inferred | read-only |
| `dateOfDissolutionDate` |  | date |  | unverified, kind inferred | read-only |
| `dateOfFoundingDate` |  | date |  | unverified, kind inferred | read-only |
| `dissolutionDate` | Dissolution Date | string |  | verified | read, write |
| `equipment` | Equipment | text (BBCode) |  | verified | read, write |
| `flag` |  | ref | image | unverified, kind inferred | read-only |
| `foundingDate` | Founding Date | string |  | verified | read, write |
| `logistics` | Logistical Support | text (BBCode) |  | verified | read, write |
| `loyalties` | Historical Loyalties | text (BBCode) |  | verified | read, write |
| `manpower` | Manpower | text (BBCode) |  | verified | read, write |
| `parent` |  | ref | article | verified | read, write |
| `recruitment` | Recruitment | text (BBCode) |  | verified | read, write |
| `relatedorganizations` |  | refs | article | unverified, kind inferred | read-only |
| `relatedranks` |  | refs | article | unverified, kind inferred | read-only |
| `structure` | Command Structure | text (BBCode) |  | verified | read, write |
| `support` | Auxilia | text (BBCode) |  | verified | read, write |
| `tactics` | Tactics | text (BBCode) |  | verified | read, write |
| `training` | Training | text (BBCode) |  | verified | read, write |
| `trainingLevel` |  | string |  | verified | read, write |
| `type` |  | string |  | verified | read, write |
| `units` |  | refs | article | unverified, kind inferred | read-only |
| `upkeep` | Upkeep | text (BBCode) |  | verified | read, write |
| `vehicles` | Vehicles | text (BBCode) |  | verified | read, write |
| `vehiclesUsed` |  | refs | article | unverified, kind inferred | read-only |
| `veterancy` |  | string |  | verified | read, write |
| `weaponry` | Weaponry | text (BBCode) |  | verified | read, write |

## item

Item template. Probed: unknown fields are refused.

| Field | Label | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- | --- |
| `children` |  | refs | article | unverified, kind inferred | read-only |
| `condition` |  | ref | article | verified | read, write |
| `creator` |  | ref | article | verified | read, write |
| `currentHolder` |  | ref | article | verified | read, write |
| `currentLocation` |  | ref | article | verified | read, write |
| `datasheet` |  | ref | block | verified, kind inferred | read, write |
| `dateOfCreationDate` |  | date |  | unverified, kind inferred | read-only |
| `dateOfDestructionDate` |  | date |  | unverified, kind inferred | read-only |
| `dimensions` | Dimensions | string |  | verified | read, write |
| `ethnicities` |  | refs | article | unverified, kind inferred | read-only |
| `itemCreationDate` | Creation Date | string |  | verified | read, write |
| `itemDestructionDate` | Destruction Date | string |  | verified | read, write |
| `manufacturer` |  | ref | article | verified | read, write |
| `manufacturingProcess` | Manufacturing Process | text (BBCode) |  | verified | read, write |
| `materials` |  | refs | article | unverified, kind inferred | read-only |
| `mechanics` | Mechanics & Inner Workings | text (BBCode) |  | verified | read, write |
| `myths` |  | refs | article | unverified, kind inferred | read-only |
| `organization` |  | ref | article | verified | read, write |
| `parent` |  | ref | article | verified | read, write |
| `portrait` |  | ref | image | verified | read, write |
| `price` | Base Price | string |  | verified | read, write |
| `rarity` | Rarity | text (BBCode) |  | verified | read, write |
| `rawMaterials` | Materials & Components | text (BBCode) |  | verified | read, write |
| `significance` | Significance | text (BBCode) |  | verified | read, write |
| `technologies` |  | refs | article | unverified, kind inferred | read-only |
| `tooling` | Tooling | text (BBCode) |  | verified | read, write |
| `type` |  | ref | internal ID | verified | read, write |
| `weight` | Weight | string |  | verified | read, write |

## landmark

Landmark template (the editor's "Building"). Probed: unknown fields are refused.

| Field | Label | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- | --- |
| `additionalRulers` |  | refs | article | unverified, kind inferred | read-only |
| `alterations` | Alterations | text (BBCode) |  | verified | read, write |
| `alternativename` | Alternative Name(s) | string |  | verified | read, write |
| `architecture` | Architecture | text (BBCode) |  | verified | read, write |
| `areaSize` |  | string |  | verified, kind inferred | read, write |
| `assets` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `climate` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `connectedRooms` |  | refs | article | unverified, kind inferred | read-only |
| `constructed` | Founding Date | string |  | verified | read, write |
| `contenders` |  | refs | article | unverified, kind inferred | read-only |
| `contents` | Contents & Furnishings | text (BBCode) |  | verified | read, write |
| `dateOfConstructionDate` |  | date |  | unverified, kind inferred | read-only |
| `dateOfRuinDate` |  | date |  | unverified, kind inferred | read-only |
| `defences` | Defenses | text (BBCode) |  | verified | read, write |
| `demographics` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `demonym` |  | string |  | verified, kind inferred | read, write |
| `denizens` | Denizens | text (BBCode) |  | verified | read, write |
| `design` | Design | text (BBCode) |  | verified | read, write |
| `district` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ecosystem` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ecosystemCycles` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `effects` | Environment & Effects | text (BBCode) |  | verified | read, write |
| `entries` | Entries | text (BBCode) |  | verified | read, write |
| `florafauna` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `geography` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `government` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `guilds` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `hazards` | Hazards & Traps | text (BBCode) |  | verified | read, write |
| `industry` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `infrastructure` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `localizedPhenomena` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `locationTemplateType` |  | string |  | verified, kind inferred | read, write |
| `naturalresources` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `organization` |  | ref | article | verified | read, write |
| `parent` |  | ref | article | verified | read, write |
| `people` |  | refs | article | unverified, kind inferred | read-only |
| `person` |  | ref | article | verified | read, write |
| `pointOfInterest` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `population` |  | string |  | verified, kind inferred | read, write |
| `portrait` |  | ref | image | verified | read, write |
| `properties` | Special Properties | text (BBCode) |  | verified | read, write |
| `purpose` | Purpose / Function | text (BBCode) |  | verified | read, write |
| `rank` |  | ref | article | verified | read, write |
| `rooms` |  | refs | article | unverified, kind inferred | read-only |
| `ruined` | Date of Ruin | string |  | verified | read, write |
| `sensory` | Sensory & Appearance | text (BBCode) |  | verified | read, write |
| `tourism` | Tourism | text (BBCode) |  | verified | read, write |
| `type` |  | ref | internal ID | verified | read, write |
| `valuables` | Valuables | text (BBCode) |  | verified | read, write |
| `vehicle` |  | ref | article | verified | read, write |

## language

Language template. Probed: unknown fields are refused.

| Field | Label | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- | --- |
| `adjectiveOrder` | Adjective Order | text (BBCode) |  | verified | read, write |
| `alphabet` | Writing System | text (BBCode) |  | verified | read, write |
| `children` |  | refs | article | unverified, kind inferred | read-only |
| `dictionary` |  | ref |  | unverified, kind inferred | read-only |
| `ethnicities` |  | refs | article | unverified, kind inferred | read-only |
| `familynames` | Common Family Names | text (BBCode) |  | verified | read, write |
| `femalenames` | Common Female Names | text (BBCode) |  | verified | read, write |
| `geographicdistribution` | Geographic Distribution | text (BBCode) |  | verified | read, write |
| `malenames` | Common Male Names | text (BBCode) |  | verified | read, write |
| `morphology` | Morphology | text (BBCode) |  | verified | read, write |
| `organizations` |  | refs | article | unverified, kind inferred | read-only |
| `parents` |  | refs | article | unverified, kind inferred | read-only |
| `phonetics` | Phonetics | text (BBCode) |  | verified | read, write |
| `phonology` | Phonology | text (BBCode) |  | verified | read, write |
| `phrases` | Common Phrases | text (BBCode) |  | verified | read, write |
| `sentenceStructure` | Sentence Structure | text (BBCode) |  | verified | read, write |
| `structuralMarkers` | Structural Markers | text (BBCode) |  | verified | read, write |
| `syntax` | Syntax | text (BBCode) |  | verified | read, write |
| `tenses` | Tenses | text (BBCode) |  | verified | read, write |
| `unisexnames` | Common Unisex Names | text (BBCode) |  | verified | read, write |
| `vocabulary` | Vocabulary | text (BBCode) |  | verified | read, write |

## law

Law template (the editor's "Natural law"). Probed: unknown fields are refused.

| Field | Label | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- | --- |
| `lawtype` |  | string |  | verified | read, write |
| `localization` | Localization | text (BBCode) |  | verified | read, write |
| `manifestation` | Manifestation/Visualization | text (BBCode) |  | verified | read, write |

## location

Location template (the only template the spec documents). Probed in the E1 types run: settlement's fields without children. Probed: unknown fields are refused.

| Field | Label | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- | --- |
| `additionalRulers` |  | refs | article | unverified, kind inferred | read-only |
| `alterations` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `alternativename` | Alternative Name(s) | string |  | verified | read, write |
| `architecture` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `areaSize` |  | string |  | verified, kind inferred | read, write |
| `assets` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `children` |  | refs | article | unverified, kind inferred | read-only |
| `climate` | Climate | text (BBCode) |  | verified | read, write |
| `conflicts` |  | refs | article | unverified, kind inferred | read-only |
| `constructed` |  | string |  | verified, kind inferred | read, write |
| `contenders` |  | refs | article | unverified, kind inferred | read-only |
| `contents` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `dateOfConstructionDate` |  | date |  | unverified, kind inferred | read-only |
| `dateOfRuinDate` |  | date |  | unverified, kind inferred | read-only |
| `defences` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `demographics` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `demonym` |  | string |  | verified | read, write |
| `denizens` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `design` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `district` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `documents` |  | refs | article | unverified, kind inferred | read-only |
| `ecosystem` | Ecosystem | text (BBCode) |  | verified | read, write |
| `ecosystemCycles` | Ecosystem Cycles | text (BBCode) |  | verified | read, write |
| `effects` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `entries` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ethnicities` |  | refs | article | unverified, kind inferred | read-only |
| `florafauna` | Flora & Fauna | text (BBCode) |  | verified | read, write |
| `geography` | Geography | text (BBCode) |  | verified | read, write |
| `government` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `guilds` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `hazards` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `includedOrganizations` |  | refs | article | unverified, kind inferred | read-only |
| `industry` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `infrastructure` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `items` |  | refs | article | unverified, kind inferred | read-only |
| `localizedPhenomena` | Localized Phenomena | text (BBCode) |  | verified | read, write |
| `locationTemplateType` |  | string |  | verified, kind inferred | read, write |
| `materials` |  | refs | article | unverified, kind inferred | read-only |
| `myths` |  | refs | article | unverified, kind inferred | read-only |
| `naturalresources` | Natural Resources | text (BBCode) |  | verified | read, write |
| `organization` |  | ref | article | verified | read, write |
| `parent` |  | ref | article | verified | read, write |
| `people` |  | refs | article | unverified, kind inferred | read-only |
| `person` |  | ref | article | verified | read, write |
| `plots` |  | refs | article | unverified, kind inferred | read-only |
| `pointOfInterest` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `population` |  | string |  | verified | read, write |
| `portrait` |  | ref | image | verified | read, write |
| `professions` |  | refs | article | unverified, kind inferred | read-only |
| `properties` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `purpose` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `rank` |  | ref | article | verified | read, write |
| `ranks` |  | refs | article | unverified, kind inferred | read-only |
| `rituals` |  | refs | article | unverified, kind inferred | read-only |
| `ruined` |  | string |  | verified, kind inferred | read, write |
| `sensory` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `species` |  | refs | article | unverified, kind inferred | read-only |
| `tourism` | Tourism | text (BBCode) |  | verified | read, write |
| `type` |  | ref | internal ID | verified | read, write |
| `valuables` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `vehicle` |  | ref | article | verified, kind inferred | read, write |
| `vehiclesPresent` |  | refs | article | unverified, kind inferred | read-only |

## material

Material template. Probed: unknown fields are refused.

| Field | Label | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- | --- |
| `characteristics` | Physical Characteristics | text (BBCode) |  | verified | read, write |
| `colour` | Color | string |  | verified | read, write |
| `commonState` | Common Found State | string |  | verified | read, write |
| `compounds` | Compounds | text (BBCode) |  | verified | read, write |
| `density` | Density | string |  | verified | read, write |
| `discovery` | Discovery | text (BBCode) |  | verified | read, write |
| `elementAbbreviation` |  | string |  | verified | read, write |
| `elementNumber` |  | string |  | verified | read, write |
| `elementWeight` |  | string |  | verified | read, write |
| `environment` | Environmental Impact | text (BBCode) |  | verified | read, write |
| `expiry` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `freezingpoint` | Melting / Freezing Point | string |  | verified | read, write |
| `geo` | Geology/Geography | text (BBCode) |  | verified | read, write |
| `halflife` | Half Life/Deterioration/Expiration | text (BBCode) |  | verified | read, write |
| `hazards` | Hazards | text (BBCode) |  | verified | read, write |
| `items` |  | refs | article | unverified, kind inferred | read-only |
| `locations` |  | refs | article | unverified, kind inferred | read-only |
| `manufacturing` | Manufacturing/Products | text (BBCode) |  | verified | read, write |
| `market` | Trade & Market | text (BBCode) |  | verified | read, write |
| `meltingpoint` | Boiling / Condensation Point | string |  | verified | read, write |
| `odor` | Odor (Smell) | string |  | verified | read, write |
| `origin` | Origin | text (BBCode) |  | verified | read, write |
| `portrait` |  | ref | image | verified | read, write |
| `products` | Byproducts & Sideproducts | text (BBCode) |  | verified | read, write |
| `professions` |  | refs | article | unverified, kind inferred | read-only |
| `properties` | Properties | text (BBCode) |  | verified | read, write |
| `rarity` | Rarity | string |  | verified | read, write |
| `refinement` | Refinement | text (BBCode) |  | verified | read, write |
| `regulation` | Law & Regulation | text (BBCode) |  | verified | read, write |
| `reusability` | Reusability & Recycling | text (BBCode) |  | verified | read, write |
| `species` |  | refs | article | unverified, kind inferred | read-only |
| `storage` | Storage | text (BBCode) |  | verified | read, write |
| `taste` | Taste | string |  | verified | read, write |
| `technologies` |  | refs | article | unverified, kind inferred | read-only |
| `type` |  | string |  | verified | read, write |
| `useCommon` | Common Use | text (BBCode) |  | verified | read, write |
| `useCultural` | Cultural Significance and Usage | text (BBCode) |  | verified | read, write |
| `useIndustrial` | Industrial Use | text (BBCode) |  | verified | read, write |
| `value` | Value | string |  | verified | read, write |

## militaryconflict

Military conflict template (the editor's "Conflict"). Probed: unknown fields are refused.

| Field | Label | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- | --- |
| `aftermath` | Aftermath / Long-Term Effects | text (BBCode) |  | verified | read, write |
| `battlefield` | Battlefield | text (BBCode) |  | verified | read, write |
| `battlefieldtype` |  | string |  | verified | read, write |
| `belligerents` |  | refs |  | unverified, kind inferred | read-only |
| `children` |  | refs | article | unverified, kind inferred | read-only |
| `conditions` | Conditions | text (BBCode) |  | verified | read, write |
| `deployment` | Deployment | text (BBCode) |  | verified | read, write |
| `endDate` |  | date |  | unverified, kind inferred | read-only |
| `endingDate` | End Date | string |  | verified | read, write |
| `engagement` | Engagement | text (BBCode) |  | verified | read, write |
| `legacy` | Legacy | text (BBCode) |  | verified | read, write |
| `literature` | Literature | text (BBCode) |  | verified | read, write |
| `location` |  | ref | article | verified | read, write |
| `outcome` | Outcome / Short-Term Effects | text (BBCode) |  | verified | read, write |
| `parent` |  | ref | article | verified | read, write |
| `prelude` | Prelude | text (BBCode) |  | verified | read, write |
| `result` | Result | string |  | verified | read, write |
| `startDate` |  | date |  | unverified, kind inferred | read-only |
| `startingDate` | Start Date | string |  | verified | read, write |
| `technology` | Technology | text (BBCode) |  | verified | read, write |
| `type` |  | string |  | verified | read, write |

## myth

Myth template. Probed: unknown fields are refused.

| Field | Label | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- | --- |
| `art` | In Art | text (BBCode) |  | verified | read, write |
| `culturalreception` | Cultural Reception | text (BBCode) |  | verified | read, write |
| `dateofrecording` | Date of Recording | string |  | verified | read, write |
| `dateOfRecordingDate` |  | date |  | unverified, kind inferred | read-only |
| `dateofsetting` | Date of Setting | string |  | verified | read, write |
| `dateOfSettingDate` |  | date |  | unverified, kind inferred | read-only |
| `documents` |  | refs | article | unverified, kind inferred | read-only |
| `ethnicities` |  | refs | article | unverified, kind inferred | read-only |
| `historicalbasis` | Historical Basis | text (BBCode) |  | verified | read, write |
| `items` |  | refs | article | unverified, kind inferred | read-only |
| `literature` | In Literature | text (BBCode) |  | verified | read, write |
| `locations` |  | refs | article | unverified, kind inferred | read-only |
| `organizations` |  | refs | article | unverified, kind inferred | read-only |
| `people` |  | refs | article | unverified, kind inferred | read-only |
| `species` |  | refs | article | unverified, kind inferred | read-only |
| `spread` | Spread / Apocrypha | text (BBCode) |  | verified | read, write |
| `summary` | Summary | text (BBCode) |  | verified | read, write |
| `telling` |  | ref | article | verified | read, write |
| `variations` | Variations | text (BBCode) |  | verified | read, write |
| `vehicles` |  | refs | article | unverified, kind inferred | read-only |

## organization

Organization template (nations, guilds, families, religions…). Probed: unknown fields are refused.

Quirk: `type` needs an internal type ID; a type name is silently ignored.

| Field | Label | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- | --- |
| `agricultureAndIndustry` | Agriculture & Industry | text (BBCode) |  | verified | read, write |
| `alternativeNames` | Alternative Names | string |  | verified | read, write |
| `assets` | Assets | text (BBCode) |  | verified | read, write |
| `belligerents` |  | refs |  | unverified, kind inferred | read-only |
| `capital` |  | ref | article | verified | read, write |
| `children` |  | refs | article | unverified, kind inferred | read-only |
| `childrenArticles` |  | refs | article | unverified, kind inferred | read-only |
| `contestedlocations` |  | refs | article | unverified, kind inferred | read-only |
| `cosmology` | Cosmology | text (BBCode) |  | verified | read, write |
| `culture` | Culture | text (BBCode) |  | verified | read, write |
| `currency` | Official Currency | text (BBCode) |  | verified | read, write |
| `dateOfDissolutionDate` |  | date |  | unverified, kind inferred | read-only |
| `dateOfFoundingDate` |  | date |  | unverified, kind inferred | read-only |
| `deities` |  | refs | article | unverified, kind inferred | read-only |
| `demographics` | Demography & Population | text (BBCode) |  | verified | read, write |
| `demonym` | Demonym | string |  | verified | read, write |
| `disbandment` | Disbandment | text (BBCode) |  | verified | read, write |
| `dissolutionDate` | Dissolution Date | string |  | verified | read, write |
| `divinepowers` | Granted Divine Powers | text (BBCode) |  | verified | read, write |
| `divines` |  | refs | article | unverified, kind inferred | read-only |
| `economicsystem` |  | string |  | verified | read, write |
| `education` | Education | text (BBCode) |  | verified | read, write |
| `ethics` | Ethics | text (BBCode) |  | verified | read, write |
| `ethnicities` |  | refs | article | unverified, kind inferred | read-only |
| `executive` | Executive Body | text (BBCode) |  | verified | read, write |
| `exports` | Exports | text (BBCode) |  | verified | read, write |
| `familyleader` |  | ref | article | verified | read, write |
| `familymembers` |  | refs | article | unverified, kind inferred | read-only |
| `flag` |  | ref | image | verified | read, write |
| `foreignrelations` | Foreign Relations | text (BBCode) |  | verified | read, write |
| `formation` |  | ref | article | verified | read, write |
| `founders` |  | refs | article | unverified, kind inferred | read-only |
| `foundingDate` | Founding Date | string |  | verified | read, write |
| `gazetteer` | Gazetteer | text (BBCode) |  | verified | read, write |
| `geographicLocation` |  | ref | article | verified | read, write |
| `governmentsystem` |  | string |  | verified | read, write |
| `headofgovernment` |  | ref | article | verified | read, write |
| `headofstate` |  | ref | article | verified | read, write |
| `imports` | Imports | text (BBCode) |  | verified | read, write |
| `infrastructure` | Infrastructure | text (BBCode) |  | verified | read, write |
| `intrigue` | Political Intrigue & Influence | text (BBCode) |  | verified | read, write |
| `items` |  | refs | article | unverified, kind inferred | read-only |
| `judicial` | Judicial Body | text (BBCode) |  | verified | read, write |
| `languages` |  | refs | article | unverified, kind inferred | read-only |
| `laws` | Laws | text (BBCode) |  | verified | read, write |
| `leader` |  | ref | article | verified | read, write |
| `leadertitle` |  | ref | article | verified | read, write |
| `legislative` | Legislative Body | text (BBCode) |  | verified | read, write |
| `locations` |  | refs | article | unverified, kind inferred | read-only |
| `manufactureditems` |  | refs | article | unverified, kind inferred | read-only |
| `manufacturedvehicles` |  | refs | article | unverified, kind inferred | read-only |
| `military` | Military | text (BBCode) |  | verified | read, write |
| `motto` | Motto / Slogan / Axiom | string |  | verified | read, write |
| `mythos` | Mythology | text (BBCode) |  | verified | read, write |
| `myths` |  | refs | article | unverified, kind inferred | read-only |
| `neighbors` |  | refs | article | unverified, kind inferred | read-only |
| `organizationformations` |  | refs | article | unverified, kind inferred | read-only |
| `organizationranks` |  | refs | article | unverified, kind inferred | read-only |
| `origins` | Origins | text (BBCode) |  | verified | read, write |
| `otherpeople` |  | refs | article | unverified, kind inferred | read-only |
| `parent` |  | ref | article | verified | read, write |
| `people` |  | refs | article | verified | read, write |
| `permeatedOrganizations` |  | refs | article | unverified, kind inferred | read-only |
| `plots` |  | refs | article | unverified, kind inferred | read-only |
| `powerstructure` |  | string |  | verified | read, write |
| `predecessors` |  | refs | article | unverified, kind inferred | read-only |
| `priesthood` | Priesthood | text (BBCode) |  | verified | read, write |
| `professions` |  | refs | article | unverified, kind inferred | read-only |
| `publicAgenda` | Public Agenda | text (BBCode) |  | verified | read, write |
| `relatedSpecies` |  | refs | article | unverified, kind inferred | read-only |
| `religion` | Religion | text (BBCode) |  | verified | read, write |
| `rulingorganization` |  | ref | article | verified | read, write |
| `sects` | Sects | text (BBCode) |  | verified | read, write |
| `showDiplomacy` |  | boolean |  | verified | read, write |
| `signeddocuments` |  | refs | article | unverified, kind inferred | read-only |
| `spells` |  | refs | article | unverified, kind inferred | read-only |
| `statereligion` |  | ref | article | verified | read, write |
| `structure` | Structure | text (BBCode) |  | verified | read, write |
| `successors` |  | refs | article | unverified, kind inferred | read-only |
| `technology` | Technological and Scientific Level | text (BBCode) |  | verified | read, write |
| `tenets` | Tenets of Faith | text (BBCode) |  | verified | read, write |
| `territory` | Territory | text (BBCode) |  | verified | read, write |
| `tradeAndTransport` | Trade & Transport | text (BBCode) |  | verified | read, write |
| `traditions` |  | refs | article | unverified, kind inferred | read-only |
| `trainingLevel` |  | string |  | verified | read, write |
| `type` |  | ref | internal ID | verified | read, write |
| `vehicles` |  | refs | article | unverified, kind inferred | read-only |
| `veterancy` |  | string |  | verified | read, write |
| `worship` | Worship | text (BBCode) |  | verified | read, write |

## person

Person (character) template. Probed: unknown fields are refused.

| Field | Label | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- | --- |
| `achievements` | Accomplishments & Achievements | text (BBCode) |  | verified | read, write |
| `age` |  | string |  | verified | read, write |
| `artifacts` | Artifacts | text (BBCode) |  | verified | read, write |
| `belligerents` |  | refs |  | unverified, kind inferred | read-only |
| `birthplace` | Place of Birth | string |  | verified | read, write |
| `bodyFeatures` | Body Features | text (BBCode) |  | verified | read, write |
| `character` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `characterPrototype` | Character Prototype | text (BBCode) |  | verified | read, write |
| `church` |  | ref | article | verified | read, write |
| `circumstancesBirth` | Circumstances of Birth | string |  | verified | read, write |
| `circumstancesDeath` | Circumstances of Death | string |  | verified | read, write |
| `classification` | Classification | string |  | verified | read, write |
| `clothing` | Apparel & Accessories | text (BBCode) |  | verified | read, write |
| `codes` | Holy Books Codes | text (BBCode) |  | verified | read, write |
| `conditions` |  | refs | article | unverified, kind inferred | read-only |
| `createditems` |  | refs | article | unverified, kind inferred | read-only |
| `currentLocation` |  | ref | article | verified | read, write |
| `currentRanks` |  | refs | article | unverified, kind inferred | read-only |
| `currentstatus` | Current Status | string |  | verified | read, write |
| `datasheet` |  | ref | block | verified, kind inferred | read, write |
| `dateOfBirthDate` |  | date |  | unverified, kind inferred | read-only |
| `dateOfDeathDate` |  | date |  | unverified, kind inferred | read-only |
| `deathplace` | Place of Death | string |  | verified | read, write |
| `deity` | Religious Belief/Deity | string |  | verified | read, write |
| `dob` |  | string |  | verified | read, write |
| `dobDisplay` |  | string |  | verified | read, write |
| `documentsauthored` |  | refs | article | unverified, kind inferred | read-only |
| `documentssigned` |  | refs | article | unverified, kind inferred | read-only |
| `dod` |  | string |  | verified | read, write |
| `dodDisplay` |  | string |  | verified | read, write |
| `domains` | Divine Domain | text (BBCode) |  | verified | read, write |
| `education` | Education | text (BBCode) |  | verified | read, write |
| `employment` | Employment | text (BBCode) |  | verified | read, write |
| `ethnicity` |  | ref | article | verified | read, write |
| `eyes` | Eyes | string |  | verified | read, write |
| `facialFeatures` | Facial Features | text (BBCode) |  | verified | read, write |
| `failures` | Failures & Embarrassments | text (BBCode) |  | verified | read, write |
| `families` |  | refs | article | unverified, kind inferred | read-only |
| `family` | Family Ties | text (BBCode) |  | verified | read, write |
| `familyorganization` |  | ref | article | verified | read, write |
| `firstHeldRanks` |  | refs | article | unverified, kind inferred | read-only |
| `firstname` | Given Name | string |  | verified | read, write |
| `foundedLocations` |  | refs | article | unverified, kind inferred | read-only |
| `gender` | Gender | string |  | verified | read, write |
| `genderidentity` | Gender Identity | text (BBCode) |  | verified | read, write |
| `ggmbiography` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmcompetence` |  | integer |  | verified, kind inferred | read, write |
| `ggmcoolness` |  | integer |  | verified, kind inferred | read, write |
| `ggmdescangry` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmdescbody` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmdescemotional` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmdescfacial` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmdeschappy` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmdescsad` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmdescsight` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmdescsmell` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmdescsound` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmdescspeech` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmdesctouch` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmdesire` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmequipment` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmfear` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmgoal` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmgoaladditional` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmjob` |  | string |  | verified, kind inferred | read, write |
| `ggmlikeability` |  | integer |  | verified, kind inferred | read, write |
| `ggmproactivity` |  | integer |  | verified, kind inferred | read, write |
| `ggmquirk` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmsubtype` |  | string |  | verified, kind inferred | read, write |
| `ggmtitle` |  | string |  | verified, kind inferred | read, write |
| `ggmtype` |  | string |  | verified, kind inferred | read, write |
| `ggmuse` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmwhyfollowing` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `goals` | Divine Goals | text (BBCode) |  | verified | read, write |
| `hair` | Hair | string |  | verified | read, write |
| `height` | Height | string |  | verified | read, write |
| `heldItems` |  | refs | article | unverified, kind inferred | read-only |
| `hideRelationshipsSection` |  | boolean |  | unverified, kind inferred | read-only |
| `hobbies` | Pets & Hobbies | text (BBCode) |  | verified | read, write |
| `holidays` | Holidays | text (BBCode) |  | verified | read, write |
| `holysymbols` | Divine Symbols Sigils | text (BBCode) |  | verified | read, write |
| `honorific` | Honorific Title | string |  | verified | read, write |
| `hygiene` | Hygiene | text (BBCode) |  | verified | read, write |
| `identifyingCharacteristics` | Identifying Characteristics | text (BBCode) |  | verified | read, write |
| `intellectualCharacteristics` | Intellectual Characteristics | text (BBCode) |  | verified | read, write |
| `items` | Specialized Equipment | text (BBCode) |  | verified | read, write |
| `languages` | Known Languages | text (BBCode) |  | verified | read, write |
| `lastname` | Family Name | string |  | verified | read, write |
| `likesDislikes` | Likes & Dislikes | text (BBCode) |  | verified | read, write |
| `locations` |  | refs | article | unverified, kind inferred | read-only |
| `maidenname` | Maiden Name | string |  | verified | read, write |
| `mannerisms` | Mannerisms | text (BBCode) |  | verified | read, write |
| `mentalTraumas` | Mental Trauma | text (BBCode) |  | verified | read, write |
| `middlename` | Middle Name | string |  | verified | read, write |
| `morality` | Morality & Philosophy | text (BBCode) |  | verified | read, write |
| `motivation` | Motivation | text (BBCode) |  | verified | read, write |
| `myths` |  | refs | article | unverified, kind inferred | read-only |
| `nickname` |  | string |  | verified | read, write |
| `organization` |  | ref | article | verified | read, write |
| `organizations` |  | refs | article | verified | read, write |
| `otherethnicities` |  | refs | article | unverified, kind inferred | read-only |
| `parentAdopting1` |  | ref | article | verified, kind inferred | read, write |
| `parentAdopting2` |  | ref | article | verified, kind inferred | read, write |
| `parentBiological1` |  | ref | article | verified | read, write |
| `parentBiological2` |  | ref | article | verified | read, write |
| `parentSurrogate` |  | ref | article | verified, kind inferred | read, write |
| `pastRanks` |  | refs | article | unverified, kind inferred | read-only |
| `perceptionPhysical` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `physique` | General Physical Condition | text (BBCode) |  | verified | read, write |
| `plots` |  | refs | article | unverified, kind inferred | read-only |
| `portrait` |  | ref | image | verified | read, write |
| `presentation` | Presentation | string |  | verified | read, write |
| `professions` |  | refs | article | unverified, kind inferred | read-only |
| `pronouns` | Pronouns | string |  | verified | read, write |
| `proses` |  | refs | article | unverified, kind inferred | read-only |
| `quirksPersonality` | Tics & Quirks | text (BBCode) |  | verified | read, write |
| `quirksPhysical` | Physical Quirks | text (BBCode) |  | verified | read, write |
| `quotes` | Famous Quotes & Catchphrases | text (BBCode) |  | verified | read, write |
| `realm` |  | ref | article | verified | read, write |
| `reign` | Reign | text (BBCode) |  | verified | read, write |
| `relatedorganizations` |  | refs | article | unverified, kind inferred | read-only |
| `relations` | Contacts, Relations & Other Affiliations | text (BBCode) |  | verified | read, write |
| `religion` | Religious Beliefs | text (BBCode) |  | verified | read, write |
| `religions` |  | refs | article | unverified, kind inferred | read-only |
| `representationLegacy` | Representation & Legacy | text (BBCode) |  | verified | read, write |
| `residence` | Current Residence | string |  | verified | read, write |
| `rpgAlignment` | Alignment (Roleplaying) | string |  | verified | read, write |
| `ruledLocations` |  | refs | article | unverified, kind inferred | read-only |
| `savviesIneptitudes` | Savvies & Ineptitudes | text (BBCode) |  | verified | read, write |
| `sex` | Sex | string |  | verified | read, write |
| `sexuality` | Sexuality | text (BBCode) |  | verified | read, write |
| `showFamilyTree` |  | boolean |  | unverified, kind inferred | read-only |
| `skin` | Skin/Feathers/Fur Pigmentation | string |  | verified | read, write |
| `socialAptitude` | Social Aptitude | text (BBCode) |  | verified | read, write |
| `specialAbilities` | Special Abilities | text (BBCode) |  | verified | read, write |
| `species` |  | ref | article | verified | read, write |
| `speciesDisplay` |  | string |  | verified, kind inferred | read, write |
| `speech` | Speech | text (BBCode) |  | verified | read, write |
| `suffix` | Suffix | string |  | verified | read, write |
| `taboos` | Taboos | text (BBCode) |  | verified | read, write |
| `tenets` | Tenets of Faith | text (BBCode) |  | verified | read, write |
| `titles` | Titles | text (BBCode) |  | verified | read, write |
| `vehicle` |  | ref | article | verified | read, write |
| `vehicles` |  | refs | article | unverified, kind inferred | read-only |
| `vices` | Vices & Flaws | text (BBCode) |  | verified | read, write |
| `virtues` | Virtues & Perks | text (BBCode) |  | verified | read, write |
| `wealth` | Wealth | text (BBCode) |  | verified | read, write |
| `weight` | Weight | string |  | verified | read, write |

## plot

Plot template. Probed: unknown fields are refused.

| Field | Label | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- | --- |
| `adversaries` | Adversaries | text (BBCode) |  | verified | read, write |
| `allies` | Allies | text (BBCode) |  | verified | read, write |
| `children` |  | refs | article | unverified, kind inferred | read-only |
| `climax` | Climax | text (BBCode) |  | verified | read, write |
| `competitors` | Competitors | text (BBCode) |  | verified | read, write |
| `completionDate` | Completion Date | string |  | verified | read, write |
| `conflict` | Conflict | text (BBCode) |  | verified | read, write |
| `crueltricks` | Cruel Tricks | text (BBCode) |  | verified | read, write |
| `dateOfCompletionDate` |  | date |  | unverified, kind inferred | read-only |
| `encounters` | Encounters | text (BBCode) |  | verified | read, write |
| `exposition` | Exposition | text (BBCode) |  | verified | read, write |
| `fallingaction` | Falling Action | text (BBCode) |  | verified | read, write |
| `ggmadventure1enemy` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventure1goal` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventure1situation` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventure2attempt` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventure2setup` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventure3false` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventure3showdown` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventureadversarytype` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventurechanges` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventurecoolness` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventureexpectation` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventurefocustype` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventurelearnings` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventurenames` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventureobjective` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventureopening` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventuresenses` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventuretheme` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmadventuretype` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ggmtype` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `goals` | Goals | text (BBCode) |  | verified | read, write |
| `hooks` | Hooks | text (BBCode) |  | verified | read, write |
| `locations` | Locations | text (BBCode) |  | verified | read, write |
| `moralquandaries` | Moral Quandaries | text (BBCode) |  | verified | read, write |
| `neutrals` | Neutrals | text (BBCode) |  | verified | read, write |
| `parent` |  | ref | article | verified | read, write |
| `pastevents` | Past Events / Histories | text (BBCode) |  | verified | read, write |
| `protagonists` | Protagonists | text (BBCode) |  | verified | read, write |
| `redherrings` | Red Herrings | text (BBCode) |  | verified | read, write |
| `relatedlocations` |  | refs | article | unverified, kind inferred | read-only |
| `relatedorganizations` |  | refs | article | unverified, kind inferred | read-only |
| `relatedpeople` |  | refs | article | unverified, kind inferred | read-only |
| `resolution` | Resolution | text (BBCode) |  | verified | read, write |
| `risingaction` | Rising Action | text (BBCode) |  | verified | read, write |
| `scenes` | Sub-structures (Scenes) | text (BBCode) |  | verified | read, write |
| `stakes` | Stakes | text (BBCode) |  | verified | read, write |
| `themes` | Themes | text (BBCode) |  | verified | read, write |
| `threats` | Threats | text (BBCode) |  | verified | read, write |
| `type` | Plot/Story Type | string |  | verified | read, write |

## profession

Profession template. Probed: unknown fields are refused.

| Field | Label | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- | --- |
| `alternativeNames` | Alternative Names | string |  | verified | read, write |
| `benefits` | Benefits | text (BBCode) |  | verified | read, write |
| `demand` | Demand | string |  | verified | read, write |
| `demographics` | Demographics | text (BBCode) |  | verified | read, write |
| `hazards` | Hazards | text (BBCode) |  | verified | read, write |
| `holders` |  | refs | article | unverified, kind inferred | read-only |
| `legality` | Legality | text (BBCode) |  | verified | read, write |
| `materials` | Materials | text (BBCode) |  | verified | read, write |
| `pay` | Payment & Reimbursement | text (BBCode) |  | verified | read, write |
| `purpose` | Purpose / Function | text (BBCode) |  | verified | read, write |
| `qualifications` | Qualifications | text (BBCode) |  | verified | read, write |
| `rawmaterials` |  | refs | article | unverified, kind inferred | read-only |
| `relatedlocations` |  | refs | article | unverified, kind inferred | read-only |
| `relatedorganizations` |  | refs | article | unverified, kind inferred | read-only |
| `relatedprofessions` |  | refs | article | unverified, kind inferred | read-only |
| `relatedranks` |  | refs | article | unverified, kind inferred | read-only |
| `relatedtechnologies` |  | refs | article | unverified, kind inferred | read-only |
| `relatedvehicles` |  | refs | article | unverified, kind inferred | read-only |
| `services` | Provided Services | text (BBCode) |  | verified | read, write |
| `socialStatus` | Social Status | text (BBCode) |  | verified | read, write |
| `structure` | Career Progression | text (BBCode) |  | verified | read, write |
| `tools` | Tools | text (BBCode) |  | verified | read, write |
| `type` |  | string |  | verified | read, write |
| `workplace` | Workplace | text (BBCode) |  | verified | read, write |

## prose

Prose template. Probed: unknown fields are refused.

| Field | Label | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- | --- |
| `myths` |  | refs | article | unverified, kind inferred | read-only |
| `people` |  | refs | article | unverified, kind inferred | read-only |
| `prose` |  | text (BBCode) |  | verified | read, write |
| `sidenotes` | Commentary | text (BBCode) |  | verified | read, write |

## rank

Rank (title) template. Probed: unknown fields are refused.

| Field | Label | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- | --- |
| `alternativeTitle` | Alternative Names | string |  | verified | read, write |
| `appointment` | Appointment | text (BBCode) |  | verified | read, write |
| `authoritySource` | Source of Authority | string |  | verified | read, write |
| `benefits` | Benefits | text (BBCode) |  | verified | read, write |
| `children` |  | refs | article | unverified, kind inferred | read-only |
| `culturalSignificance` | Cultural Significance | text (BBCode) |  | verified | read, write |
| `currentHolders` |  | refs | article | unverified, kind inferred | read-only |
| `duties` | Duties | text (BBCode) |  | verified | read, write |
| `equatesTo` | Equates To | text (BBCode) |  | verified | read, write |
| `equipment` | Accoutrements & Equipment | text (BBCode) |  | verified | read, write |
| `firstholder` |  | ref | article | verified | read, write |
| `formofaddress` | Form of Address | string |  | verified | read, write |
| `heraldry` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `heredity` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `leaders` |  | refs | article | verified | read, write |
| `lengthOfTerm` | Length of Term | string |  | verified | read, write |
| `notableHolders` | Notable Holders | text (BBCode) |  | verified | read, write |
| `parent` |  | ref | article | verified | read, write |
| `pastHolders` |  | refs | article | unverified, kind inferred | read-only |
| `portrait` |  | ref | image | verified | read, write |
| `professions` |  | refs | article | unverified, kind inferred | read-only |
| `qualifications` | Qualifications | text (BBCode) |  | verified | read, write |
| `rankCreation` | Creation | string |  | verified | read, write |
| `rankformations` |  | refs | article | unverified, kind inferred | read-only |
| `rankStatus` | Status | string |  | verified | read, write |
| `relatedlocations` |  | refs | article | unverified, kind inferred | read-only |
| `relatedorganizations` |  | refs | article | unverified, kind inferred | read-only |
| `removal` | Removal or Dismissal | text (BBCode) |  | verified | read, write |
| `requirements` | Requirements | text (BBCode) |  | verified | read, write |
| `responsibilities` | Responsibilities | text (BBCode) |  | verified | read, write |
| `type` |  | string |  | verified | read, write |
| `weight` |  | integer |  | verified | read, write |

## ritual

Ritual (tradition) template. Probed: unknown fields are refused.

| Field | Label | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- | --- |
| `components` | Components and Tools | text (BBCode) |  | verified | read, write |
| `ethnicities` |  | refs | article | unverified, kind inferred | read-only |
| `execution` | Execution | text (BBCode) |  | verified | read, write |
| `importantLocations` |  | refs | article | unverified, kind inferred | read-only |
| `location` |  | ref | article | verified | read, write |
| `observance` | Observance | text (BBCode) |  | verified | read, write |
| `organizations` |  | refs | article | unverified, kind inferred | read-only |
| `participants` | Participants & Key Roles | text (BBCode) |  | verified | read, write |

## settlement

Settlement template. Probed: unknown fields are refused.

| Field | Label | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- | --- |
| `additionalRulers` |  | refs | article | unverified, kind inferred | read-only |
| `alterations` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `alternativename` |  | string |  | verified, kind inferred | read, write |
| `architecture` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `areaSize` |  | string |  | verified, kind inferred | read, write |
| `assets` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `children` |  | refs | article | verified | read, write |
| `claimedCapitals` |  | refs | article | unverified, kind inferred | read-only |
| `climate` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `constructed` |  | string |  | verified, kind inferred | read, write |
| `contents` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `dateOfConstructionDate` |  | date |  | unverified, kind inferred | read-only |
| `dateOfRuinDate` |  | date |  | unverified, kind inferred | read-only |
| `defences` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `demographics` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `demonym` |  | string |  | verified, kind inferred | read, write |
| `denizens` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `design` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `district` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ecosystem` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `ecosystemCycles` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `effects` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `entries` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `florafauna` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `founders` |  | refs | article | unverified, kind inferred | read-only |
| `geography` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `government` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `guilds` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `hazards` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `importantTraditions` |  | refs | article | unverified, kind inferred | read-only |
| `includedOrganizations` |  | refs | article | unverified, kind inferred | read-only |
| `industry` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `infrastructure` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `localizedPhenomena` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `locationTemplateType` |  | string |  | verified, kind inferred | read, write |
| `naturalresources` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `organization` |  | ref | article | verified | read, write |
| `parent` |  | ref | article | verified | read, write |
| `people` |  | refs | article | unverified, kind inferred | read-only |
| `person` |  | ref | article | verified, kind inferred | read, write |
| `pointOfInterest` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `population` |  | string |  | verified, kind inferred | read, write |
| `portrait` |  | ref | image | verified | read, write |
| `properties` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `purpose` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `rank` |  | ref | article | verified, kind inferred | read, write |
| `ruined` |  | string |  | verified, kind inferred | read, write |
| `sensory` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `tourism` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `type` |  | ref | internal ID | verified | read, write |
| `valuables` |  | text (BBCode) |  | verified, kind inferred | read, write |
| `vehicle` |  | ref | article | verified, kind inferred | read, write |

## species

Species template. Probed: unknown fields are refused.

| Field | Label | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- | --- |
| `anatomy` | Anatomy | text (BBCode) |  | verified | read, write |
| `ancenstry` | Origin / Ancestry | string |  | verified | read, write |
| `averageHeight` | Average Height | string |  | verified | read, write |
| `averageIntelligence` | Average Intelligence | text (BBCode) |  | verified | read, write |
| `averageLength` | Average Length | string |  | verified | read, write |
| `averagePhysique` | Average Physique | string |  | verified | read, write |
| `averageWeight` | Average Weight | string |  | verified | read, write |
| `beautyIdeals` | Beauty Ideals | text (BBCode) |  | verified | read, write |
| `behaviour` | Behavior | text (BBCode) |  | verified | read, write |
| `biocycle` | Biological Cycle | text (BBCode) |  | verified | read, write |
| `children` |  | refs | article | unverified, kind inferred | read-only |
| `conditions` |  | refs | article | unverified, kind inferred | read-only |
| `conservation` | Conservation Status | string |  | verified | read, write |
| `courtshipIdeals` | Courtship Ideals | text (BBCode) |  | verified | read, write |
| `culture` | Culture & Cultural Heritage | text (BBCode) |  | verified | read, write |
| `customs` | Common Customs, Traditions and Rituals | text (BBCode) |  | verified | read, write |
| `datasheet` |  | ref | block | unverified, kind inferred | read-only |
| `diet` | Dietary Needs & Habits | text (BBCode) |  | verified | read, write |
| `discoverer` |  | ref | article | verified | read, write |
| `domestication` | Domestication | text (BBCode) |  | verified | read, write |
| `dresscode` | Common Dress Code | text (BBCode) |  | verified | read, write |
| `ecology` | Ecology & Habitats | text (BBCode) |  | verified | read, write |
| `ethnicities` |  | refs | article | unverified, kind inferred | read-only |
| `etiquette` | Common Etiquette Rules | text (BBCode) |  | verified | read, write |
| `facialCharacteristics` | Facial Characteristics | text (BBCode) |  | verified | read, write |
| `firstnamesFemale` |  | text (BBCode) |  | unverified, kind inferred | read-only |
| `firstnamesMale` |  | text (BBCode) |  | unverified, kind inferred | read-only |
| `genderIdeals` | Gender Ideals | text (BBCode) |  | verified | read, write |
| `genetics` | Genetics & Reproduction | text (BBCode) |  | verified | read, write |
| `geographicalOrigin` | Geographic Origin and Distribution | text (BBCode) |  | verified | read, write |
| `growthrate` | Growth Rate & Stages | text (BBCode) |  | verified | read, write |
| `historicalFigures` | Historical Figures | text (BBCode) |  | verified | read, write |
| `interspeciesRelations` | Interspecies Relations and Assumptions | text (BBCode) |  | verified | read, write |
| `isExtinct` |  | boolean |  | unverified, kind inferred | read-only |
| `isIntelligent` |  | boolean |  | unverified, kind inferred | read-only |
| `isSentient` |  | boolean |  | unverified, kind inferred | read-only |
| `languages` | Major Language Groups and Dialects | text (BBCode) |  | verified | read, write |
| `lastnames` |  | text (BBCode) |  | unverified, kind inferred | read-only |
| `lifespan` | Lifespan | string |  | verified | read, write |
| `locations` |  | refs | article | unverified, kind inferred | read-only |
| `majorOrganizations` | Major Organizations | text (BBCode) |  | verified | read, write |
| `majorReligions` |  | text (BBCode) |  | unverified, kind inferred | read-only |
| `materials` |  | refs | article | unverified, kind inferred | read-only |
| `myths` |  | refs | article | unverified, kind inferred | read-only |
| `mythsAndLegends` | Common Myths and Legends | text (BBCode) |  | verified | read, write |
| `namingTraditions` | Naming Traditions | text (BBCode) |  | verified | read, write |
| `parents` |  | refs | article | unverified, kind inferred | read-only |
| `people` |  | refs | article | unverified, kind inferred | read-only |
| `perception` | Perception and Sensory Capabilities | text (BBCode) |  | verified | read, write |
| `portrait` |  | ref | image | verified | read, write |
| `relatedOrganizations` |  | refs | article | unverified, kind inferred | read-only |
| `relatedTechnologies` |  | refs | article | unverified, kind inferred | read-only |
| `relationshipsIdeals` | Relationship Ideals | text (BBCode) |  | verified | read, write |
| `skinHairColor` | Body Tint, Coloring and Markings | string |  | verified | read, write |
| `socialstructure` | Social Structure | text (BBCode) |  | verified | read, write |
| `symbiotic` | Symbiotic and Parasitic Organisms | text (BBCode) |  | verified | read, write |
| `taboos` | Common Taboos | text (BBCode) |  | verified | read, write |
| `technologicalLevel` | Average Technological Level | text (BBCode) |  | verified | read, write |
| `traits` | Biological Traits | text (BBCode) |  | verified | read, write |
| `trinominal` | Scientific Name | string |  | verified | read, write |
| `uses` | Uses, Products & Exploitation | text (BBCode) |  | verified | read, write |

## spell

Spell template. Probed: unknown fields are refused.

| Field | Label | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- | --- |
| `castingtime` | Casting Time | string |  | verified | read, write |
| `deity` |  | ref | article | verified | read, write |
| `discipline` | Related Discipline | string |  | verified | read, write |
| `discovery` | Discovery | text (BBCode) |  | verified | read, write |
| `duration` | Effect Duration | string |  | verified | read, write |
| `effect` | Effect | text (BBCode) |  | verified | read, write |
| `element` | Related Element | string |  | verified | read, write |
| `gestures` | Gestures & Rituals | text (BBCode) |  | verified | read, write |
| `level` | Level | string |  | verified | read, write |
| `manifestation` | Manifestation | text (BBCode) |  | verified | read, write |
| `material` | Material Components | text (BBCode) |  | verified | read, write |
| `relatedorganizations` |  | refs | article | unverified, kind inferred | read-only |
| `restrictions` | Applied Restriction | string |  | verified | read, write |
| `school` | Related School | string |  | verified | read, write |
| `sideeffects` | Side/Secondary Effects | text (BBCode) |  | verified | read, write |
| `source` | Source | text (BBCode) |  | verified | read, write |
| `spellrange` | Range | string |  | verified | read, write |

## technology

Technology template. Probed: unknown fields are refused.

| Field | Label | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- | --- |
| `access` | Access/Availability | text (BBCode) |  | verified | read, write |
| `children` |  | refs | article | unverified, kind inferred | read-only |
| `complexity` | Complexity | text (BBCode) |  | verified | read, write |
| `discovery` | Discovery | text (BBCode) |  | verified | read, write |
| `inventor` | Inventor | text (BBCode) |  | verified | read, write |
| `items` |  | refs | article | unverified, kind inferred | read-only |
| `manufacturing` | Manufacturing | text (BBCode) |  | verified | read, write |
| `materials` |  | refs | article | unverified, kind inferred | read-only |
| `parents` |  | refs | article | unverified, kind inferred | read-only |
| `professions` |  | refs | article | unverified, kind inferred | read-only |
| `relatedSpecies` |  | refs | article | unverified, kind inferred | read-only |
| `socialImpact` | Social Impact | text (BBCode) |  | verified | read, write |
| `usedInVehicles` |  | refs | article | unverified, kind inferred | read-only |
| `utility` | Utility | text (BBCode) |  | verified | read, write |

## vehicle

Vehicle template. Probed: unknown fields are refused.

| Field | Label | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- | --- |
| `armament` | Weapons & Armament | text (BBCode) |  | verified | read, write |
| `beam` | Width | string |  | verified | read, write |
| `cargocapacity` | Cargo & Passenger Capacity | string |  | verified | read, write |
| `children` |  | refs | article | unverified, kind inferred | read-only |
| `class` |  | string |  | unverified, kind inferred | read-only |
| `communication` | Communication Tools & Systems | text (BBCode) |  | verified | read, write |
| `compliment` | Complement / Crew | string |  | verified | read, write |
| `crew` |  | refs | article | unverified, kind inferred | read-only |
| `datasheet` |  | ref | block | unverified, kind inferred | read-only |
| `dateOfCreationDate` |  | date |  | unverified, kind inferred | read-only |
| `dateOfDecommissionDate` |  | date |  | unverified, kind inferred | read-only |
| `dateOfDestructionDate` |  | date |  | unverified, kind inferred | read-only |
| `defenses` | Armor and Defense | text (BBCode) |  | verified | read, write |
| `designation` | Designation | string |  | verified | read, write |
| `hangar` | Hangars & Docked Vessels | text (BBCode) |  | verified | read, write |
| `height` | Height | string |  | verified | read, write |
| `length` | Length | string |  | verified | read, write |
| `manufacturer` |  | ref | article | verified | read, write |
| `militaryFormationsUsage` |  | refs | article | unverified, kind inferred | read-only |
| `motto` | Motto | string |  | verified | read, write |
| `myths` |  | refs | article | unverified, kind inferred | read-only |
| `nickname` | Nickname | string |  | verified | read, write |
| `organization` |  | ref | article | verified | read, write |
| `owner` |  | ref | article | verified | read, write |
| `parent` |  | ref | article | verified | read, write |
| `portrait` |  | ref | image | verified | read, write |
| `power` | Power Generation | text (BBCode) |  | verified | read, write |
| `price` | Price | string |  | verified | read, write |
| `professions` |  | refs | article | unverified, kind inferred | read-only |
| `propulsion` | Propulsion | text (BBCode) |  | verified | read, write |
| `rarity` | Rarity | string |  | verified | read, write |
| `rooms` |  | refs | article | unverified, kind inferred | read-only |
| `sensors` | Sensors | text (BBCode) |  | verified | read, write |
| `speed` | Speed | string |  | verified | read, write |
| `systems` | Additional & Auxiliary Systems | text (BBCode) |  | verified | read, write |
| `technologiesUsed` |  | refs | article | unverified, kind inferred | read-only |
| `vehicleCreationDate` | Creation Date | string |  | verified | read, write |
| `vehicleDecommissionDate` | Decommission Date | string |  | verified | read, write |
| `vehicleDestructionDate` |  | string |  | verified | read, write |
| `vehicleLocation` |  | ref | article | verified | read, write |
| `weight` | Weight | string |  | verified | read, write |
