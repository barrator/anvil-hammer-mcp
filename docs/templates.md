# Article templates

Generated from the registry (`src/registry/`) by `npm run docs:templates`. Do not edit by hand: a test fails when this file is out of date.

Every article has the generic fields below; each template adds its own. **verified** means a live test saw the field in a real World Anvil response at granularity 2 in the test world; **kind inferred** means the kind comes from the name or the spec and no real value confirmed it yet. Probed templates refuse unknown fields in `wa_create_article` and `wa_update_article`; other templates accept them with a warning.

Templates: location (43 fields), organization (59 fields), person (123 fields), rank (25 fields), settlement (46 fields).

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
| `ruined` | string |  | verified, kind inferred | read, write |
| `sensory` | text (BBCode) |  | verified, kind inferred | read, write |
| `tourism` | text (BBCode) |  | verified, kind inferred | read, write |
| `type` | ref | internal ID | verified, kind inferred | read, write |
| `valuables` | text (BBCode) |  | verified, kind inferred | read, write |
| `vehicle` | ref | article | verified, kind inferred | read, write |

## organization

Organization template (nations, guilds, families, religions…). Probed: unknown fields are refused.

Quirk: `type` needs an internal type ID; a type name is silently ignored.

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `agricultureAndIndustry` | text (BBCode) |  | verified, kind inferred | read, write |
| `alternativeNames` | string |  | verified, kind inferred | read, write |
| `assets` | text (BBCode) |  | verified, kind inferred | read, write |
| `capital` | ref | article | verified, kind inferred | read, write |
| `cosmology` | text (BBCode) |  | verified, kind inferred | read, write |
| `culture` | text (BBCode) |  | verified, kind inferred | read, write |
| `currency` | ref | article | verified, kind inferred | read, write |
| `demographics` | text (BBCode) |  | verified, kind inferred | read, write |
| `demonym` | string |  | verified, kind inferred | read, write |
| `disbandment` | text (BBCode) |  | verified, kind inferred | read, write |
| `dissolutionDate` | string |  | verified, kind inferred | read, write |
| `divinepowers` | text (BBCode) |  | verified, kind inferred | read, write |
| `economicsystem` | text (BBCode) |  | verified, kind inferred | read, write |
| `education` | text (BBCode) |  | verified, kind inferred | read, write |
| `ethics` | text (BBCode) |  | verified, kind inferred | read, write |
| `executive` | text (BBCode) |  | verified, kind inferred | read, write |
| `exports` | text (BBCode) |  | verified, kind inferred | read, write |
| `familyleader` | ref | article | verified, kind inferred | read, write |
| `familymembers` | refs | article | unverified, kind inferred | read-only |
| `flag` | ref | image | verified | read, write |
| `foreignrelations` | text (BBCode) |  | verified, kind inferred | read, write |
| `formation` | text (BBCode) |  | verified, kind inferred | read, write |
| `foundingDate` | string |  | verified, kind inferred | read, write |
| `gazetteer` | text (BBCode) |  | verified, kind inferred | read, write |
| `geographicLocation` | ref | article | verified, kind inferred | read, write |
| `governmentsystem` | text (BBCode) |  | verified, kind inferred | read, write |
| `headofgovernment` | ref | article | verified, kind inferred | read, write |
| `headofstate` | ref | article | verified, kind inferred | read, write |
| `imports` | text (BBCode) |  | verified, kind inferred | read, write |
| `infrastructure` | text (BBCode) |  | verified, kind inferred | read, write |
| `intrigue` | text (BBCode) |  | verified, kind inferred | read, write |
| `judicial` | text (BBCode) |  | verified, kind inferred | read, write |
| `laws` | text (BBCode) |  | verified, kind inferred | read, write |
| `leader` | ref | article | verified | read, write |
| `leadertitle` | ref | article | verified | read, write |
| `legislative` | text (BBCode) |  | verified, kind inferred | read, write |
| `military` | text (BBCode) |  | verified, kind inferred | read, write |
| `motto` | string |  | verified | read, write |
| `mythos` | text (BBCode) |  | verified, kind inferred | read, write |
| `origins` | text (BBCode) |  | verified, kind inferred | read, write |
| `parent` | ref | article | verified, kind inferred | read, write |
| `people` | refs | article | verified | read, write |
| `powerstructure` | text (BBCode) |  | verified, kind inferred | read, write |
| `priesthood` | text (BBCode) |  | verified, kind inferred | read, write |
| `publicAgenda` | text (BBCode) |  | verified, kind inferred | read, write |
| `religion` | ref | article | verified, kind inferred | read, write |
| `rulingorganization` | ref | article | verified, kind inferred | read, write |
| `sects` | text (BBCode) |  | verified, kind inferred | read, write |
| `showDiplomacy` | boolean |  | verified, kind inferred | read, write |
| `statereligion` | ref | article | verified, kind inferred | read, write |
| `structure` | text (BBCode) |  | verified, kind inferred | read, write |
| `technology` | text (BBCode) |  | verified, kind inferred | read, write |
| `tenets` | text (BBCode) |  | verified, kind inferred | read, write |
| `territory` | refs | article | verified, kind inferred | read, write |
| `tradeAndTransport` | text (BBCode) |  | verified, kind inferred | read, write |
| `trainingLevel` | text (BBCode) |  | verified, kind inferred | read, write |
| `type` | ref | internal ID | verified | read, write |
| `veterancy` | text (BBCode) |  | verified, kind inferred | read, write |
| `worship` | text (BBCode) |  | verified, kind inferred | read, write |

## person

Person (character) template. Probed: unknown fields are refused.

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `achievements` | text (BBCode) |  | verified, kind inferred | read, write |
| `age` | string |  | verified, kind inferred | read, write |
| `artifacts` | text (BBCode) |  | verified, kind inferred | read, write |
| `birthplace` | ref | article | verified, kind inferred | read, write |
| `bodyFeatures` | text (BBCode) |  | verified, kind inferred | read, write |
| `character` | text (BBCode) |  | verified, kind inferred | read, write |
| `characterPrototype` | string |  | verified, kind inferred | read, write |
| `church` | ref | article | verified, kind inferred | read, write |
| `circumstancesBirth` | text (BBCode) |  | verified, kind inferred | read, write |
| `circumstancesDeath` | text (BBCode) |  | verified, kind inferred | read, write |
| `classification` | string |  | verified, kind inferred | read, write |
| `clothing` | text (BBCode) |  | verified, kind inferred | read, write |
| `codes` | text (BBCode) |  | verified, kind inferred | read, write |
| `currentLocation` | ref | article | verified, kind inferred | read, write |
| `currentstatus` | string |  | verified, kind inferred | read, write |
| `datasheet` | ref | block | verified, kind inferred | read, write |
| `deathplace` | ref | article | verified, kind inferred | read, write |
| `deity` | ref | article | verified, kind inferred | read, write |
| `dob` | string |  | verified, kind inferred | read, write |
| `dobDisplay` | string |  | verified, kind inferred | read, write |
| `dod` | string |  | verified, kind inferred | read, write |
| `dodDisplay` | string |  | verified, kind inferred | read, write |
| `domains` | text (BBCode) |  | verified, kind inferred | read, write |
| `education` | text (BBCode) |  | verified, kind inferred | read, write |
| `employment` | text (BBCode) |  | verified, kind inferred | read, write |
| `ethnicity` | ref | article | verified, kind inferred | read, write |
| `eyes` | string |  | verified, kind inferred | read, write |
| `facialFeatures` | text (BBCode) |  | verified, kind inferred | read, write |
| `failures` | text (BBCode) |  | verified, kind inferred | read, write |
| `family` | ref | article | verified, kind inferred | read, write |
| `familyorganization` | ref | article | verified, kind inferred | read, write |
| `firstname` | string |  | verified | read, write |
| `gender` | string |  | verified, kind inferred | read, write |
| `genderidentity` | string |  | verified, kind inferred | read, write |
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
| `goals` | text (BBCode) |  | verified, kind inferred | read, write |
| `hair` | string |  | verified, kind inferred | read, write |
| `height` | string |  | verified, kind inferred | read, write |
| `hobbies` | text (BBCode) |  | verified, kind inferred | read, write |
| `holidays` | text (BBCode) |  | verified, kind inferred | read, write |
| `holysymbols` | text (BBCode) |  | verified, kind inferred | read, write |
| `honorific` | string |  | verified | read, write |
| `hygiene` | text (BBCode) |  | verified, kind inferred | read, write |
| `identifyingCharacteristics` | text (BBCode) |  | verified, kind inferred | read, write |
| `intellectualCharacteristics` | text (BBCode) |  | verified, kind inferred | read, write |
| `items` | text (BBCode) |  | verified, kind inferred | read, write |
| `languages` | text (BBCode) |  | verified, kind inferred | read, write |
| `lastname` | string |  | verified, kind inferred | read, write |
| `likesDislikes` | text (BBCode) |  | verified, kind inferred | read, write |
| `maidenname` | string |  | verified, kind inferred | read, write |
| `mannerisms` | text (BBCode) |  | verified, kind inferred | read, write |
| `mentalTraumas` | text (BBCode) |  | verified, kind inferred | read, write |
| `middlename` | string |  | verified, kind inferred | read, write |
| `morality` | text (BBCode) |  | verified, kind inferred | read, write |
| `motivation` | text (BBCode) |  | verified | read, write |
| `nickname` | string |  | verified | read, write |
| `organization` | ref | article | verified | read, write |
| `organizations` | refs | article | verified | read, write |
| `parentAdopting1` | ref | article | verified, kind inferred | read, write |
| `parentAdopting2` | ref | article | verified, kind inferred | read, write |
| `parentBiological1` | ref | article | verified, kind inferred | read, write |
| `parentBiological2` | ref | article | verified, kind inferred | read, write |
| `parentSurrogate` | ref | article | verified, kind inferred | read, write |
| `perceptionPhysical` | text (BBCode) |  | verified, kind inferred | read, write |
| `physique` | text (BBCode) |  | verified, kind inferred | read, write |
| `portrait` | ref | image | verified | read, write |
| `presentation` | text (BBCode) |  | verified, kind inferred | read, write |
| `pronouns` | string |  | verified, kind inferred | read, write |
| `quirksPersonality` | text (BBCode) |  | verified, kind inferred | read, write |
| `quirksPhysical` | text (BBCode) |  | verified, kind inferred | read, write |
| `quotes` | text (BBCode) |  | verified, kind inferred | read, write |
| `realm` | ref | article | verified, kind inferred | read, write |
| `reign` | text (BBCode) |  | verified, kind inferred | read, write |
| `relations` | text (BBCode) |  | verified | read, write |
| `religion` | ref | article | verified, kind inferred | read, write |
| `representationLegacy` | text (BBCode) |  | verified, kind inferred | read, write |
| `residence` | ref | article | verified, kind inferred | read, write |
| `rpgAlignment` | string |  | verified, kind inferred | read, write |
| `savviesIneptitudes` | text (BBCode) |  | verified, kind inferred | read, write |
| `sex` | string |  | verified, kind inferred | read, write |
| `sexuality` | string |  | verified, kind inferred | read, write |
| `skin` | string |  | verified, kind inferred | read, write |
| `socialAptitude` | text (BBCode) |  | verified, kind inferred | read, write |
| `specialAbilities` | text (BBCode) |  | verified, kind inferred | read, write |
| `species` | ref | article | verified, kind inferred | read, write |
| `speciesDisplay` | string |  | verified, kind inferred | read, write |
| `speech` | text (BBCode) |  | verified, kind inferred | read, write |
| `suffix` | string |  | verified, kind inferred | read, write |
| `taboos` | text (BBCode) |  | verified, kind inferred | read, write |
| `tenets` | text (BBCode) |  | verified, kind inferred | read, write |
| `titles` | text (BBCode) |  | verified | read, write |
| `vehicle` | ref | article | verified, kind inferred | read, write |
| `vices` | text (BBCode) |  | verified, kind inferred | read, write |
| `virtues` | text (BBCode) |  | verified, kind inferred | read, write |
| `wealth` | text (BBCode) |  | verified, kind inferred | read, write |
| `weight` | string |  | verified, kind inferred | read, write |

## rank

Rank (title) template. Probed: unknown fields are refused.

| Field | Kind | Links to | Status | Access |
| --- | --- | --- | --- | --- |
| `alternativeTitle` | string |  | verified, kind inferred | read, write |
| `appointment` | text (BBCode) |  | verified, kind inferred | read, write |
| `authoritySource` | text (BBCode) |  | verified, kind inferred | read, write |
| `benefits` | text (BBCode) |  | verified, kind inferred | read, write |
| `culturalSignificance` | text (BBCode) |  | verified, kind inferred | read, write |
| `duties` | text (BBCode) |  | verified, kind inferred | read, write |
| `equatesTo` | ref | article | verified, kind inferred | read, write |
| `equipment` | text (BBCode) |  | verified, kind inferred | read, write |
| `firstholder` | ref | article | verified, kind inferred | read, write |
| `formofaddress` | string |  | verified, kind inferred | read, write |
| `heraldry` | text (BBCode) |  | verified, kind inferred | read, write |
| `heredity` | text (BBCode) |  | verified, kind inferred | read, write |
| `leaders` | refs | article | verified | read, write |
| `lengthOfTerm` | string |  | verified, kind inferred | read, write |
| `notableHolders` | text (BBCode) |  | verified, kind inferred | read, write |
| `parent` | ref | article | verified, kind inferred | read, write |
| `portrait` | ref | image | verified, kind inferred | read, write |
| `qualifications` | text (BBCode) |  | verified, kind inferred | read, write |
| `rankCreation` | text (BBCode) |  | verified, kind inferred | read, write |
| `rankStatus` | string |  | verified, kind inferred | read, write |
| `removal` | text (BBCode) |  | verified, kind inferred | read, write |
| `requirements` | text (BBCode) |  | verified, kind inferred | read, write |
| `responsibilities` | text (BBCode) |  | verified, kind inferred | read, write |
| `type` | ref | internal ID | verified, kind inferred | read, write |
| `weight` | integer |  | verified, kind inferred | read, write |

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
| `claimedCapitals` | refs | article | unverified, kind inferred | read-only |
| `climate` | text (BBCode) |  | verified, kind inferred | read, write |
| `constructed` | string |  | verified, kind inferred | read, write |
| `contents` | text (BBCode) |  | verified, kind inferred | read, write |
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
| `organization` | ref | article | verified, kind inferred | read, write |
| `parent` | ref | article | verified | read, write |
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
