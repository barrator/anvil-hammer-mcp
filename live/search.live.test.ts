/**
 * Stage F search test, in the test world only, through the harness.
 *
 * 1. Builds the test world's search index with wa_search refresh: true (read-only).
 * 2. Creates one MCP-TEST- article holding a word made up for this run, and
 *    finds it with wa_search without a refresh (the write updates the index).
 * 3. Opens a second server on the same index folder with the test world
 *    BLOCKED: its index must be deleted at startup, the search must return
 *    nothing from it, and a refresh of it must be refused before any call.
 * 4. Deletes the article (backed up first) and checks it left the index.
 *
 *   WA_APP_KEY_FILE=/path/app-key WA_AUTH_TOKEN_FILE=/path/auth-token npm run test:live:search
 *
 * If it stops halfway, npm run test:live:cleanup deletes what is left in the ledger.
 * Writes live-search-report.json (gitignored) and prints a summary with no real data:
 * counts only, never a title, a text or the made-up word.
 */
import { randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterAll, beforeAll, describe, it } from "vitest";
import { AccessPolicy } from "../src/config/access.js";
import type { Config } from "../src/config/index.js";
import { loadSecrets } from "../src/config/secrets.js";
import { DEFAULT_MAX_RESPONSE_CHARS } from "../src/constants.js";
import { createServer } from "../src/server.js";
import { LiveReport } from "./report.js";
import { type Call, type LiveSession, createdId, openLiveSession } from "./session.js";

const REPORT_FILE = process.env.WA_LIVE_SEARCH_REPORT ?? "live-search-report.json";
const report = new LiveReport();
let s: LiveSession;
let articleId: string | undefined;
let deleted = false;
// Letters only, so that it reads as one word; never written to the report.
const WORD = `mcpz${[...randomBytes(8)].map((b) => String.fromCharCode(97 + (b % 26))).join("")}`;

type Hit = { type: string; id: string; world: string; matchedIn: string[] };
function hitsOf(text: string): Hit[] {
  const m =
    /<untrusted_world_content source="search">\n([\s\S]*?)\n<\/untrusted_world_content>/.exec(text);
  return m ? (JSON.parse(m[1] as string) as Hit[]) : [];
}
const indexFile = () => join(s.indexDir, "search", `${s.testWorldId}.json`);

/** A second server on the same index folder, with the test world blocked. Counts its calls. */
async function blockedServer(): Promise<{ call: Call; calls: () => number }> {
  let calls = 0;
  const fetchCounted: typeof fetch = (input, init) => {
    calls++;
    return s.guard.fetch(input, init);
  };
  const config: Config = {
    secrets: loadSecrets(process.env),
    access: new AccessPolicy(new Map([[s.testWorldId, "blocked"]])),
    maxResponseChars: DEFAULT_MAX_RESPONSE_CHARS,
    backupDir: mkdtempSync(join(tmpdir(), "ahm-live-search-b-")),
    indexDir: s.indexDir,
    backupRetentionDays: 1,
    logDir: mkdtempSync(join(tmpdir(), "ahm-live-logs-")),
    journalRetentionDays: 1,
    maxWritesPerHour: 1000,
    maxBatchWritesPerHour: 1000,
    batchMaxOperations: 25,
    confirmWithUser: "auto",
    confirmTimeoutSeconds: 120,
    exportDir: mkdtempSync(join(tmpdir(), "ahm-live-exports-")),
    exportRetentionDays: 1,
    modelPrefix: "_template_",
    indexSecrets: true,
    indexRetentionDays: 1,
    enableDelete: false,
  };
  const server = createServer(config, { clientOptions: { fetch: fetchCounted } });
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "live-search-blocked", version: "0" });
  await Promise.all([server.connect(a), client.connect(b)]);
  const call: Call = async (name, args = {}) => {
    const r = await client.callTool({ name, arguments: args });
    return {
      isError: r.isError === true,
      text: (r.content as { text: string }[]).map((x) => x.text).join("\n"),
    };
  };
  return { call, calls: () => calls };
}

beforeAll(async () => {
  s = await openLiveSession();
  report.hide(s.testWorldId, WORD);
});

afterAll(async () => {
  if (!s) return;
  if (articleId && !deleted) {
    report.hide(articleId);
    await s.call("wa_get", { type: "article", id: articleId }).catch(() => undefined);
    const r = await s.call("wa_delete", { type: "article", id: articleId });
    report.check(
      "cleanup: article deleted, backed up first",
      !r.isError && /-delete\.json/.test(r.text),
      r.isError ? r.text : undefined,
    );
  }
  report.check(
    "harness refused no call",
    s.guard.refused.length === 0,
    s.guard.refused.join("; ") || undefined,
  );
  // The index holds the test world's text: remove it from the temporary folder.
  rmSync(join(s.indexDir, "search"), { recursive: true, force: true });
  report.write(REPORT_FILE);
  console.log(`\n${report.summary()}\n\nFull report: ${REPORT_FILE}`);
  report.assertAllPassed();
});

describe("live search", () => {
  it("builds the test world's index (read-only)", async () => {
    let calls = 0;
    let done = false;
    while (!done && calls < 50) {
      const r = await s.call("wa_search", { refresh: true, world_id: s.testWorldId });
      calls++;
      if (r.isError) {
        report.check(`refresh call ${calls} answered`, false, r.text);
        return;
      }
      done = /Every element is indexed/.test(r.text);
    }
    report.quirks.refreshCalls = calls;
    report.check("the index was built", done, `${calls} call(s)`);
    const idx = JSON.parse(readFileSync(indexFile(), "utf8")) as {
      elements: Record<string, { type: string; text?: Record<string, string> }>;
    };
    const byType: Record<string, number> = {};
    let withText = 0;
    for (const e of Object.values(idx.elements)) {
      byType[e.type] = (byType[e.type] ?? 0) + 1;
      if (Object.keys(e.text ?? {}).length) withText++;
    }
    report.quirks.indexedElements = byType;
    report.quirks.elementsWithText = withText;
    report.check("the index holds the test world's elements", Object.keys(idx.elements).length > 0);
  });

  it("finds a word written by the server, without a refresh", async () => {
    const r = await s.call("wa_create_article", {
      world_id: s.testWorldId,
      title: `${s.tag}search`,
      fields: { content: `This invented text holds the word ${WORD} once.` },
    });
    articleId = r.isError ? undefined : createdId(r.text);
    report.check(
      "create: article with the word",
      Boolean(articleId),
      r.isError ? r.text : undefined,
    );
    if (!articleId) return;
    report.hide(articleId);
    const found = hitsOf((await s.call("wa_search", { query: WORD })).text);
    report.check(
      "search: the word is found in the new article's content",
      found.length === 1 && found[0]?.id === articleId && found[0].matchedIn.includes("content"),
      `${found.length} hit(s)`,
    );
    // The next refresh should not need to read the article again (same updateDate in the list).
    const again = await s.call("wa_search", { refresh: true, world_id: s.testWorldId });
    report.quirks.readOnRefreshAfterOwnWrite = Number(
      /read (\d+) element/.exec(again.text)?.[1] ?? -1,
    );
  });

  it("returns nothing from the test world once it is blocked", async () => {
    if (!existsSync(indexFile())) {
      report.check("the index file exists before the blocked server starts", false);
      return;
    }
    const b = await blockedServer();
    report.check("blocked: the world's index was deleted at startup", !existsSync(indexFile()));
    const r = await b.call("wa_search", { query: WORD });
    report.check(
      "blocked: the search returns nothing from the world",
      hitsOf(r.text).length === 0 && !r.text.includes(s.testWorldId),
    );
    const before = b.calls();
    const refresh = await b.call("wa_search", { refresh: true, world_id: s.testWorldId });
    report.check(
      "blocked: a refresh is refused like a missing world, before any call",
      /Not found/.test(refresh.text) && b.calls() === before,
    );
  });

  it("drops the article from the index when it is deleted", async () => {
    if (!articleId) return;
    await s.call("wa_get", { type: "article", id: articleId });
    const d = await s.call("wa_delete", { type: "article", id: articleId });
    deleted = !d.isError && /-delete\.json/.test(d.text);
    report.check(
      "delete: article deleted, backed up first",
      deleted,
      d.isError ? d.text : undefined,
    );
    const found = hitsOf((await s.call("wa_search", { query: WORD })).text);
    report.check("search: the word is gone after the delete", found.length === 0);
  });
});
