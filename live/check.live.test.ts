/**
 * Stage G consistency check test, read-only, in the test world only, through the harness.
 *
 * 1. Exports the test world with wa_export until it is complete.
 * 2. wa_check on that export, from a second server that counts its calls:
 *    no call to World Anvil, nothing written, the export's age, a count per
 *    kind of problem (the report keeps the counts only).
 * 3. No text of the export appears in the answer.
 * 4. With WA_INDEX_SECRETS=false: nothing from secrets' text, only their link
 *    to an article.
 * 5. With the test world blocked: refused like a missing world.
 * 6. Deletes the local export and the temporary folders.
 *
 * Seed problems by hand in the test world before the run (an article without
 * a category, a mention of a deleted article…) and compare with the counts.
 *
 *   WA_APP_KEY_FILE=/path/app-key WA_AUTH_TOKEN_FILE=/path/auth-token npm run test:live:check
 *
 * Writes live-check-report.json (gitignored) and prints a summary with no real
 * data: counts per kind of problem only.
 */
import { readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, it } from "vitest";
import type { Json } from "../src/api/client.js";
import { CHECK_KINDS } from "../src/check/index.js";
import { templateOf } from "../src/ids/resolve.js";
import { REGISTRY } from "../src/registry/index.js";
import { plainText } from "../src/search/index.js";
import { knownFields } from "../src/write/fields.js";
import { LiveReport } from "./report.js";
import { type ExtraServer, type LiveSession, openExtraServer, openLiveSession } from "./session.js";

const REPORT_FILE = process.env.WA_LIVE_CHECK_REPORT ?? "live-check-report.json";
const report = new LiveReport();
let s: LiveSession;
const extras: ExtraServer[] = [];

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) files(p, out);
    else out.push(p);
  }
  return out;
}

/** Counts per kind, from the server lines of the answer. */
function counts(text: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const m of text.matchAll(/^\[anvil-hammer-mcp\] +([a-z_]+): (\d+) \(/gm))
    out[m[1] as string] = Number(m[2]);
  return out;
}

function untrusted(text: string): Record<string, { items: Json[] }> {
  const m =
    /<untrusted_world_content source="[^"]*">\n([\s\S]*?)\n<\/untrusted_world_content>/.exec(text);
  return m ? (JSON.parse(m[1] as string) as Record<string, { items: Json[] }>) : {};
}

async function extra(levels: Map<string, "read_only" | "blocked">, indexSecrets = true) {
  const x = await openExtraServer(s.temp, levels, { exportDir: s.exportDir, indexSecrets });
  extras.push(x);
  return x;
}

beforeAll(async () => {
  s = await openLiveSession();
  report.hide(s.testWorldId);
});

afterAll(({}, file) => {
  if (!s) return;
  report.check(
    "harness refused no call",
    s.guard.refused.length === 0,
    s.guard.refused.join("; ") || undefined,
  );
  for (const x of extras) x.close();
  // The export holds the test world's content: remove it, the exports folder itself included.
  rmSync(s.exportDir, { recursive: true, force: true });
  // Temporary folders: deleted when everything passed, kept (path in the summary) otherwise.
  s.temp.finish(report, file);
  report.write(REPORT_FILE);
  console.log(`\n${report.summary()}\n\nFull report: ${REPORT_FILE}`);
  report.assertAllPassed();
});

describe("live consistency check (read-only)", () => {
  let dir = "";

  it("exports the test world", async () => {
    let done = false;
    for (let calls = 0; !done && calls < 80; calls++) {
      const r = await s.call("wa_export", { world_id: s.testWorldId });
      if (r.isError) {
        report.check("export answered", false, r.text);
        return;
      }
      done = /complete:/.test(r.text);
    }
    report.check("the export completed", done);
    const [stamp] = readdirSync(join(s.exportDir, s.testWorldId));
    dir = join(s.exportDir, s.testWorldId, stamp as string);
  });

  it("checks the export without any call and without writing anything", async () => {
    if (!dir) return;
    const before = files(dir).length;
    const x = await extra(new Map([[s.testWorldId, "read_only"]]));
    const r = await x.call("wa_check", { world_id: s.testWorldId });
    report.check("wa_check answered", !r.isError, r.isError ? r.text : undefined);
    report.check("no call to World Anvil", x.calls() === 0, `${x.calls()}`);
    report.check("the export is unchanged", files(dir).length === before);
    report.check(
      "the answer gives the export's age",
      /on its export finished \d+ (min|h|d) ago/.test(r.text),
    );
    const found = counts(r.text);
    report.check(
      "every kind of problem is counted",
      CHECK_KINDS.every((k) => typeof found[k] === "number"),
    );
    report.quirks.findings = found;
    const body = untrusted(r.text);
    report.check(
      "the findings are in an untrusted block",
      Object.values(found).every((n) => n === 0) || Object.keys(body).length > 0,
    );
    report.quirks.secretFindingsFromText = (body.missing_target?.items ?? []).filter(
      (i) => i.type === "secret" && i.field !== "article",
    ).length;

    // No text of the export in the answer: a 40-character passage from the middle of every long text field.
    let samples = 0;
    let leaked = 0;
    for (const f of files(dir)) {
      const type = f.split("/").at(-2) as string;
      const def = REGISTRY[type];
      if (!def || f.endsWith("manifest.json")) continue;
      const el = JSON.parse(readFileSync(f, "utf8")) as Json;
      const template = type === "article" ? templateOf(el) : undefined;
      for (const [name, fd] of Object.entries(knownFields(def, template))) {
        if (!fd.bbcode || typeof el[name] !== "string") continue;
        const plain = plainText(el[name]);
        if (plain.length < 60) continue;
        const mid = Math.floor(plain.length / 2);
        samples++;
        if (r.text.includes(plain.slice(mid - 20, mid + 20))) leaked++;
      }
    }
    report.quirks.textSamples = samples;
    report.check("no text of the export in the answer", leaked === 0, `${leaked}/${samples}`);
  });

  it("leaves secrets' text alone with WA_INDEX_SECRETS=false", async () => {
    if (!dir) return;
    const x = await extra(new Map([[s.testWorldId, "read_only"]]), false);
    const r = await x.call("wa_check", { world_id: s.testWorldId });
    report.check("secrets off: said so", /Secrets' text is not analysed/.test(r.text));
    const items = untrusted(r.text).missing_target?.items ?? [];
    report.check(
      "secrets off: only their link to an article",
      items.every((i) => i.type !== "secret" || i.field === "article"),
    );
    report.check("secrets off: no call to World Anvil", x.calls() === 0);
  });

  it("refuses a blocked test world like a missing one", async () => {
    if (!dir) return;
    const x = await extra(new Map([[s.testWorldId, "blocked"]]));
    const r = await x.call("wa_check", { world_id: s.testWorldId });
    report.check(
      "blocked: refused like a missing world, nothing shown",
      /Not found/.test(r.text) && !r.text.includes("<untrusted_world_content") && x.calls() === 0,
    );
  });
});
