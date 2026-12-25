/**
 * Clients this server knows without being told: a copy, kept in code, of the
 * identity they publish. Nothing is fetched, so their host needs no network
 * access. Only the exact client_id matches; no other document of that host does.
 *
 * A copy proves no less than a fetch would: these are public clients that
 * receive the code on the user's own computer, where any program can present
 * the same client_id. The passphrase page and its loopback warning protect both.
 */
import type { OAuthClientInformationFull } from "@modelcontextprotocol/sdk/shared/auth.js";

/** OpenAI Codex (app, CLI, IDE), as published at its client_id on 2026-12-25. */
export const CODEX_CLIENT: OAuthClientInformationFull = {
  client_id: "https://chatgpt.com/oauth/codex/client.json",
  client_name: "OpenAI Codex",
  redirect_uris: ["http://127.0.0.1/callback", "http://localhost/callback"],
  token_endpoint_auth_method: "none",
  grant_types: ["authorization_code", "refresh_token"],
  response_types: ["code"],
};
