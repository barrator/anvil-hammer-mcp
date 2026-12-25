import { homedir } from "node:os";
import { isAbsolute, join, resolve } from "node:path";
import { DEFAULT_MAX_RESPONSE_CHARS, SERVER_NAME } from "../constants.js";
import { type AccessPolicy, loadAccessPolicy } from "./access.js";
import { ConfigError } from "./errors.js";
import { loadSecrets, type Secrets } from "./secrets.js";
import { ALL_TOOLS, ESSENTIAL_TOOLS } from "../tools/names.js";
import {
  DEFAULT_BATCH_MAX_OPERATIONS,
  DEFAULT_MAX_BATCH_WRITES_PER_HOUR,
  DEFAULT_MAX_WRITES_PER_HOUR,
} from "../write/cap.js";
import { DEFAULT_JOURNAL_RETENTION_DAYS } from "../write/journal.js";
import { DEFAULT_INDEX_RETENTION_DAYS } from "../search/index.js";
import { DEFAULT_EXPORT_RETENTION_DAYS } from "../export/index.js";
import { DEFAULT_MODEL_PREFIX } from "../check/index.js";
import { DEFAULT_CONFIRM_TIMEOUT_SECONDS } from "../tools/confirm.js";

export interface Config {
  secrets: Secrets;
  access: AccessPolicy;
  maxResponseChars: number;
  /** Absolute path of the backups folder. */
  backupDir: string;
  /** Absolute path of the index folder (discovered-ID cache; search index from 1.1). */
  indexDir: string;
  /** Index secrets' text for wa_search (WA_INDEX_SECRETS, default true). */
  indexSecrets: boolean;
  /** A world's search index not refreshed for this many days is deleted. */
  indexRetentionDays: number;
  /** Absolute path of the exports folder (wa_export). */
  exportDir: string;
  exportRetentionDays: number;
  /** Title prefix of model articles (WA_MODEL_PREFIX, default "_template_"), for wa_check. */
  modelPrefix: string;
  backupRetentionDays: number;
  /** Absolute path of the logs folder: the change journal (hosted mode adds the technical log). */
  logDir: string;
  journalRetentionDays: number;
  /** Writes sent to World Anvil in any rolling hour, all sessions together. */
  maxWritesPerHour: number;
  /** Writes of batches confirmed by their dry run, per rolling hour: a budget separate from single writes. */
  maxBatchWritesPerHour: number;
  /** Operations in one batch, at most. */
  batchMaxOperations: number;
  /** auto: ask the user through elicitation before a batch or a delete when the client offers it; off: never. */
  confirmWithUser: "auto" | "off";
  /** How long the user has to answer a confirmation, in seconds (WA_CONFIRM_TIMEOUT_SECONDS). */
  confirmTimeoutSeconds: number;
  /** Expose wa_delete. Off by default. */
  enableDelete: boolean;
  /** Tools to expose (WA_TOOLS); undefined: every tool ("full", the default). */
  tools?: ReadonlySet<string>;
}

type Env = Record<string, string | undefined>;

export const DEFAULT_BACKUP_RETENTION_DAYS = 90;

function intVar(env: Env, name: string, min: number, fallback: number, max?: number): number {
  const raw = env[name]?.trim();
  if (!raw) return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || (max !== undefined && n > max))
    throw new ConfigError(
      max === undefined
        ? `${name} must be an integer of at least ${min}.`
        : `${name} must be an integer between ${min} and ${max}.`,
    );
  return n;
}

export function boolVar(env: Env, name: string, fallback = false): boolean {
  const raw = env[name]?.trim().toLowerCase();
  if (!raw) return fallback;
  if (raw === "false") return false;
  if (raw === "true") return true;
  throw new ConfigError(`${name} must be "true" or "false".`);
}

/**
 * Default backups folder: the user's data folder, never the current directory.
 * $XDG_DATA_HOME/anvil-hammer-mcp/backups, else ~/.local/share/anvil-hammer-mcp/backups.
 */
export function defaultBackupDir(env: Env, home = homedir()): string {
  return defaultDataDir(env, "backups", home);
}

/** A folder in the user's data folder: $XDG_DATA_HOME/anvil-hammer-mcp/<name>, else ~/.local/share/... */
export function defaultDataDir(env: Env, name: string, home = homedir()): string {
  const xdg = env.XDG_DATA_HOME?.trim();
  // The XDG spec says relative values must be ignored.
  const base = xdg && isAbsolute(xdg) ? xdg : join(home, ".local", "share");
  return join(base, SERVER_NAME, name);
}

/** WA_MODEL_PREFIX: 1 to 50 characters on one line, spaces around it ignored. */
function modelPrefixVar(env: Env): string {
  const raw = env.WA_MODEL_PREFIX;
  if (raw === undefined || !raw.trim()) return DEFAULT_MODEL_PREFIX;
  const v = raw.trim();
  // eslint-disable-next-line no-control-regex
  if (v.length > 50 || /[\u0000-\u001f\u007f]/.test(v))
    throw new ConfigError("WA_MODEL_PREFIX must be 1 to 50 characters on one line.");
  return v;
}

function confirmVar(env: Env): "auto" | "off" {
  const raw = env.WA_CONFIRM_WITH_USER?.trim().toLowerCase();
  if (!raw || raw === "auto") return "auto";
  if (raw === "off") return "off";
  throw new ConfigError('WA_CONFIRM_WITH_USER must be "auto" or "off".');
}

/** WA_TOOLS: "full" (default), "essential", or a comma-separated list of tool names. */
export function parseTools(
  raw: string | undefined,
  enableDelete: boolean,
): ReadonlySet<string> | undefined {
  const v = raw?.trim();
  if (!v || v === "full") return undefined;
  if (v === "essential") return new Set(ESSENTIAL_TOOLS);
  const names = v
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const known: readonly string[] = ALL_TOOLS;
  const unknown = names.filter((n) => !known.includes(n));
  if (unknown.length)
    throw new ConfigError(
      `WA_TOOLS: unknown tool(s) ${unknown.join(", ")}. Use "essential", "full" or names among: ${known.join(", ")}.`,
    );
  if (names.includes("wa_delete") && !enableDelete)
    throw new ConfigError("WA_TOOLS lists wa_delete, but WA_ENABLE_DELETE is not true.");
  if (names.length === 0) throw new ConfigError("WA_TOOLS lists no tool.");
  return new Set(names);
}

export function loadConfig(env: Env = process.env, o: { filesOnly?: boolean } = {}): Config {
  const secrets = loadSecrets(env, o);
  const access = loadAccessPolicy(env.WA_ACCESS_FILE);
  const explicitDir = env.WA_BACKUP_DIR?.trim();
  const indexDir = env.WA_INDEX_DIR?.trim();
  const logDir = env.WA_LOG_DIR?.trim();
  const exportDir = env.WA_EXPORT_DIR?.trim();
  return {
    secrets,
    access,
    maxResponseChars: intVar(env, "WA_MAX_RESPONSE_CHARS", 1000, DEFAULT_MAX_RESPONSE_CHARS),
    backupDir: explicitDir ? resolve(explicitDir) : defaultBackupDir(env),
    indexDir: indexDir ? resolve(indexDir) : defaultDataDir(env, "index"),
    indexSecrets: boolVar(env, "WA_INDEX_SECRETS", true),
    exportDir: exportDir ? resolve(exportDir) : defaultDataDir(env, "exports"),
    exportRetentionDays: intVar(
      env,
      "WA_EXPORT_RETENTION_DAYS",
      1,
      DEFAULT_EXPORT_RETENTION_DAYS,
      3650,
    ),
    modelPrefix: modelPrefixVar(env),
    indexRetentionDays: intVar(
      env,
      "WA_INDEX_RETENTION_DAYS",
      1,
      DEFAULT_INDEX_RETENTION_DAYS,
      3650,
    ),
    backupRetentionDays: intVar(env, "WA_BACKUP_RETENTION_DAYS", 1, DEFAULT_BACKUP_RETENTION_DAYS),
    logDir: logDir ? resolve(logDir) : defaultDataDir(env, "logs"),
    journalRetentionDays: intVar(
      env,
      "WA_JOURNAL_RETENTION_DAYS",
      1,
      DEFAULT_JOURNAL_RETENTION_DAYS,
      3650,
    ),
    maxWritesPerHour: intVar(env, "WA_MAX_WRITES_PER_HOUR", 1, DEFAULT_MAX_WRITES_PER_HOUR, 10_000),
    maxBatchWritesPerHour: intVar(
      env,
      "WA_MAX_BATCH_WRITES_PER_HOUR",
      1,
      DEFAULT_MAX_BATCH_WRITES_PER_HOUR,
      10_000,
    ),
    batchMaxOperations: intVar(
      env,
      "WA_BATCH_MAX_OPERATIONS",
      1,
      DEFAULT_BATCH_MAX_OPERATIONS,
      100,
    ),
    confirmWithUser: confirmVar(env),
    confirmTimeoutSeconds: intVar(
      env,
      "WA_CONFIRM_TIMEOUT_SECONDS",
      10,
      DEFAULT_CONFIRM_TIMEOUT_SECONDS,
      600,
    ),
    enableDelete: boolVar(env, "WA_ENABLE_DELETE"),
    tools: parseTools(env.WA_TOOLS, boolVar(env, "WA_ENABLE_DELETE")),
  };
}

export { ConfigError } from "./errors.js";
export { AccessPolicy, ACCESS_LEVELS, type AccessLevel } from "./access.js";
