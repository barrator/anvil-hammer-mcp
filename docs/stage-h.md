# Stage H — Release 1.3.0: the best map of World Anvil

Read `CLAUDE.md` and `docs/architecture.md` (§4, §6). **Start by presenting your plan**; do not write code before it is approved. This stage is split into several pull requests; propose the split in your plan.

## Context

The server knows five article templates field by field (person, organization, settlement, location, rank), listed in stage B and E1 from the articles of the test world. Every other template is accepted with a warning, its text fields are not converted from Markdown, and its links are not checked.

A world that is about to be used (the **probe world**) holds real content and, in a discovery category, one article for each template the editor offers. Some of those articles were filled field by field with the editor's own labels. A read-only scan of a few of them through the hosted server showed that the map is wrong in places:

- **Wrong kinds.** On person, organization and rank, fields registered as links are texts (`person.family`, `religion`, `birthplace`, `deathplace`, `residence`, `deity`; `organization.currency`, `territory`, `religion`; `rank.equatesTo`), fields registered as BBCode are short values (choices such as `organization.governmentsystem`, `rank.rankCreation`), and the reverse (`person.sexuality`, `genderidentity`). `organization.formation` is a link to a Formation article. `rank.type` is a text, not an internal ID.
- **Missing lists of links**, such as `person.families`, `organization.founders` or `rank.currentHolders`.
- **19 templates unknown** to the registry (landmark, condition, item, species…).

Consequences today: a link written to a text field is lost, a short field written as BBCode gets paragraph tags, a BBCode field is sent as raw Markdown, and `wa_check` looks for a person's family in the wrong field.

Goal: learn from **everything** the probe world holds, read-only, so that the registry is the best possible map of World Anvil: every template, every field with its kind and its editor label, and anything that exists in the world without being part of a template.

## 1. The probe world in the harness (read-only)

- The gitignored live config takes an optional `probeWorldId`, different from the test world. Its ID never appears in the repository, reports or pull requests.
- The probe world is read like the test world (the world, its lists, the child lists of what is found in it, the elements found), **only in runs that cannot write**.
- In any run that can write, every call to the probe world is refused. Nothing from it can prove a create or enter the ledger.
- Offline harness tests cover both cases. This is a widening of the harness decided by the owner; it is logged in `decisions.md`.

## 2. Probes that read everything

- **Template probe** (`test:live:templates`): every article of the probe world (and of the test world) at granularity 2, every template present. Per template:
  - every field name returned, empty ones included (World Anvil returns every field of a template, empty ones as null);
  - the kind of each filled value: short text, BBCode, number, boolean, date, link, list of links;
  - for links, what they point to: an article template, an internal type (`…Type`), an image;
  - fields that are in no registered template, and templates the registry does not know.
- **Editor labels**: in articles whose title starts with `_discovery`, each field holds the editor's label for that field (the discovery convention). The report keeps it as plain text of at most 60 characters, from template fields and generic BBCode fields only, never a link, an ID or a title. No other value is ever recorded.
- **Coverage probe** (`test:live:coverage`): also on the probe world, every element type (up to 50 elements per type there) and the children of what it finds, field names and kinds only.
- Reports hold names, kinds, counts and the labels above; never titles, IDs or other content. Their `promotion` section is what `observed.ts` may take.

## 3. The registry from the reports

- Every template seen, with its fields; kinds confirmed where a value was seen.
- The corrections above, and any other the reports show.
- Lists of links: read-only until a live write confirms them; lists computed by World Anvil from other articles' links (inverse relations) are read-only with the reason.
- Fields seen on real articles but in no template: registered as seen (unverified, read-only), as for E1.
- Editor labels: shown by `wa_describe` and in `docs/templates.md`, so that a field can be found by the name the editor shows.
- What depends on the map:
  - `wa_check`: a person's family and organizations in the right fields;
  - `learn_ids`: only templates whose type is an internal ID.

## Out of scope (later)

- Making the new lists of links writable: field by field, on a real need, with a live write test each time.
- Any write to the probe world.

## Delivery

- Offline tests for the harness and the probes.
- **Live tests**: the probes only, read-only, on the probe world and the test world. The owner runs them on the VPS.
- Update `CLAUDE.md`, the README, `CHANGELOG.md`, `decisions.md` and `docs/templates.md`. Version 1.3.0.

## Review checklist (for the owner)

- [ ] Can any run that writes reach the probe world, or can anything from it enter the ledger?
- [ ] Do the reports hold anything but names, kinds, counts and discovery labels?
- [ ] Are the 25 templates of the discovery category (the generic article included) in the registry, with their labels?
- [ ] Are the kind corrections confirmed by real values?
- [ ] Does `wa_check` find a person's family and organizations?
