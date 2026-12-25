# Stage J — Release 1.5.0: OpenAI Codex with the address only

Read `CLAUDE.md` first. One pull request. Plan approved by the owner on 2026-12-25.

## Goal

In the Codex app, the owner enters the server's address, chooses **Authenticate** and types the passphrase. No `client_id`, no command on the server, no settings file to edit.

## What changes

- The server accepts one more identity, `https://chatgpt.com/oauth/codex/client.json`, matched exactly. It is the one Codex presents when no `client_id` is configured (its published code, and the document itself, read on 2026-12-25).
- The document's content is copied in `src/oauth/builtin.ts`. Nothing is fetched: the network access of stage D is unchanged (World Anvil and `claude.ai`).
- Only its two loopback addresses are accepted, and `WA_OAUTH_REDIRECT_URIS` still applies.
- `WA_OAUTH_CODEX` (default `true`) switches it off.
- Offline tests replay the sign-in from the address alone, refuse lookalike identities and other return addresses, and check that nothing is fetched.
- `docs/deployment.md` gives the app's steps first and keeps the pre-registered client as a fallback.

## Limits

- If OpenAI changes the identity or its return addresses, new sign-ins with it fail until a release updates the copy. The pre-registered client does not depend on it.
- Neither a copy nor a fetch proves that the program is Codex: it is a public client on the user's computer. The passphrase page keeps its warning.

## Out of scope

- ChatGPT on the web.
- Tools and access to worlds.

## Live tests

None that write. The owner tests the sign-in with the real app.
