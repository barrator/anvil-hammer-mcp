/**
 * learn_ids: read the articles that carry an internal-ID field (an organization's
 * or a location's type) at granularity 2, in worlds the server may read, to fill
 * the discovered-ID cache. Bounded per call and resumable: articles already read
 * at the same updateDate are skipped.
 */
import { type Json, WorldAnvilApiError } from "../api/client.js";
import { REGISTRY } from "../registry/index.js";
import { normalizeUpdateDate } from "../session.js";
import type { ToolContext } from "../tools/context.js";
import { learnFrom, templateOf } from "./resolve.js";

/** Articles read per call (about 750 ms each). */
export const LEARN_BUDGET = 40;

/** Templates with at least one internal-ID field: the ones worth reading. */
export function templatesWithInternalIds(): string[] {
  return Object.entries(REGISTRY.article?.templates ?? {})
    .filter(([, t]) => Object.values(t.fields).some((f) => f.refType === "internal"))
    .map(([name]) => name)
    .sort();
}

export interface LearnReport {
  worlds: number;
  read: number;
  learned: number;
  /** Candidate articles left for the next call. */
  left: number;
}

export async function learnIds(
  ctx: ToolContext,
  worldIds: string[],
  budget = LEARN_BUDGET,
): Promise<LearnReport> {
  const wanted = new Set(templatesWithInternalIds());
  const report: LearnReport = { worlds: worldIds.length, read: 0, learned: 0, left: 0 };
  for (const worldId of worldIds) {
    // Access is checked before any call that targets the world.
    if (!ctx.access.canRead(worldId)) continue;
    const { items } = await ctx.client.listAll("world/articles", worldId);
    for (const it of items) {
      const id = typeof it.id === "string" ? it.id : undefined;
      // List entries have no templateType: the template is in entityClass ("Organization").
      const tpl = templateOf(it);
      if (!id || !tpl || !wanted.has(tpl)) continue;
      const seenAt = normalizeUpdateDate(it.updateDate) ?? "";
      if (seenAt && ctx.ids.scannedAt(id) === seenAt) continue;
      if (report.read >= budget) {
        report.left++;
        continue;
      }
      let el: Json;
      try {
        el = await ctx.client.request<Json>("GET", "article", { id, granularity: "2" });
      } catch (err) {
        // Deleted between the list and the read: skip it.
        if (err instanceof WorldAnvilApiError && err.kind === "not_found") continue;
        throw err;
      }
      // The article was listed under a readable world; its own world must say the same.
      const w = el.world && typeof el.world === "object" ? (el.world as Json).id : undefined;
      if (typeof w === "string" && !ctx.access.canRead(w)) continue;
      report.learned += learnFrom(ctx.ids, "article", el);
      ctx.ids.markScanned(id, seenAt || (normalizeUpdateDate(el.updateDate) ?? "read"));
      report.read++;
    }
  }
  return report;
}
