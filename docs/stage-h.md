# Stage H — Release 1.3.0: discovering templates and fields

Read `CLAUDE.md` and `docs/architecture.md`. **Start by presenting your plan**; do not write code before it is approved.

## Context

The official API spec documents the fields of one article template (Location). The registry knows five templates in detail (person, organization, settlement, location, rank), probed from the test world. World Anvil has about 25 article templates; the other ones (item, species, landmark, document, myth, ritual, vehicle…) are accepted by the server but unprobed, so their fields are not checked.

To discover the missing names, discovery articles were created by hand in the owner's worlds: one article per template, each text field holding its own name, each link field linking to another article. A hand reading of three of them already showed:

- templates whose API name differs from the editor's label (building → `landmark`, tradition → `ritual`, natural law → `law`, conflict → `militaryConflict`, military formation → `formation`, culture → `ethnicity`);
- editor variants (country, religion, military, deity) that are not templates: they show in `articleMetadata` (`{"variant": "country"}`) on an `organization` or `person`;
- reference fields missing from the registry (organization: `neighbors`, `predecessors`, `successors`, `founders`, `languages`…; rank: `currentHolders`, `pastHolders`, `relatedorganizations`, `relatedlocations`);
- registry kinds contradicted by real values (`person.birthplace`, `organization.currency`, `rank.equatesTo` registered as links came back as BBCode text; `organization.formation` registered as text came back as a link; `rank.type` registered as an internal ID came back as text).

These observations are hand readings, not live runs: nothing is promoted from them. This stage turns them into a repeatable, read-only probe and a registry update.

**Owner's decision (2026-12-13):** the probe reads **all of both worlds**, the test world and the owner's main world, and adds to the registry what is new or missing.

## 1. A read-only probe of several worlds

A new live command, `npm run test:live:discover` (or an extension of `test:live:templates` and `test:live:coverage`; propose which).

- **Worlds.** The test world, plus the worlds listed in a new optional key of the gitignored live config, `probeWorldIds` (array). Their IDs never appear anywhere else.
- **Read-only, enforced by the harness.** A world in `probeWorldIds` may only be read: `GET` and the list `POST`s, nothing else, even in a run that writes to the test world. It can never prove a create, and its elements never enter the ledger. Offline harness tests cover every refusal.
- **What it reads.** Every article of each world at granularity 2, and every other world type and child list as the coverage run does. Bounded: a cap per world and per type, a resumable run is not required.
- **Structure only.** The report keeps field names, JSON kinds and, for a reference, the target's `entityClass`. Never a value, a title, a world name or an ID (IDs masked as today). Internal type IDs are learned by the discovered-ID cache as usual and never written to the report.
- **Empty and draft articles.** Record, per template, how many articles were read and how many returned no template field, so a template seen only through empty drafts is reported as "seen, fields unknown", not as "no fields".

## 2. What the report says

Against the current registry, per template and per type:

- **New templates**: `templateType` values (and `entityClass`) the registry does not know, with their fields.
- **New fields** of known templates and types.
- **Kind differences**: text where the registry says link, link where it says text, integer, boolean, list of links, internal reference, image. A field seen with two different kinds (in two articles or two worlds) is reported as a conflict, not decided.
- **Reference targets**: the `entityClass` seen for each reference field (`currentLocation` → Landmark).
- **Variants**: the `articleMetadata.variant` values seen, per template (names only).
- A `promotion` section, as today: what `observed.ts` and `templates.ts` may take.

## 3. Updating the registry

From a real report, in the same pull request:

- Add the new templates to `src/registry/templates.ts` with the fields seen. They become probed templates: unknown fields refused in the article tools, as for the five known ones.
- Correct the kinds proved by real values (`kindConfirmed: true`); leave conflicts as they are and list them in the PR.
- New fields follow the existing rule: seen in a read → verified for reading. Fields of templates follow the template rule (written like any other field); say in the plan whether a live write test is needed before they are writable.
- Regenerate `docs/templates.md`; update the quirks in `CLAUDE.md`.
- `wa_describe` lists the template names, with the editor's label when it differs, and the variants.

## Privacy

The owner's main world holds other people's real content. Nothing from it enters the repository, the PR or the printed summary: no world ID or name, no title, no value, no internal type ID. Field and template names are World Anvil's structure and may be committed. `npm run privacy-scan` runs before the release tag.

## Out of scope

- Writing anything in the owner's main world from a live test.
- Variants as a separate concept in the write tools (they stay plain `articleMetadata`), unless the plan shows a need.

## Delivery

- Offline tests: harness refusals for probe worlds, report analysis (new template, new field, kind difference, conflict, empty draft).
- Live: the new probe, run by the owner. The discovery articles must be filled and saved out of draft before the run that feeds the registry.
- `CLAUDE.md`, `docs/decisions.md` (the harness now reads a second world, read-only, by the owner's decision), `CHANGELOG.md`. Version 1.3.0.

## Review checklist (for the owner)

- [ ] Can any live run write to, or create in, a world of `probeWorldIds`?
- [ ] Does the report or the printed summary contain any ID, title, value or world name?
- [ ] Is every kind change backed by a real value, and are conflicts left undecided?
- [ ] Are the new templates checked like the five known ones?
