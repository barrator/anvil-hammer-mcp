# Stage I — Release 1.4.0: the last templates, and OpenAI Codex

Read `CLAUDE.md` first. Two pull requests: I1 the registry, I2 the connection and the release. Plan approved by the owner on 2026-12-25.

## I1. The last six templates

Stage H left out six templates of the editor because no field of theirs was filled: formation, ritual, species, spell, technology and vehicle. They are filled now, and the read-only probes were run again on 2026-12-25.

- Register the six templates from the report, with the editor's labels (24 templates in all).
- Register the 20 fields the probe saw on templates already known, and the two marker fields of the coverage run.
- Same rules as stage H: filled text fields and single links are writable; lists of links are read-only. Fields never seen filled in a new template, and flags, are read-only too.
- Consequence: writes to these six templates refuse unknown and read-only fields, instead of accepting anything with a warning.

## I2. OpenAI Codex

- Codex signs in as a pre-registered public client (`add-client`, redirect `http://127.0.0.1/callback`, no secret). No code change is expected.
- Offline tests replay Codex's sign-in. `docs/deployment.md` gets a Codex section, with how to make Codex ask before each write, and says that ChatGPT on the web is untested.
- Fixes only if the owner's real test finds a problem.
- Version 1.4.0.

## Out of scope

- Client ID metadata documents from `chatgpt.com`: the server would need network access to one more host. It keeps reaching World Anvil and `claude.ai` only.
- Making the read-only fields writable: field by field, on a real need, with a live write test each time.

## Live tests

None that write. The template and coverage probes were run on the VPS before the plan.
