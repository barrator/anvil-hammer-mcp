/**
 * Internal-ID fields (an organization's or a location's type) given by name in
 * a write: resolved to the ID learned in the discovered-ID cache, before
 * anything is sent. A name World Anvil would receive as text is ignored by it
 * (200, nothing stored), so an unknown name is refused instead.
 */
import type { Json } from "../api/client.js";
import type { TypeDef } from "../registry/types.js";
import { ToolError } from "../tools/context.js";
import { knownFields } from "../write/fields.js";
import type { IdCache } from "./cache.js";

/**
 * An article's template: its templateType when present (a single article),
 * else its entityClass ("Organization", "Settlement"…): list entries carry no
 * templateType (seen live on world/articles). Lowercase, spaces removed.
 */
export function templateOf(element: {
  templateType?: unknown;
  entityClass?: unknown;
}): string | undefined {
  for (const v of [element.templateType, element.entityClass])
    if (typeof v === "string" && v.trim()) return v.toLowerCase().replace(/\s+/g, "");
  return undefined;
}

/** First part of a field key: the article template, else the element type. */
export function ownerOf(
  type: string,
  element: { templateType?: unknown; entityClass?: unknown },
): string {
  if (type !== "article") return type;
  return templateOf(element) ?? "article";
}

/** Learn the internal references of an element the server was allowed to read. */
export function learnFrom(ids: IdCache, type: string, element: Json): number {
  return ids.learn(ownerOf(type, element), element);
}

export function resolveInternalNames(
  ids: IdCache,
  def: TypeDef,
  template: string | undefined,
  body: Json,
): { body: Json; notes: string[] } {
  const known = knownFields(def, template);
  const owner = ownerOf(def.name, { templateType: template ?? "article" });
  const out: Json = { ...body };
  const notes: string[] = [];
  for (const [k, v] of Object.entries(body)) {
    const f = known[k];
    if (!f || f.kind !== "ref" || f.refType !== "internal") continue;
    const given =
      typeof v === "string"
        ? v
        : v && typeof v === "object" && !Array.isArray(v) && typeof (v as Json).id === "string"
          ? ((v as Json).id as string)
          : undefined;
    if (given === undefined || !given.trim()) continue;
    const r = ids.resolve(`${owner}.${k}`, given);
    if ("asIs" in r) {
      if (typeof v === "string") out[k] = { id: given.trim() };
      continue;
    }
    if ("error" in r) throw new ToolError(`Refused: ${k}: ${r.error} Nothing was sent.`);
    out[k] = { id: r.id };
    notes.push(
      `${k}: "${given}" is the ${r.kind} "${r.title}" (ID ${r.id}, learned from what this server read).`,
    );
  }
  return { body: out, notes };
}
