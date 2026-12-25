/**
 * Which lists of links does World Anvil store, and do they change the article at
 * the other end (stage L)? In the test world only, through the harness: two
 * MCP-TEST- articles of each template (private drafts), linked to each other,
 * then deleted. For each list of links of each template: set it, read it back,
 * read the linked article for fields that now name this one, then empty it.
 *
 *   WA_APP_KEY_FILE=/path/app-key WA_AUTH_TOKEN_FILE=/path/auth-token npm run test:live:links
 *
 * About 15 minutes (calls are spaced). WA_LIVE_TEMPLATES=person,rank limits the templates tested.
 * WA_LIVE_SINGLES=only tests the single links alone (about 6 minutes), no skips them.
 * Writes live-links-report.json (gitignored): field and template names only.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Json } from "../src/api/client.js";
import { REGISTRY } from "../src/registry/index.js";
import { LINK_TARGETS } from "../src/registry/link-targets.js";
import { refIds, sameValue } from "../src/write/fields.js";
import { errorKind, idOf } from "./observe.js";
import { LiveReport } from "./report.js";
import { type LiveSession, openLiveSession } from "./session.js";
import { type Target, patchTarget, readTarget } from "./try-field.js";

interface LinkResult {
  /** "stored", "ignored", or an error kind. */
  result: string;
  target?: string;
  /** Fields of the linked article that name this one once the link is set. */
  setsOnTarget?: string[];
  /** Other fields of this article that name the target too. */
  alsoSets?: string[];
  /** Does the link change the target's updateDate? */
  touchesTarget?: boolean;
  /** Second write with another article: does it replace the list or add to it? */
  second?: string;
  /** Does sending [] empty the list? */
  emptied?: boolean;
  /** Fields still naming this article on the target once the list was emptied. */
  leftOnTarget?: string[];
}

const templates = REGISTRY.article!.templates!;
const only = process.env.WA_LIVE_TEMPLATES?.split(",");
/** WA_LIVE_SINGLES=only skips the lists, WA_LIVE_SINGLES=no skips the single links. */
const singles = process.env.WA_LIVE_SINGLES;
const singleResults: Record<string, { result: string; target: string; setsOnTarget?: string[] }> =
  {};
const report = new LiveReport();
const results: Record<string, Record<string, LinkResult>> = {};
const articles: Record<string, [string, string]> = {};
const cache = new Map<string, Json>();
let s: LiveSession;

const target = (id: string): Target => ({ raw: s.raw, path: "article", id, granularity: "2" });
const names = (el: Json, id: string) =>
  Object.keys(el).filter((k) => el[k] && refIds(el[k])?.includes(id));

beforeAll(async () => {
  s = await openLiveSession();
  report.hide(s.testWorldId);
  for (const t of Object.keys(LINK_TARGETS)) {
    const pair: string[] = [];
    for (const n of [1, 2]) {
      const made = await s.raw.request<Json>("PUT", "article", undefined, {
        title: `${s.tag}${t}-${n}`,
        // World Anvil refuses this one in lowercase.
        templateType: t === "militaryconflict" ? "militaryConflict" : t,
        world: { id: s.testWorldId },
        state: "private",
        isDraft: true,
      });
      pair.push(idOf(made)!);
    }
    report.hide(...pair);
    articles[t] = pair as [string, string];
  }
});

afterAll(async ({}, file) => {
  if (!s) return;
  let deleted = 0;
  const all = Object.values(articles).flat();
  for (const id of all)
    await s.raw.request("DELETE", "article", { id }).then(
      () => deleted++,
      () => undefined,
    );
  report.check(`cleanup: ${deleted} of ${all.length} articles deleted`, deleted === all.length);
  report.check("harness refused no call", s.guard.refused.length === 0, s.guard.refused.join("; "));
  report.quirks.links = results;
  report.quirks.singles = singleResults;
  s.temp.finish(report, file);
  report.write("live-links-report.json");
  const n: Record<string, number> = {};
  for (const r of Object.values(results).flatMap((x) => Object.values(x)))
    n[r.result] = (n[r.result] ?? 0) + 1;
  report.check(`links tested: ${JSON.stringify(n)}`, true);
  for (const c of report.checks)
    console.log(`${c.ok ? "PASS" : "FAIL"}  ${c.name} ${c.detail ?? ""}`);
  report.assertAllPassed();
});

describe("live lists of links", () => {
  it.skipIf(singles === "only")(
    "sets, reads back and empties every list of links",
    async () => {
      expect(Object.keys(articles).length).toBe(Object.keys(LINK_TARGETS).length);
      for (const [t, fields] of Object.entries(LINK_TARGETS)) {
        if (only && !only.includes(t)) continue;
        const [host] = articles[t]!;
        const self = target(host);
        results[t] = {};
        let secondDone = false;
        for (const [field, wanted] of Object.entries(fields)) {
          if (templates[t]!.fields[field]?.kind !== "refs") continue;
          let out: LinkResult = { result: "not tested" };
          for (const w of wanted) {
            const other = articles[w]![1];
            try {
              const beforeSelf = cache.get(host) ?? (await readTarget(self));
              const beforeOther = cache.get(other) ?? (await readTarget(target(other)));
              await patchTarget(self, { [field]: [{ id: other }] });
              const after = await readTarget(self);
              const stored = refIds(after[field])?.includes(other) ?? false;
              out = { result: stored ? "stored" : "ignored", target: w };
              cache.set(host, after);
              if (!stored) continue;
              const far = await readTarget(target(other));
              const had = names(beforeOther, host);
              const hadSelf = names(beforeSelf, other);
              out.setsOnTarget = names(far, host).filter((k) => !had.includes(k));
              out.alsoSets = names(after, other).filter((k) => k !== field && !hadSelf.includes(k));
              out.touchesTarget = !sameValue(beforeOther.updateDate, far.updateDate);
              if (!secondDone && w !== t) {
                secondDone = true;
                const third = articles[w]![0];
                await patchTarget(self, { [field]: [{ id: third }] });
                const ids = refIds((await readTarget(self))[field]) ?? [];
                out.second = ids.includes(third)
                  ? ids.includes(other)
                    ? "adds"
                    : "replaces"
                  : "ignored";
              }
              await patchTarget(self, { [field]: [] });
              const emptied = await readTarget(self);
              out.emptied = !(refIds(emptied[field])?.length ?? 0);
              cache.set(host, emptied);
              const farAfter = await readTarget(target(other));
              out.leftOnTarget = names(farAfter, host).filter((k) => !had.includes(k));
              cache.set(other, farAfter);
              break;
            } catch (e) {
              out = { result: errorKind(e), target: w };
              cache.delete(host);
            }
          }
          results[t][field] = out;
          report.quirks.links = results;
        }
        report.write("live-links-report.json");
        console.log(`${t}: ${Object.keys(results[t]).length} list(s) tested`);
      }
    },
    2_400_000,
  );

  // Which list of the linked article does a single link fill (an organization's `people`…)?
  it.skipIf(singles === "no")(
    "sets every single link and reads the linked article",
    async () => {
      for (const [t, fields] of Object.entries(LINK_TARGETS)) {
        if (only && !only.includes(t)) continue;
        const host = articles[t]![0];
        for (const [field, wanted] of Object.entries(fields)) {
          if (templates[t]!.fields[field]?.kind !== "ref") continue;
          for (const w of wanted) {
            const other = articles[w]![1];
            const key = `${t}.${field}->${w}`;
            try {
              const had = names(await readTarget(target(other)), host);
              await patchTarget(target(host), { [field]: { id: other } });
              const now = names(await readTarget(target(other)), host);
              singleResults[key] = {
                result: "sent",
                target: w,
                setsOnTarget: now.filter((k) => !had.includes(k)),
              };
              await patchTarget(target(host), { [field]: null });
            } catch (e) {
              singleResults[key] = { result: errorKind(e), target: w };
            }
          }
        }
      }
    },
    1_200_000,
  );
});
