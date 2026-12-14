/**
 * Template probe, read-only (stage B, widened in stage H). Reads every article
 * of the test world and, when the live config names one, of the probe world,
 * at granularity 2 (World Anvil returns every field of a template, empty ones
 * as null), and maps every template present: field names, the kind of each
 * filled value, what links point to, and how that compares with the registry.
 * Articles whose title starts with _discovery follow the discovery convention
 * (every field holds the editor's label): the report keeps those labels. No
 * other value is recorded.
 *
 *   WA_APP_KEY_FILE=/path/app-key WA_AUTH_TOKEN_FILE=/path/auth-token npm run test:live:templates
 *
 * Writes live-template-report.json (gitignored): the map, and a "promotion"
 * section for observed.ts. Prints a summary with names and counts only.
 */
import { writeFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { type Json, WorldAnvilClient } from "../src/api/client.js";
import { loadSecrets } from "../src/config/secrets.js";
import { REGISTRY } from "../src/registry/index.js";
import { Ledger, createGuardedFetch, loadLiveConfig } from "./harness.js";
import { analyzeTemplates, mapTemplates } from "./template-analysis.js";

const REPORT_FILE = process.env.WA_LIVE_TEMPLATE_REPORT ?? "live-template-report.json";
/** Safety cap, both worlds together: at 750 ms per call, 2,000 articles take about 25 minutes. */
const MAX_ARTICLES = 2000;

let client: WorldAnvilClient;
let guard: ReturnType<typeof createGuardedFetch>;
let worlds: { role: "test" | "probe"; id: string }[];

beforeAll(() => {
  for (const v of ["WA_APP_KEY_FILE", "WA_AUTH_TOKEN_FILE"]) {
    if (!process.env[v]) throw new Error(`Live tests read keys from files only: set ${v}.`);
  }
  const secrets = loadSecrets(process.env);
  const live = loadLiveConfig();
  worlds = [
    { role: "test", id: live.testWorldId },
    ...(live.probeWorldId ? [{ role: "probe" as const, id: live.probeWorldId }] : []),
  ];
  // Read-only: the only kind of run that may read the probe world.
  guard = createGuardedFetch(fetch, {
    testWorldId: live.testWorldId,
    ledger: new Ledger(live.ledgerFile),
    readOnly: true,
    ...(live.probeWorldId ? { probeWorldId: live.probeWorldId } : {}),
  });
  client = new WorldAnvilClient(secrets, { fetch: guard.fetch });
});

const idOf = (a: Json) =>
  typeof a.id === "string" ? a.id : typeof a.id === "number" ? String(a.id) : undefined;

describe("template probe", () => {
  it("maps every template of the test world and the probe world", async () => {
    const bodies: Json[] = [];
    const perWorld: Record<string, Json> = {};
    for (const w of worlds) {
      const { items, complete } = await client.listAll("world/articles", w.id);
      const ids = items
        .map(idOf)
        .filter((id): id is string => id !== undefined)
        .slice(0, Math.max(0, MAX_ARTICLES - bodies.length));
      for (const id of ids)
        bodies.push(await client.request<Json>("GET", "article", { id, granularity: "2" }));
      perWorld[w.role] = {
        articlesListed: items.length,
        articlesRead: ids.length,
        capped: ids.length < items.length,
        listComplete: complete,
      };
    }

    const map = mapTemplates(bodies);
    // What observed.ts may take, in its usual form: fields, and the one JSON kind seen when a value existed.
    const analysis = analyzeTemplates(bodies, Object.keys(REGISTRY.article!.fields));
    const promotion = Object.fromEntries(
      Object.entries(analysis.templates).map(([t, info]) => [
        t,
        {
          fields: Object.keys(info.specific),
          kinds: Object.fromEntries(
            Object.entries(info.specific)
              .map(([f, s]) => [f, s.kinds.filter((k) => k !== "null")] as const)
              .filter(([, k]) => k.length === 1)
              .map(([f, k]) => [f, k[0]]),
          ),
        },
      ]),
    );
    const report = {
      generatedAt: new Date().toISOString(),
      worlds: perWorld,
      articlesRead: bodies.length,
      harnessRefused: guard.refused.length,
      map,
      promotion,
    };
    writeFileSync(REPORT_FILE, JSON.stringify(report, null, 2) + "\n");

    const labels = (fields: Record<string, { label?: string }>) =>
      Object.values(fields).filter((f) => f.label !== undefined).length;
    const lines = [
      "Template probe — names and counts only (labels are in the report)",
      ...Object.entries(perWorld).map(
        ([role, w]) =>
          `${role} world: articles listed ${String(w.articlesListed)}, read ${String(w.articlesRead)}${w.capped ? " (capped)" : ""}`,
      ),
      `discovery articles: ${map.discoveryArticles}; harness refused ${guard.refused.length}`,
      `generic: ${Object.keys(map.generic.fields).length} field(s), ${map.generic.notInRegistry.length} not in the registry, ${map.generic.kindDiffers.length} kind difference(s), ${labels(map.generic.fields)} label(s)`,
      "",
    ];
    for (const [t, m] of Object.entries(map.templates))
      lines.push(
        `${t}${m.inRegistry ? "" : " (not in the registry)"} — ${m.articles} article(s), ` +
          `${Object.keys(m.fields).length} field(s), ${m.notInRegistry.length} not in the registry, ` +
          `${m.kindDiffers.length} kind difference(s), ${m.notReturned.length} registry field(s) not returned, ` +
          `${labels(m.fields)} label(s)`,
      );
    console.log(`\n${lines.join("\n")}\n\nFull report: ${REPORT_FILE}`);

    // Any harness refusal fails the run.
    if (guard.refused.length) throw new Error(`Harness refused ${guard.refused.length} call(s).`);
    expect(guard.refused).toEqual([]);
    expect(bodies.length).toBeGreaterThan(0);
  });
});
