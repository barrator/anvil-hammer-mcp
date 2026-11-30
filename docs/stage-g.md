# Stage G — Release 1.2.0: populating a world

Read `CLAUDE.md` and `docs/architecture.md` (§4, §6). **Start by presenting your plan**; do not write code before it is approved. This stage is split into several pull requests; propose the split in your plan.

## Context

The owner is populating worlds: creating many pages at once and completing them, not yet updating them after in-game events. In a real session, typing 7 organizations, giving them subscriber groups and removing one sidebar line took scripts outside the server. Each element needs a read and a write, and the cap of 60 writes per hour is reached quickly.

Goal: make the initial population of a world possible through the server, with the same safety as single writes. Add a complete local export of a world and a read-only consistency check.

## 1. Batch writes

A tool (`wa_batch`, or a better name) that takes a list of operations on **one** world: create, update and upsert, for articles and the other writable types.

- **Same rules as one write at a time**, operation by operation:
  - access level;
  - the element is read before it is written, and the write is refused if it changed since that read;
  - a backup per element;
  - read-back and comparison;
  - private and draft by default;
  - refusal of read-only fields, template checks, same-world references;
  - journal and search index.
- **Dry run first, always.**
  - A batch cannot run without a dry run of the same list. The dry run shows everything that would be sent, operation by operation.
  - The execution requires the dry run's token. The token is valid for that exact list only (unchanged), expires after a short time, and is used once.
- **Report per operation:** done, ignored (nothing to change), refused (with the reason) or not run.
  - The batch stops cleanly at the first refusal, unless the call asks to continue.
- **Write cap.** Batches must not weaken the cap on single writes. The plan proposes how batches are counted, for example:
  - a maximum batch size (configurable);
  - an hourly budget, higher than the single-write cap, usable only by a batch confirmed by its dry run.
- **Not in a batch:** delete and restore.

## 2. Create from a model article

Create an article by copying the structure of an existing model article, for example a page whose title starts with `_template_`.

- **Copied from the model:** the article template, category, subscriber groups, type and structure fields. The content fields come from the call.
- The model must be readable and in the same world. The model itself is never changed.
- The dry run shows what is copied and from where.
- The new article is private and draft, whatever the model's state.
- Usable on its own and as an operation of a batch.

## 3. Full world export

- **Written to a local folder**: the backups volume, or a new exports volume.
- **Never returned whole to the assistant.** The tool returns a summary: counts per type, path, size, what is left.
- **Format:**
  - one JSON file per element, at full granularity, with the original BBCode text;
  - a manifest.
- **Bounded per call and resumable**, like the search index.
- **Access and privacy:**
  - access levels apply; a `blocked` world is never exported;
  - the export is documented like the backups: high sensitivity, retention, encrypted off-host copy recommended.

## 4. Consistency check

Read-only. It reports problems; it corrects nothing. Corrections can then be made with a batch.

- **Problems to report** (the plan may propose more):
  - mentions of articles that do not exist, or that belong to another world;
  - articles without a category;
  - model pages left public;
  - organizations without a type;
  - characters with no family and no organization;
  - one-way relations, for example a family that lists a member whose page does not mention it;
  - public elements in a private category.
- **A short report**, grouped by kind of problem, with the IDs.

## What does not change

All behaviour and safety from 1.1:
- every single-write tool works and is counted as before;
- the cap on single writes is not raised;
- deleting stays off by default and is never part of a batch.

## Out of scope (later)

- Protection by category: a world open for writing except some categories.

## Delivery

- Offline tests for each feature.
- **Live tests:**
  - for the pull requests that write (batch, model): on `MCP-TEST-` elements of the test world, deleted at the end;
  - export and consistency check: read-only.
- Update `CLAUDE.md`, the README, `CHANGELOG.md` and the docs. Version 1.2.0.

## Review checklist (for the owner)

- [ ] Can a batch run without its dry run, with a changed list, or with an old or reused token?
- [ ] Does a batch stop cleanly at the first refusal, and does the report say what ran and what did not?
- [ ] Is the cap on single writes unchanged, and can batches be used to get around it?
- [ ] Does a model copy only structure, and does the dry run show what is copied?
- [ ] Does the export ever include a `blocked` world, or return content to the assistant?
- [ ] Does the consistency check find the problems seeded in the test world, without changing anything?
