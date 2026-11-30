/**
 * A real MCP server for the stage E write tests, wired to World Anvil through
 * the harness only (writes limited to MCP-TEST- elements of the test world,
 * recorded in the ledger).
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { type Json, WorldAnvilClient } from "../src/api/client.js";
import { type AccessLevel, AccessPolicy } from "../src/config/access.js";
import type { Config } from "../src/config/index.js";
import { loadSecrets } from "../src/config/secrets.js";
import { DEFAULT_MAX_RESPONSE_CHARS } from "../src/constants.js";
import { REGISTRY } from "../src/registry/index.js";
import { createServer } from "../src/server.js";
import { Ledger, TEST_PREFIX, createGuardedFetch, loadLiveConfig } from "./harness.js";
import type { LiveReport } from "./report.js";

export type Call = (
  name: string,
  args?: Record<string, unknown>,
) => Promise<{ isError: boolean; text: string }>;

export interface LiveSession {
  testWorldId: string;
  ledger: Ledger;
  guard: ReturnType<typeof createGuardedFetch>;
  raw: WorldAnvilClient;
  call: Call;
  /** MCP-TEST-<timestamp>- prefix for this run's titles. */
  tag: string;
  backupDir: string;
  /** The server's index folder for this run (discovered-ID cache), temporary. */
  indexDir: string;
  /** The server's exports folder for this run, inside indexDir: created by the first export only. */
  exportDir: string;
}

export async function openLiveSession(): Promise<LiveSession> {
  for (const v of ["WA_APP_KEY_FILE", "WA_AUTH_TOKEN_FILE"]) {
    if (!process.env[v]) throw new Error(`Live tests read keys from files only: set ${v}.`);
  }
  const secrets = loadSecrets(process.env);
  const live = loadLiveConfig();
  const ledger = new Ledger(live.ledgerFile);
  const guard = createGuardedFetch(fetch, {
    testWorldId: live.testWorldId,
    ledger,
    readOnly: false,
  });
  const backupDir = mkdtempSync(join(tmpdir(), "ahm-live-e-"));
  const indexDir = mkdtempSync(join(tmpdir(), "ahm-live-index-"));
  // Created by the first export only, so runs that export nothing leave no empty folder.
  const exportDir = join(indexDir, "exports");
  const config: Config = {
    secrets,
    access: new AccessPolicy(new Map([[live.testWorldId, "full_edit"]])),
    maxResponseChars: DEFAULT_MAX_RESPONSE_CHARS,
    backupDir,
    indexDir,
    backupRetentionDays: 1,
    logDir: mkdtempSync(join(tmpdir(), "ahm-live-logs-")),
    journalRetentionDays: 1,
    // Live runs are bounded by the harness and some send more than 60 writes; the cap is tested offline.
    maxWritesPerHour: 1000,
    maxBatchWritesPerHour: 1000,
    batchMaxOperations: 25,
    confirmWithUser: "auto",
    confirmTimeoutSeconds: 120,
    exportDir,
    exportRetentionDays: 1,
    modelPrefix: "_template_",
    indexSecrets: true,
    indexRetentionDays: 1,
    enableDelete: true,
  };
  const server = createServer(config, { clientOptions: { fetch: guard.fetch } });
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "live-stage-e", version: "0" });
  await Promise.all([server.connect(a), client.connect(b)]);
  const call: Call = async (name, args = {}) => {
    const r = await client.callTool({ name, arguments: args });
    return {
      isError: r.isError === true,
      text: (r.content as { text: string }[]).map((x) => x.text).join("\n"),
    };
  };
  return {
    testWorldId: live.testWorldId,
    ledger,
    guard,
    raw: new WorldAnvilClient(secrets, { fetch: guard.fetch }),
    call,
    tag: `${TEST_PREFIX}${new Date().toISOString().replace(/\D/g, "").slice(0, 12)}-`,
    backupDir,
    indexDir,
    exportDir,
  };
}

export interface ExtraServer {
  call: Call;
  /** Calls this server sent to World Anvil (through the harness). */
  calls: () => number;
  config: Config;
  /** Removes this server's temporary folders (not an exportDir given in overrides). */
  close: () => void;
}

/**
 * A second server through the same harness, with its own access levels and
 * temporary folders (created only when used, all in one folder that close()
 * removes). Read-only: delete is off.
 */
export async function openExtraServer(
  levels: Map<string, AccessLevel>,
  overrides: Partial<Config> = {},
): Promise<ExtraServer> {
  const live = loadLiveConfig();
  const guard = createGuardedFetch(fetch, {
    testWorldId: live.testWorldId,
    ledger: new Ledger(live.ledgerFile),
    readOnly: true,
  });
  const root = mkdtempSync(join(tmpdir(), "ahm-live-extra-"));
  let calls = 0;
  const config: Config = {
    secrets: loadSecrets(process.env),
    access: new AccessPolicy(levels),
    maxResponseChars: DEFAULT_MAX_RESPONSE_CHARS,
    backupDir: join(root, "backups"),
    indexDir: join(root, "index"),
    backupRetentionDays: 1,
    logDir: join(root, "logs"),
    journalRetentionDays: 1,
    maxWritesPerHour: 1000,
    maxBatchWritesPerHour: 1000,
    batchMaxOperations: 25,
    confirmWithUser: "auto",
    confirmTimeoutSeconds: 120,
    exportDir: join(root, "exports"),
    exportRetentionDays: 1,
    modelPrefix: "_template_",
    indexSecrets: true,
    indexRetentionDays: 1,
    enableDelete: false,
    ...overrides,
  };
  const server = createServer(config, {
    clientOptions: {
      fetch: (input, init) => {
        calls++;
        return guard.fetch(input, init);
      },
    },
  });
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "live-extra", version: "0" });
  await Promise.all([server.connect(a), client.connect(b)]);
  return {
    call: async (name, args = {}) => {
      const r = await client.callTool({ name, arguments: args });
      return {
        isError: r.isError === true,
        text: (r.content as { text: string }[]).map((x) => x.text).join("\n"),
      };
    },
    calls: () => calls,
    config,
    close: () => {
      void client.close();
      rmSync(root, { recursive: true, force: true });
    },
  };
}

/** Id of the element a write result reports, from its untrusted block. */
export function createdId(text: string): string | undefined {
  const m = /<untrusted_world_content source="[a-z_]+:([^"]+)">/.exec(text);
  return m && m[1] !== "new" ? m[1] : undefined;
}

const line = (text: string, re: RegExp) =>
  re
    .exec(text)?.[1]
    ?.split(", ")
    .map((s) => s.replace(/\.$/, "")) ?? [];
export const ignoredIn = (text: string) => line(text, /did NOT store: ([^\n]+)/);
export const storedIn = (text: string) => line(text, /Stored: ([^\n]+)/);

/** A visibility value as reported: the known values themselves, anything else by its kind only. */
function visibilityValue(v: unknown): string {
  if (v === undefined) return "absent";
  if (v === null || v === "" || typeof v === "boolean" || v === 0 || v === 1)
    return JSON.stringify(v);
  if (v === "public" || v === "private") return v;
  return `other ${Array.isArray(v) ? "array" : typeof v}`;
}

/** Every created element must come back private (and draft where the type has it and this server sets it). */
export async function checkPrivateDraft(
  report: LiveReport,
  raw: WorldAnvilClient,
  type: string,
  id: string,
) {
  const def = REGISTRY[type]!;
  const el = await raw.request<Json>("GET", def.path, { id, granularity: def.backupGranularity });
  // Only visibility fields this server sets; read-only ones (notebooks…) are recorded, not checked.
  const settable = (k: string) => def.fields[k] !== undefined && def.fields[k].writable !== false;
  const readOnly = ["state", "isDraft"].filter((k) => def.fields[k]?.writable === false);
  if (readOnly.length)
    report.quirks[`${type}: read-only visibility as created`] = Object.fromEntries(
      readOnly.map((k) => [k, visibilityValue(el[k])]),
    );
  const hasState = settable("state");
  const hasDraft = settable("isDraft");
  if (!hasState && !hasDraft) return;
  // Strict, as in stage B: a missing state or isDraft is a registry error to fix, not a pass.
  const privateOk = !hasState || el.state === "private";
  const draftOk = !hasDraft || el.isDraft === true || el.isDraft === 1;
  report.check(
    `${type}: created ${[hasState && "private", hasDraft && "draft"].filter(Boolean).join(" and ")}`,
    privateOk && draftOk,
    privateOk && draftOk ? undefined : `state ${String(el.state)}, isDraft ${String(el.isDraft)}`,
  );
}
