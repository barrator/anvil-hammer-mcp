import { AsyncLocalStorage } from "node:async_hooks";
import type { IdCache } from "../ids/cache.js";
import type { WorldExporter } from "../export/index.js";
import type { SearchIndex } from "../search/index.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { type Json, WorldAnvilApiError, type WorldAnvilClient } from "../api/client.js";
import type { AccessPolicy } from "../config/access.js";
import { compactElement, missingFields, pickFields } from "../output/compact.js";
import { fitElement, fitList } from "../output/truncate.js";
import { UNTRUSTED_NOTICE, wrapUntrusted } from "../output/untrusted.js";
import type { Redactor } from "../redact.js";
import type { WorldResolver } from "../resolver.js";
import type { SessionState, SessionStore } from "../session.js";

export interface ToolContext {
  client: WorldAnvilClient;
  /** Discovered-ID cache, shared by every session of this installation. */
  ids: IdCache;
  /** Search index, shared by every session (one file per world). */
  search: SearchIndex;
  /** The server's clock (tests set it). */
  now: () => Date;
  /** World exports (wa_export), shared by every session. */
  exporter: WorldExporter;
  /** Title prefix of model articles (WA_MODEL_PREFIX), for wa_check. */
  modelPrefix: string;
  access: AccessPolicy;
  resolver: WorldResolver;
  sessions: SessionStore;
  redactor: Redactor;
  maxResponseChars: number;
  /** Technical log hook (hosted mode): one record per tool call, never content. */
  onToolCall?: (r: ToolCallRecord) => void;
  /** Tools to expose (WA_TOOLS); undefined: all of them. */
  tools?: ReadonlySet<string>;
}

/** Is this tool exposed by the configuration? */
export function enabled(ctx: ToolContext, name: string): boolean {
  return !ctx.tools || ctx.tools.has(name);
}

/** What the technical log keeps of a tool call: identifiers and outcome only. */
export interface ToolCallRecord {
  tool: string;
  world?: string;
  element?: string;
  type?: string;
  /** List calls: the parent element listed under. */
  parent?: string;
  ms: number;
  result: "ok" | "refused" | "error";
  /** For errors: a category (World Anvil error kind or "unexpected"), never the message. */
  error?: string;
}

/** A refusal or user-facing failure. Its message is shown as is (after redaction). */
export class ToolError extends Error {
  override name = "ToolError";
}

/** Same wording for "does not exist" and "blocked world", so blocked worlds never leak. */
export function notFound(type: string, id: string): ToolError {
  return new ToolError(`Not found: ${type} "${id}" does not exist or is not accessible.`);
}

/** Server message line, visibly distinct from world content. */
export const serverLine = (text: string) => `[anvil-hammer-mcp] ${text}`;

export function textResult(ctx: ToolContext, text: string): CallToolResult {
  return { content: [{ type: "text", text: ctx.redactor.redact(text) }] };
}

export function errorResult(ctx: ToolContext, err: unknown): CallToolResult {
  let message: string;
  if (err instanceof ToolError || err instanceof WorldAnvilApiError) message = err.message;
  else message = `Unexpected error: ${err instanceof Error ? err.message : String(err)}`;
  return {
    isError: true,
    content: [{ type: "text", text: ctx.redactor.redact(serverLine(message)) }],
  };
}

const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);
const refOf = (v: unknown) =>
  v && typeof v === "object" ? str((v as Record<string, unknown>).id) : str(v);

/** Identifiers of a call for the technical log; the world comes from the args or the session's resolution. */
function callIds(
  tool: string,
  args: unknown,
  state: SessionState,
): Pick<ToolCallRecord, "world" | "element" | "type" | "parent"> {
  const a = (args ?? {}) as Record<string, unknown>;
  const data = (a.data ?? {}) as Record<string, unknown>;
  const type = str(a.type) ?? (tool.includes("article") ? "article" : undefined);
  const element = str(a.id);
  const parent = str(a.parent_id);
  let world = str(a.world_id) ?? refOf(data.world);
  if (!world && type && element) world = state.worlds.get(`${type}:${element}`);
  if (!world && type === "world") world = element;
  return { world, element, type, parent };
}

/** The tool being run, for the change journal (one value per call, even when calls overlap). */
const runningTool = new AsyncLocalStorage<string>();
export const currentTool = (): string | undefined => runningTool.getStore();

/** Wrap a handler: errors become tool errors, never protocol errors. */
/** What a tool handler gets from the SDK beyond its arguments. */
export interface CallExtra {
  sessionId?: string;
  requestId?: string | number;
}

export function handler<A>(
  ctx: ToolContext,
  tool: string,
  fn: (args: A, state: SessionState, extra: CallExtra) => Promise<CallToolResult>,
) {
  return async (args: A, extra: CallExtra): Promise<CallToolResult> => {
    const state = ctx.sessions.get(extra.sessionId);
    const started = performance.now();
    let result: CallToolResult;
    let outcome: Pick<ToolCallRecord, "result" | "error">;
    try {
      result = await runningTool.run(tool, () => fn(args, state, extra));
      outcome = result.isError ? { result: "error", error: "tool" } : { result: "ok" };
    } catch (err) {
      result = errorResult(ctx, err);
      if (err instanceof ToolError) outcome = { result: "refused" };
      else if (err instanceof WorldAnvilApiError) outcome = { result: "error", error: err.kind };
      else outcome = { result: "error", error: "unexpected" };
    }
    if (ctx.onToolCall) {
      try {
        ctx.onToolCall({
          tool,
          ...callIds(tool, args, state),
          ms: Math.round(performance.now() - started),
          ...outcome,
        });
      } catch {
        // Logging never breaks a tool call.
      }
    }
    return result;
  };
}

/** Render one element: compact, pick fields, fit, wrap as untrusted. */
export function renderElement(
  ctx: ToolContext,
  header: string,
  source: string,
  element: Json,
  fields?: string[],
  notes: string[] = [],
): CallToolResult {
  const picked = pickFields(compactElement(element), fields);
  const fit = fitElement(picked, ctx.maxResponseChars);
  const lines = [serverLine(`${header} ${UNTRUSTED_NOTICE}`), ...notes.map(serverLine)];
  lines.push(wrapUntrusted(source, JSON.stringify(fit.value, null, 2)));
  const missing = missingFields(compactElement(element), fields);
  if (missing.length) {
    lines.push(serverLine(`Requested fields absent or empty: ${missing.join(", ")}.`));
  }
  if (fit.truncated) {
    const parts = [`Response truncated to about ${ctx.maxResponseChars} characters.`];
    if (fit.cut.length) parts.push(`Text cut in: ${fit.cut.join(", ")}.`);
    if (fit.omitted.length) parts.push(`Fields omitted: ${fit.omitted.join(", ")}.`);
    parts.push(
      'Call again with "fields" listing only the fields you need (for example ["content"]) to see them in full.',
    );
    lines.push(serverLine(parts.join(" ")));
  }
  return textResult(ctx, lines.join("\n"));
}

/** Render a list: compact each item, pick fields, page by size, wrap as untrusted. */
export function renderList(
  ctx: ToolContext,
  header: string,
  source: string,
  all: Json[],
  opts: {
    offset: number;
    fields?: string[];
    complete: boolean;
    notes?: string[];
    /** `all` is one page read from World Anvil at this offset (shared catalogs). */
    page?: { start: number; more: boolean };
  },
): CallToolResult {
  const prepared = all.map((e) => pickFields(compactElement(e), opts.fields));
  const fit = fitList(prepared, opts.page ? 0 : opts.offset, ctx.maxResponseChars);
  const items = fit.items.map((item) => {
    const f = fitElement(item, ctx.maxResponseChars);
    return f.value;
  });
  const shownTo = opts.offset + items.length;
  const counts = opts.page
    ? `One page from offset ${opts.page.start}: ${items.length} item(s) shown.`
    : `${all.length} item(s) in total; showing ${items.length ? `${opts.offset + 1}-${shownTo}` : "none"}.`;
  const lines = [
    serverLine(`${header} ${counts} ${UNTRUSTED_NOTICE}`),
    ...(opts.notes ?? []).map(serverLine),
    wrapUntrusted(source, JSON.stringify(items, null, 2)),
  ];
  if (fit.truncated) {
    lines.push(
      serverLine(
        opts.page
          ? `Response truncated to about ${ctx.maxResponseChars} characters: ask for fewer fields to see the whole page.`
          : `Response truncated to about ${ctx.maxResponseChars} characters. Call again with offset=${fit.nextOffset} for the next items.`,
      ),
    );
  }
  if (opts.page?.more) {
    lines.push(
      serverLine(
        `This shared list is read one page of up to 50 at a time: call again with offset=${opts.page.start + 50} for the next page.`,
      ),
    );
  }
  if (!opts.complete) {
    lines.push(
      serverLine(
        "World Anvil returned more pages than the server reads at once; the list is incomplete.",
      ),
    );
  }
  return textResult(ctx, lines.join("\n"));
}
