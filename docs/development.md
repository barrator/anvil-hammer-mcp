# Development

How to work on anvil-hammer-mcp: checks, tests, the privacy scan and releases. The rules every change follows are in [CLAUDE.md](../CLAUDE.md); decisions are logged in [decisions.md](decisions.md).

## Checks

```bash
npm ci
npm run lint            # ESLint and Prettier
npm run typecheck
npm test                # offline: mocked HTTP, no keys needed
npm run build
npm run check:package   # after build: the npm package's files, and the installed command starts
```

CI runs the same on Node.js 24 and 26 for every pull request. `npm run docs:templates` regenerates [templates.md](templates.md) after a registry change (a test fails until it is done).

## Live tests

Live tests hit the real API, are run by hand and never in CI. They can only touch one **test world**, through a harness that refuses any other world before the request leaves the process.

1. Create `live-test.config.json` (gitignored; see `live-test.config.example.json`):
   ```json
   { "testWorldId": "<your test world ID>" }
   ```
   Optional: `"ledgerFile"` (default `live-test.ledger.json`, gitignored), the list of `MCP-TEST-` elements created by tests; `"probeWorldId"`, a second world that only the read-only probes (`test:live:templates`, `test:live:coverage`) read, never written.
2. Run with the keys in files (readable by you only, `chmod 600`):
   ```bash
   WA_APP_KEY_FILE=/path/to/app-key WA_AUTH_TOKEN_FILE=/path/to/auth-token npm run test:live
   ```
   `WA_LIVE_CONFIG` overrides the config path; `WA_LIVE_REPORT` the report path (default `live-test-report.json`, gitignored).

Other live commands (same keys and config):

| Command                       | What it does                                                                                                                          |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run test:live:templates` | Read-only: maps every template of the test world and of the probe world at granularity 2: field names (empty ones included), kinds of filled values, link targets, differences with the registry, and the editor labels of `_discovery…` articles (`live-template-report.json`; the summary holds names and counts only). |
| `npm run test:live:write`     | Learns an organization type of the test world (its checks are skipped if there is none), then creates `MCP-TEST-` elements, updates, provokes a conflict, restores, and deletes them all (`live-write-report.json`). |
| `npm run test:live:cleanup`   | Deletes everything in the ledger, for a write run that stopped halfway. `WA_LIVE_FORGET=<id>[,<id>]` drops an element the API cannot delete from the ledger only (then delete it on the site). |
| `npm run test:live:bbcode`    | Read-only: BBCode forms of the test world's texts and a round trip check (`live-bbcode-report.json`; its `localOnly` section may hold your words: never paste it). |
| `npm run test:live:content`   | Creates `MCP-TEST-` articles with converted text and keeps them for a visual check, then `test:live:cleanup`. |
| `npm run test:live:coverage`  | Read-only: every type in the test world and the probe world (up to 50 elements per type there) and their children, your profile and block templates, shared lists (`live-coverage-report.json`). |
| `npm run test:live:timeline`  | Creates `MCP-TEST-` parallel timelines and events and keeps them for a visual check (`live-timeline-report.json`).                    |
| `npm run test:live:types`     | Creates, reads, updates and deletes one `MCP-TEST-` element of each world type, maps excluded (`live-types-report.json`).             |
| `npm run test:live:batch`     | Learns an organization type, creates an `MCP-TEST-` subscriber group, then runs batches in the test world: two upserted organizations typed by name and a person (dry run writes nothing; read back private, draft, typed, with the group), the same upserts again (no duplicate), three updates with a change in between (the batch stops on it), a changed list and a reused token (refused), and `on_error: "continue"`; deletes everything (`live-batch-report.json`). |
| `npm run test:live:model`     | Creates an `MCP-TEST-` category, subscriber group and model organization (typed, tagged, with a sidebar skeleton), then an article from it alone (dry run first) and in a batch, reads both back with what was copied, checks the model is unchanged, and deletes everything (`live-model-report.json`). |
| `npm run test:live:export`    | Read-only: exports the test world in several calls, checks that every listed element is exported or recorded as a failure, the file modes, that no element of another world is written, and that a blocked test world is refused before any call; deletes the local export (`live-export-report.json`; counts only). |
| `npm run test:live:check`     | Read-only: exports the test world, runs `wa_check` on it from a second server (no call to World Anvil, export unchanged, a count per kind of problem, no text of the export in the answer), then with `WA_INDEX_SECRETS=false` (nothing from secrets' text) and with the test world blocked (refused); deletes the export and its temporary folders (`live-check-report.json`; counts only). Seed problems by hand in the test world first to compare. |
| `npm run test:live:search`    | Builds the test world's search index, creates an `MCP-TEST-` article holding a made-up word and finds it, checks that a second server with the test world blocked deletes its index and returns nothing from it, then deletes the article (`live-search-report.json`; counts only). |
| `npm run test:live:ids`       | Learns the test world's internal types (read-only; kinds and counts only), then creates an `MCP-TEST-` organization and settlement with their types given by name, reads them back and deletes them (`live-ids-report.json`). |

In write runs the harness only lets a create through when it names the test world or a parent already known to be in it, records every created element in the ledger, and only modifies or deletes ledger elements.

The run prints a summary and writes a report holding only structure (field names, counts, pass/fail), never titles, content or IDs, so it can be pasted into a pull request.

Each run keeps its server folders (backups of `MCP-TEST-` elements, index, journal, exports) in one temporary folder, `ahm-live-<name>-…`. It is deleted at the end when every check and every test passed. When something failed, it is kept for diagnosis and its path is printed at the end of the summary: delete it once read. Exports and search indexes, which hold the test world's content, are deleted in any case.

## Privacy scan

The repository is public: no key, real world name or ID, real article content or real person's name may ever be in it, including its history. Two guards:

- **In CI**, a test refuses any UUID in tracked files except obviously invented ones (`00000000-…`, and the few listed in `test/privacy-guard.test.ts`), and checks that private files stay gitignored.
- **By hand**, `npm run privacy-scan` looks for your own terms. Put them in `privacy-terms.txt` (gitignored; `PRIVACY_TERMS_FILE` overrides the path), one per line: world names, world and article IDs, names of real people, anything that must not be published. Lines starting with `#` are ignored; terms are matched case-insensitively and must be at least 3 characters long.

```bash
git fetch origin '+refs/pull/*/head:refs/remotes/origin/pr/*'   # include unmerged pull request branches
npm run privacy-scan             # tracked files, every blob of the history, file names, commit messages and authors, tags, refs
npm run privacy-scan -- --github # also issue and pull request titles, bodies, comments and reviews (public API; GITHUB_TOKEN optional)
```

It prints a term only by its line number in the file, with counts and where it was found (paths, short commit IDs, issue numbers), so the output can be pasted into a pull request. Exit code 0: nothing found; 1: something found (nothing is changed); 2: the scan could not run (missing terms, shallow clone, terms file tracked by git).

## Releases

A release is a version tag `vX.Y.Z` pushed by the owner on `main`:

1. In a pull request: set the version in `package.json` and `package-lock.json` (`npm version X.Y.Z --no-git-tag-version`), and add a `## [X.Y.Z] - date` section to [CHANGELOG.md](../CHANGELOG.md). A test checks that the version has its section.
2. Before tagging: run the privacy scan (both commands above).
3. After the merge, tag `main`: `git tag vX.Y.Z && git push origin vX.Y.Z`.

The release workflow (`.github/workflows/release.yml`) then:

- checks that the tag matches `package.json` and has a CHANGELOG section, and runs every check, without any dependency cache (release builds);
- publishes the image `ghcr.io/barrator/anvil-hammer-mcp` with the tags `X.Y.Z`, `X.Y`, `X` and `latest` (`latest` follows the last stable tag pushed, so a patch for an older line moves it back; pre-releases never get it);
- publishes the npm package through **trusted publishing** (OIDC) in the GitHub environment `npm`, which needs the owner's approval. No npm token is stored anywhere. The job checks Node.js ≥ 22.14.0, npm ≥ 11.5.1 and that `repository.url` matches the repository, skips a version already on npm, and says what to check on npmjs.com if npm refuses the publish;
- creates the GitHub release with the CHANGELOG section as notes. A release that already exists for the tag gets the notes when its description is empty, and is left as it is when it has one. Push only the tag; there is no need to create the release by hand.

On npmjs.com, the package's trusted publisher is: GitHub Actions, `barrator` / `anvil-hammer-mcp`, workflow `release.yml`, environment `npm`, allowed action **npm publish**. Publishing access is set to "Require two-factor authentication and disallow tokens".

## API watch

World Anvil's API is in beta, and its official spec (OpenAPI, in YAML, split into many files) changes without notice. Every Monday, `.github/workflows/api-watch.yml` runs `scripts/api-watch.mjs`, which:

- downloads the spec and reduces it to a structural summary: each route with its verbs, each schema reached from a route with its field names; never descriptions or examples;
- compares it with `docs/api-reference.json`, the summary this server was last checked against;
- when they differ, opens an issue titled "World Anvil API spec changed" listing the routes, verbs, schemas and fields added or removed, or comments on the one already open; the same differences are reported once.

The job holds `issues: write` and nothing else. It does not check the repository out: it reads the script and the reference at its own commit from the repository's public raw URLs. The script has no dependency (it carries a reader for the subset of YAML the spec uses, checked against a full YAML parser on the whole spec, and it refuses anything else rather than guess). A run that cannot read the spec fails, and GitHub reports the failure.

```bash
node scripts/api-watch.mjs                  # compare today's spec with the reference
node scripts/api-watch.mjs --out report.md  # also write the issue text when they differ
node scripts/api-watch.mjs --write          # replace the reference with today's spec
```

When an issue opens: compare the changes with the registry (`src/registry/`), fix it and run the live tests that cover what changed, then update the reference with `--write` in a pull request and close the issue. To test the issue path, run the workflow by hand with `test_issue` checked: it drops one route from the reference before comparing and opens an "API watch: test issue" to close.
