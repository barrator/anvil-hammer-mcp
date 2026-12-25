/**
 * A real MCP server for the stage E write tests, wired to World Anvil through
 * the harness only (writes limited to MCP-TEST- elements of the test world,
 * recorded in the ledger).
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { type Json, WorldAnvilClient } from "../src/api/client.js";
import { type AccessLevel, AccessPolicy } from "../src/config/access.js";
import type { Config } from "../src/config/index.js";
import { type Secrets, loadSecrets } from "../src/config/secrets.js";
import { DEFAULT_MAX_RESPONSE_CHARS } from "../src/constants.js";
import { REGISTRY } from "../src/registry/index.js";
import { createServer } from "../src/server.js";
import {
  type GuardOptions,
  Ledger,
  TEST_PREFIX,
  createGuardedFetch,
  loadLiveConfig,
} from "./harness.js";
import type { LiveReport } from "./report.js";
import { LiveTemp } from "./temp.js";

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
  /** This run's temporary folders: call temp.finish(report, file) at the end of afterAll. */
  temp: LiveTemp;
}

/**
 * A server configuration for live runs, its folders inside `root`: backups,
 * index and logs (created), exports inside the index (created by the first
 * export only). Bounded by the harness, some runs send more than 60 writes:
 * the cap is tested offline.
 */
export function liveConfig(
  secrets: Secrets,
  access: AccessPolicy,
  root: string,
  overrides: Partial<Config> = {},
): Config {
  const backupDir = join(root, "backups");
  const indexDir = join(root, "index");
  const logDir = join(root, "logs");
  for (const d of [backupDir, indexDir, logDir]) mkdirSync(d, { recursive: true, mode: 0o700 });
  return {
    secrets,
    access,
    maxResponseChars: DEFAULT_MAX_RESPONSE_CHARS,
    backupDir,
    indexDir,
    backupRetentionDays: 1,
    logDir,
    journalRetentionDays: 1,
    maxWritesPerHour: 1000,
    maxBatchWritesPerHour: 1000,
    batchMaxOperations: 25,
    confirmWithUser: "auto",
    confirmTimeoutSeconds: 120,
    exportDir: join(indexDir, "exports"),
    exportRetentionDays: 1,
    modelPrefix: "_template_",
    indexSecrets: true,
    indexRetentionDays: 1,
    enableDelete: false,
    ...overrides,
  };
}

export async function openLiveSession(
  opts: Pick<GuardOptions, "worldSettings"> = {},
): Promise<LiveSession> {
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
    ...opts,
  });
  // Every folder of the run in one temporary folder, deleted at the end unless the run failed.
  const temp = new LiveTemp("session");
  const config = liveConfig(
    secrets,
    new AccessPolicy(new Map([[live.testWorldId, "full_edit"]])),
    temp.root,
    { enableDelete: true },
  );
  const { backupDir, indexDir, exportDir } = config;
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
    temp,
  };
}

export interface ExtraServer {
  call: Call;
  /** Calls this server sent to World Anvil (through the harness). */
  calls: () => number;
  config: Config;
  /** Closes its MCP client (its folders go with the run's, at temp.finish). */
  close: () => void;
}

/**
 * A second server through the same harness, read-only (delete off), with its
 * own access levels and its own folders inside the run's temporary folder.
 */
export async function openExtraServer(
  temp: LiveTemp,
  levels: Map<string, AccessLevel>,
  overrides: Partial<Config> = {},
): Promise<ExtraServer> {
  const live = loadLiveConfig();
  const guard = createGuardedFetch(fetch, {
    testWorldId: live.testWorldId,
    ledger: new Ledger(live.ledgerFile),
    readOnly: true,
  });
  let calls = 0;
  const config = liveConfig(
    loadSecrets(process.env),
    new AccessPolicy(levels),
    temp.unique("extra"),
    overrides,
  );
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
