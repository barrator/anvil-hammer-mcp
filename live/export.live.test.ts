/**
 * Stage G export test, read-only, in the test world only, through the harness.
 *
 * 1. Exports the test world with wa_export until it is complete (several calls).
 * 2. Compares the manifest with the world's lists: every listed element is
 *    exported or recorded as a failure (kind only).
 * 3. Checks the files: 0600 files, 0700 folders, every element of the test world.
 * 4. A second server with the test world blocked refuses the export before any call.
 * 5. Deletes the local export.
 *
 *   WA_APP_KEY_FILE=/path/app-key WA_AUTH_TOKEN_FILE=/path/auth-token npm run test:live:export
 *
 * Writes live-export-report.json (gitignored) and prints a summary with no real
 * data: counts per type and kinds of failures only.
 */
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterAll, beforeAll, describe, it } from "vitest";
import { AccessPolicy } from "../src/config/access.js";
import type { Config } from "../src/config/index.js";
import { loadSecrets } from "../src/config/secrets.js";
import { DEFAULT_MAX_RESPONSE_CHARS } from "../src/constants.js";
import type { Manifest } from "../src/export/index.js";
import { REGISTRY, scopeOf } from "../src/registry/index.js";
import { createServer } from "../src/server.js";
import { LiveReport } from "./report.js";
import { type LiveSession, openLiveSession } from "./session.js";

const REPORT_FILE = process.env.WA_LIVE_EXPORT_REPORT ?? "live-export-report.json";
const report = new LiveReport();
let s: LiveSession;

function walk(dir: string, out: { files: string[]; dirs: string[] }) {
  out.dirs.push(dir);
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.files.push(p);
  }
  return out;
}

beforeAll(async () => {
  s = await openLiveSession();
  report.hide(s.testWorldId);
});

afterAll(() => {
  if (!s) return;
  report.check(
    "harness refused no call",
    s.guard.refused.length === 0,
    s.guard.refused.join("; ") || undefined,
  );
  // The export holds the test world's content: remove it from the temporary folder.
  rmSync(s.exportDir, { recursive: true, force: true });
  report.write(REPORT_FILE);
  console.log(`\n${report.summary()}\n\nFull report: ${REPORT_FILE}`);
  report.assertAllPassed();
});

describe("live export (read-only)", () => {
  it("exports the test world completely, in several calls", async () => {
    let calls = 0;
    let done = false;
    while (!done && calls < 80) {
      const r = await s.call("wa_export", { world_id: s.testWorldId });
      calls++;
      if (r.isError) {
        report.check(`export call ${calls} answered`, false, r.text);
        return;
      }
      done = /complete:/.test(r.text);
    }
    report.quirks.exportCalls = calls;
    report.check("the export completed", done, `${calls} call(s)`);
    const [stamp] = readdirSync(join(s.exportDir, s.testWorldId));
    const dir = join(s.exportDir, s.testWorldId, stamp as string);
    const m = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")) as Manifest;
    report.check(
      "manifest: complete, nothing pending",
      m.status === "complete" && m.pending.length === 0,
    );
    report.quirks.counts = m.counts;
    const kinds: Record<string, number> = {};
    for (const f of m.failures)
      kinds[`${f.type}:${f.error}`] = (kinds[`${f.type}:${f.error}`] ?? 0) + 1;
    report.quirks.failures = kinds;
    report.quirks.notListable = m.notListable;
    report.quirks.incompleteLists = m.incompleteLists.length;

    // Every element of a world list is exported, or recorded as a failure.
    for (const t of Object.values(REGISTRY)) {
      if (scopeOf(t) !== "world" || t.list?.parentType !== "world" || !t.verbs.includes("list"))
        continue;
      let listed: number;
      try {
        listed = (await s.raw.listAll(t.list.path, s.testWorldId)).items.length;
      } catch {
        continue;
      }
      const exported = m.counts[t.name] ?? 0;
      const failed = m.failures.filter((f) => f.type === t.name).length;
      report.check(
        `${t.name}: every listed element exported or recorded`,
        exported + failed === listed,
        `listed ${listed}, exported ${exported}, failed ${failed}`,
      );
    }

    const tree = walk(dir, { files: [], dirs: [] });
    report.check(
      "files are 0600",
      tree.files.every((f) => (statSync(f).mode & 0o777) === 0o600),
    );
    report.check(
      "folders are 0700",
      tree.dirs.every((d) => (statSync(d).mode & 0o777) === 0o700),
    );
    let foreign = 0;
    for (const f of tree.files) {
      if (f.endsWith("manifest.json")) continue;
      const el = JSON.parse(readFileSync(f, "utf8")) as { world?: { id?: string } };
      if (el.world?.id !== undefined && el.world.id !== s.testWorldId) foreign++;
    }
    report.check("no element of another world", foreign === 0, `${foreign}`);
    report.quirks.files = tree.files.length;
  });

  it("refuses to export the test world once it is blocked, before any call", async () => {
    let calls = 0;
    const config: Config = {
      secrets: loadSecrets(process.env),
      access: new AccessPolicy(new Map([[s.testWorldId, "blocked"]])),
      maxResponseChars: DEFAULT_MAX_RESPONSE_CHARS,
      backupDir: mkdtempSync(join(tmpdir(), "ahm-live-export-b-")),
      indexDir: mkdtempSync(join(tmpdir(), "ahm-live-index-b-")),
      backupRetentionDays: 1,
      logDir: mkdtempSync(join(tmpdir(), "ahm-live-logs-b-")),
      journalRetentionDays: 1,
      maxWritesPerHour: 1000,
      maxBatchWritesPerHour: 1000,
      batchMaxOperations: 25,
      confirmWithUser: "auto",
      exportDir: mkdtempSync(join(tmpdir(), "ahm-live-exports-b-")),
      exportRetentionDays: 1,
      indexSecrets: true,
      indexRetentionDays: 1,
      enableDelete: false,
    };
    const server = createServer(config, {
      clientOptions: {
        fetch: (input, init) => {
          calls++;
          return s.guard.fetch(input, init);
        },
      },
    });
    const [a, b] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "live-export-blocked", version: "0" });
    await Promise.all([server.connect(a), client.connect(b)]);
    const r = await client.callTool({ name: "wa_export", arguments: { world_id: s.testWorldId } });
    const text = (r.content as { text: string }[]).map((x) => x.text).join("\n");
    report.check(
      "blocked: refused like a missing world, before any call",
      /Not found/.test(text) && calls === 0,
    );
    report.check("blocked: nothing written", readdirSync(config.exportDir).length === 0);
  });
});
