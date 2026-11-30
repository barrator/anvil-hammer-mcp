import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { ElicitRequestSchema, type ElicitResult } from "@modelcontextprotocol/sdk/types.js";
import { parseAccessConfig } from "../../src/config/access.js";
import type { Config } from "../../src/config/index.js";
import { createServer } from "../../src/server.js";
import { SessionStore } from "../../src/session.js";
import {
  FAKE_APP_KEY,
  FAKE_TOKEN,
  createFakeWorldAnvil,
  type FakeOptions,
  seedData,
} from "./fake-wa.js";

export const ACCESS_JSON = JSON.stringify({
  "world-blocked-0002": "blocked",
  "world-edit-0003": "edit_only",
  "world-full-0004": "full_edit",
});

export function testConfig(overrides: Partial<Config> = {}): Config {
  return {
    secrets: { appKey: FAKE_APP_KEY, authToken: FAKE_TOKEN },
    access: parseAccessConfig(ACCESS_JSON),
    maxResponseChars: 25_000,
    backupDir: mkdtempSync(join(tmpdir(), "ahm-backups-")),
    indexDir: mkdtempSync(join(tmpdir(), "ahm-index-")),
    backupRetentionDays: 90,
    logDir: mkdtempSync(join(tmpdir(), "ahm-logs-")),
    journalRetentionDays: 180,
    maxWritesPerHour: 60,
    maxBatchWritesPerHour: 300,
    batchMaxOperations: 25,
    confirmWithUser: "auto",
    confirmTimeoutSeconds: 120,
    exportDir: mkdtempSync(join(tmpdir(), "ahm-exports-")),
    exportRetentionDays: 30,
    modelPrefix: "_template_",
    indexSecrets: true,
    indexRetentionDays: 90,
    enableDelete: false,
    ...overrides,
  };
}

export async function connect(
  opts: {
    config?: Partial<Config>;
    fake?: FakeOptions;
    data?: ReturnType<typeof seedData>;
    /** Share one fake World Anvil between two servers (two MCP sessions). */
    shared?: ReturnType<typeof createFakeWorldAnvil>;
    now?: () => Date;
    /** A client that declares form elicitation and answers with this (stage G confirmations). */
    elicit?: (message: string) => ElicitResult | Promise<ElicitResult>;
    /** The elicitation capability the client declares; default {form: {}}. {} is the older form. */
    elicitCapability?: Record<string, unknown>;
    confirmTimeoutMs?: number;
  } = {},
) {
  const fake = opts.shared ?? createFakeWorldAnvil(opts.data ?? seedData(), opts.fake);
  const sessions = new SessionStore();
  const config = testConfig(opts.config);
  const server = createServer(config, {
    clientOptions: { fetch: fake.fetch, minIntervalMs: 0, backoffBaseMs: 1, backoffMaxMs: 5 },
    sessions,
    now: opts.now,
    confirmTimeoutMs: opts.confirmTimeoutMs,
  });
  const [a, b] = InMemoryTransport.createLinkedPair();
  const elicited: string[] = [];
  const client = new Client(
    { name: "test", version: "0" },
    opts.elicit ? { capabilities: { elicitation: opts.elicitCapability ?? { form: {} } } } : {},
  );
  if (opts.elicit) {
    const answer = opts.elicit;
    client.setRequestHandler(ElicitRequestSchema, async (req) => {
      const message = String(req.params.message);
      elicited.push(message);
      return answer(message);
    });
  }
  await Promise.all([server.connect(a), client.connect(b)]);
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const r = await client.callTool({ name, arguments: args });
    const content = r.content as { type: string; text: string }[];
    return { isError: r.isError === true, text: content.map((c) => c.text).join("\n") };
  };
  return { client, call, fake, sessions, config, elicited };
}

/** Parse the JSON inside the first untrusted block. */
export function untrustedJson(text: string): unknown {
  const m =
    /<untrusted_world_content source="[^"]*">\n([\s\S]*?)\n<\/untrusted_world_content>/.exec(text);
  if (!m) throw new Error(`no untrusted block in:\n${text}`);
  return JSON.parse(m[1] as string);
}
