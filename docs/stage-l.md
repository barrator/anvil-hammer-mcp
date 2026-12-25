# Stage L — Release 1.7.0: open the read-only fields

Read `CLAUDE.md` first. One pull request. Plan approved by the owner on 2026-12-25, widened to the world's settings.

## Goal

The assistant can write whatever World Anvil's API stores. A risky change is explained and agreed in the conversation, not refused.

## How it was decided

Each read-only field was written once in the test world, read back, and put back (`test:live:world-settings`, `test:live:fields`, `test:live:links`). Results are in `src/registry/live-writes.ts` and `src/registry/live-links.ts`.

## What opened

- 126 lists of links of the templates. A list sent replaces the old one; `[]` empties it.
- 89 world settings.
- Article, category, secret, chronicle, notebook, note section and note fields, and fields of four templates.
- The author of secrets, marker groups and blocks, as risky fields.

## What did not, and why

- Lists World Anvil computes from the other article (an article's `children`, an organization's `people`…): it refuses them; the refusal names the field to set on the other article when the live run found it.
- World settings `prepareJs` and `activationDescription`: World Anvil answers 403.
- Fields it accepts and ignores: dates as objects, `gallery`, `orgchart`, `prompt`, `badge`…
- Fields it does not let anyone change: `customArticleTemplate`, `notificationDate`.
- Counters, addresses, dates and flags World Anvil sets itself.
- A world's owner, co-owners and access code: the owner's choice.

## Risky fields

A field with a `risk` is written like any other. The risk is in the tools' descriptions, `wa_describe`, the dry run and the result. Nothing in the server checks that the user agreed.

## Not tested

- Blocks (`article.block`, the `datasheet` fields): no block on the test account. Open, with a note to check the result.
- Whether the site shows every setting as expected: only what the API stores was checked.
