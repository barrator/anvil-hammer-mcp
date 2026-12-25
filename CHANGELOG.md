# Changelog

All notable changes to this project. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.7.0] - 2026-12-25

Almost everything World Anvil lets the API change can now be changed.

### Added

- Lists of links between articles (a condition's `people`, an organization's `founders`, a person's `religions`…) can be written, 126 in all. A list replaces the whole list, `[]` empties it. World Anvil updates the article at the other end by itself: `wa_describe` and `docs/templates.md` name the field that changes there.
- A world's settings: display options, home page and footer texts, side of each panel, themes and foundations, calendar names, style sheets, scripts, tracking code, webhook…
- Article options (table of contents, comments, side panel, title, sheet, page style, metadata…), a category's `custom2` to `custom5`, covers and options, and fields of secrets, chronicles, notebooks, note sections, notes, formations, people, species and vehicles.
- Risky fields are described wherever they can be written: the assistant is told to explain the risk and get your yes in the conversation. The server does not block them.

### Changed

- The author of a secret, a marker group or a block can be changed, as a risky field: the account may lose its access to the element.
- When World Anvil computes a list or refuses a field, the refusal says why and, for a list, which field of the other article to set instead.
- A restore leaves out links to elements that no longer exist, and says so, instead of refusing.
- The dates World Anvil returns as objects are refused with the field to use instead.

### Fixed

- A military conflict can be created: World Anvil refused the spelling of the template sent until now.

## [1.6.0] - 2026-12-25

The author of articles and of most other elements can be changed.

### Added

- `author` on `wa_create_article`, `wa_update_article` and the article operations of `wa_batch`: a username or a user ID. The new author must be the world's owner or one of its co-authors; anyone else is refused, with the list of members. World Anvil itself accepts any user, so this server checks. The result says who the author was and who it is now, and the question asked before a batch says how many articles are given an author.
- The author of timelines, events, maps, map layers, notebooks, note sections, notes, block folders, canvases and chronicles, through `wa_create`, `wa_update` and their batch operations, under the same rule.
- The article field `displayAuthor` can be written.

### Changed

- A restore never changes an author, and says so when the backup had another one.
- The author of a secret or a marker group cannot be changed: World Anvil then refuses the world's owner any access to it. A block's author stays read-only, untested. A write that gives one is refused with the reason, instead of leaving the field out with a warning.

## [1.5.0] - 2026-12-25

OpenAI Codex connects with the server's address only.

### Added

- A hosted server accepts OpenAI Codex by its published identity: enter the address in the Codex app, sign in with the passphrase. No `client_id` and no command on the server. The server keeps a copy of that identity and fetches nothing, so its network access does not change. Only addresses on the user's own computer are accepted, and every other identity on that host stays refused.
- `WA_OAUTH_CODEX` (default `true`): set `false` to refuse Codex. It defaults to `false` when `WA_OAUTH_CIMD_HOSTS` is `none`.

### Changed

- `docs/deployment.md` gives the Codex app's steps first. Clients registered with `add-client` keep working.

## [1.4.0] - 2026-12-25

The last article templates of the editor, and how to connect OpenAI Codex.

### Added

- The last six article templates of the editor are known field by field: formation, ritual, species, spell, technology and vehicle (24 in all), with the editor's labels in `wa_describe` and `docs/templates.md`.
- 20 more fields that condition, ethnicity, location, organization, person, rank and settlement articles return (`person.vehicles`, `organization.spells`, `settlement.founders`…), and `labelDesign` and `lineStyle` on map markers: readable, read-only until a live write confirms that World Anvil stores them.
- `docs/deployment.md` explains how to connect OpenAI Codex to a hosted server, as a client registered with `add-client`; offline tests replay its sign-in. The server itself did not need to change.

### Changed

- Articles of these six templates now refuse unknown and read-only fields, like the other templates; until now any field was accepted with a warning. Their text fields are converted from Markdown and their links are checked.

### Security

- Updated indirect dependencies with published advisories: `cross-spawn` (critical, Windows only, in the MCP SDK's client part, which this server never loads), `hono` (AWS Lambda only) and `minimatch` (development only).

## [1.3.0] - 2026-12-16

A better map of World Anvil's article templates, learned from a world that holds one article per template.

### Added

- 13 more article templates are known field by field: condition, document, ethnicity, item, landmark, language, law, material, military conflict, myth, plot, profession and prose (18 in all). Their text fields are converted from Markdown, their links are checked, and unknown fields are refused, as for the first five.
- The editor's label of each field, where it was seen (e.g. `birthplace` is "Place of Birth"): shown by `wa_describe` and in `docs/templates.md`.
- Lists of links that templates return (`person.families`, `organization.founders`, `rank.currentHolders`, a location's `ranks`…), and world and subscriber group fields seen in real responses: readable, read-only until a live write confirms that World Anvil stores them. A world's access code is never shown.
- `WA_CONFIRM_TIMEOUT_SECONDS`: how long the server waits for the user's answer to a confirmation (10 to 600; default 120, as before).

### Changed

- Corrected field kinds. Person: `family`, `religion`, `characterPrototype`, `sexuality` and `genderidentity` are texts (BBCode); `birthplace`, `deathplace`, `residence`, `deity` and the circumstances of birth and death are short texts. Organization: `currency`, `territory` and `religion` are texts; government, power structure, economic system, veterancy and training level are short values; `formation` is a link. Rank: `type` is a short text, not an internal ID; `equatesTo` is a text. A value written to one of these fields is now sent in the form World Anvil keeps.
- `wa_check`: a person counts as attached through `families` (the list of links), no longer through `family`, which is a text; a person's own read-only lists count as a link back for `one_way`, the inverse relations World Anvil computes still do not.
- `learn_ids` reads organizations, locations, settlements, items and landmarks, the templates whose type is an internal ID; no longer ranks.
- When a confirmation gets no answer, the refusal says that the client said it can ask the user, that it may not have shown the question, and what `WA_CONFIRM_WITH_USER=off` would do instead. Nothing is written, as before.
- With `WA_CONFIRM_WITH_USER=off`, a batch's dry run says that confirmation by the user is turned off on this server, instead of saying the client cannot ask.
- `docs/deployment.md` has a "Known issues" section: a confirmation question that does not appear (seen with the Claude app on a phone), what to do, and that validating without checking the box counts as a no.
- `test:live:write` learns an organization type of the test world before using its name (it failed since 1.1, when types given by name had to be learned first).
- Live probes: `test:live:templates` and `test:live:coverage` can also read a second world named in the live config (`probeWorldId`), read-only; the template probe maps every template it finds, with the editor's labels from `_discovery` articles.
- Offline tests no longer leave temporary folders in `/tmp`. Live tests delete theirs at the end of a run that passed, and keep them, with the path in the summary, after a failure.

## [1.2.0] - 2026-11-30

Batch writes, model articles, world export and a consistency check.

### Added

- `wa_batch`: up to 25 creates, updates and upserts on one world in one go (`WA_BATCH_MAX_OPERATIONS`). A dry run always comes first and returns a token valid 10 minutes, once, for that exact list; each element is checked again before it is written, backed up and read back; the batch stops at the first refusal unless asked to continue. `upsert_article` updates the one article of the same template with that exact title, or creates it, so a population batch can run twice without duplicates. Batch writes have their own hourly budget (`WA_MAX_BATCH_WRITES_PER_HOUR`, 300); the 60 single writes per hour are unchanged.
- Confirmation by the user: when the MCP client supports elicitation, a batch and each delete are approved by the user first, from a summary; anything but a yes writes nothing (`WA_CONFIRM_WITH_USER=auto|off`). Without elicitation, a batch relies on its token, which the assistant obtains itself: it guards against mistakes, it is not an approval.
- `remove_sidebar_lines` on updates: remove `--Key::Value--` lines by key without rewriting the rest of the text.
- `wa_export`: a complete copy of a world in a local folder (`WA_EXPORT_DIR`): one JSON file per element with its original text, secrets included, and a manifest. About 40 elements per call, resumable; only counts, the folder and its size are returned. Kept 30 days (`WA_EXPORT_RETENTION_DAYS`).
- `wa_check`: looks for problems in the latest complete export of a world, on disk, without calling World Anvil and without changing anything: mentions and links to elements that do not exist or are in another world, articles without a category, public model pages, organizations, locations and settlements without a type, persons with no family or organization, one-way relations from an organization to a person, public elements in a private category, duplicate titles, and text still identical to the model's. A count per kind and up to 50 IDs and titles each, never text. Model pages are those whose title starts with `_template_` (`WA_MODEL_PREFIX`). The text of secrets is analysed only when they are indexed (`WA_INDEX_SECRETS`).
- Model articles: `wa_create_article` with `model_id` (alone or in a batch) copies a model page's template, category, subscriber groups, type, tags and icon, and text fields listed in `copy_text`; the content comes from the request, the model is only read, the dry run shows what is copied.

### Upgrade note

- Hosted mode: create `data/exports` before updating (`sudo mkdir -p data/exports && sudo chown 65532:65532 data/exports && sudo chmod 700 data/exports`), and take the new volume from `deploy/docker-compose.yml`.

## [1.1.0] - 2026-11-29

Search, a write cap and a change journal, and types given by name.

### Added

- `wa_search`: finds words in the titles, tags and text of articles, secrets and timeline events, ignoring case and accents, from a local index of each world (`WA_INDEX_DIR`). `refresh: true` builds or refreshes it, about 40 elements per call; the server's own writes update it at once; results give the index's age. A world the server may not read is never indexed or searched, and its index is deleted at startup. Secrets are indexed unless `WA_INDEX_SECRETS=false`: their text is otherwise stored in clear in the index folder. An index not refreshed for 90 days is deleted (`WA_INDEX_RETENTION_DAYS`). `wa_search` is in the `essential` group, which now has nine tools.
- Write cap: at most 60 writes sent to World Anvil in any hour, all sessions together, restores and deletes included (`WA_MAX_WRITES_PER_HOUR`). Beyond it, the server refuses and says when the next write is possible. The count survives a restart.
- Change journal: one JSON line per write sent, in the logs folder (`WA_LOG_DIR`, now used in local mode too), kept 180 days (`WA_JOURNAL_RETENTION_DAYS`). Short values are kept whole; long texts only as a length, a short hash and the characters added and removed. A write is refused before sending if the journal cannot be written. Format in `docs/journal.md`.
- Discovered-ID cache: the server learns internal IDs that no route lists (organization and location types…) from what it reads, keeps them in the index folder (`WA_INDEX_DIR`), and accepts them by name in writes (`links: {"type": "Family"}`). An unknown name refuses the write and explains how to teach it. `wa_describe` lists what is known, and `learn_ids: true` reads the typed articles of your worlds to learn more.
- Weekly API watch (`.github/workflows/api-watch.yml`): compares World Anvil's official spec with `docs/api-reference.json` (routes, verbs, schemas and field names only) and opens an issue when they differ, or comments on the one already open. It holds `issues: write` only.

### Changed

- The index folder is now highly sensitive once search is used: it holds world content, secrets included by default.
- The logs folder is now as sensitive as the backups: the change journal keeps short values (titles, names) in clear.
- `/healthz` checks the server's own index folder.
- The image also gets the `latest` tag, which follows the most recent stable release (it already did by default; it is now intended). Deployments should still pin a version.
- The release workflow no longer fails on a GitHub release that already exists for the tag: it copies the CHANGELOG notes into it when its description is empty, and leaves it as it is otherwise.

## [1.0.0] - 2026-11-29

First public release.

### Added

- npm package for local (stdio) use: `npx -y anvil-hammer-mcp`. Published from GitHub Actions through npm trusted publishing (OIDC, no stored token), with provenance.
- Release workflow on `vX.Y.Z` tags: checks, image on GHCR (`X.Y.Z`, `X.Y`, `X`), npm package, GitHub release with the notes below. The tag must match `package.json` and have a section here.
- `docs/templates.md`: every article template's fields, generated from the registry (`npm run docs:templates`); a test fails when it is out of date.
- `npm run privacy-scan`: looks for the owner's private terms (kept in a gitignored file) in the tracked files, every blob of the git history, file names, commit messages and authors, tags and refs, and with `--github` in issue and pull request texts. It prints only term line numbers and counts.
- CI guards: no UUID in tracked files except obviously invented ones; private files stay gitignored; the npm package holds only `dist/`, the README, the licence and `package.json`, and the installed command starts.
- `CHANGELOG.md`, `docs/development.md`.

### Changed

- README in its final form: what the server does and does not do, how to get both World Anvil keys, local and hosted installation, the safety model, a privacy note on the data folders.

### Removed

- The one-off workflow used for the first npm publish (0.3.0).

## [0.3.0] - 2026-11-28

Stage E1, published on npm only (no tag, no image).

### Added

- Every element type of the World Anvil API in the registry: maps, layers, markers, marker groups and types, notebooks, note sections, notes, blocks, block folders and templates, manuscripts and their parts, variables and collections, canvases, chronicles, images, eras, RPG systems, your profile. Each type and field is marked verified or unverified by live tests; `wa_describe` says which.
- `wa_upsert_secret` (attached to an article, optional subscriber-group restriction) and `wa_upsert_timeline_event` (dates, links to articles, columns on parallel timelines; an end needs its own year).
- `WA_TOOLS`: `full` (default), `essential` (8 tools) or a list of tools.
- Account data and shared lists are read-only; your profile is shown through a fixed list of fields.
- Live tests for coverage, timelines and every creatable type; their reports feed the registry's verified status.

### Changed

- Image references are accepted only for images read in the same world.
- Fields seen in responses but never confirmed by a write are read-only.

## [0.2.0] - 2026-11-28

Stage D.

### Added

- Hosted mode: `anvil-hammer-mcp http` serves MCP over Streamable HTTP with a built-in single-user OAuth server (passphrase page, PKCE, rotating refresh tokens, client metadata documents from `claude.ai`, no dynamic client registration), for Claude as a custom connector.
- Docker image (distroless, non-root, read-only) and a compose setup where the server has no internet access except World Anvil and `claude.ai` through an nginx gateway.
- Commands `hash-passphrase`, `add-client`, `revoke-all`, `check`, `egress-check`; `/healthz`; a technical log without content or keys.

## [0.1.0] - 2026-11-28

Stages A to C (not tagged).

### Added

- Read tools: `wa_list_worlds`, `wa_describe`, `wa_get`, `wa_list`, `wa_list_articles`; per-world access levels; content returned as untrusted data; keys never in results, errors or logs.
- Write tools: `wa_create_article`, `wa_update_article`, `wa_create`, `wa_update`, `wa_restore`, and `wa_delete` (off by default). Every write is checked against the world's level, refused if the element changed since it was read, backed up first, and read back to report ignored fields. New elements are private and draft.
- Text fields as Markdown, converted to and from World Anvil's BBCode with a byte-identical round trip; `append` to add text without rewriting it.
- Live-test harness limited to one test world and to `MCP-TEST-` elements.

[1.1.0]: https://github.com/barrator/anvil-hammer-mcp/releases/tag/v1.1.0
[1.0.0]: https://github.com/barrator/anvil-hammer-mcp/releases/tag/v1.0.0
[0.3.0]: https://www.npmjs.com/package/anvil-hammer-mcp/v/0.3.0
[0.2.0]: https://github.com/barrator/anvil-hammer-mcp/tree/v0.2.0
[0.1.0]: https://github.com/barrator/anvil-hammer-mcp/tree/5e8182b
