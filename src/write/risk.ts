/**
 * Risky writes (stage L): allowed and never held back by the server. A field
 * with a `risk` in the registry (a world's scripts, a secret's author…) is
 * described: in the tools' descriptions, in wa_describe, in a dry run and in the
 * result. The assistant asks the user in the conversation before writing it.
 */
import type { Json } from "../api/client.js";
import { REGISTRY } from "../registry/index.js";
import type { TypeDef } from "../registry/types.js";
import { knownFields } from "./fields.js";

/** What may happen when this body is sent, one line per risky field. */
export function risksOf(def: TypeDef, template: string | undefined, body: Json): string[] {
  const known = knownFields(def, template);
  return Object.keys(body).flatMap((k) => {
    const risk = known[k]?.risk;
    return risk ? [`${k}: ${risk}`] : [];
  });
}

/** Every risky field by type (or of one type), for the tools' descriptions. */
export function riskyFields(type?: string): string {
  return Object.values(REGISTRY)
    .filter((t) => t.verbs.includes("update") && (!type || t.name === type))
    .map((t) => {
      const names = Object.keys(t.fields).filter((k) => t.fields[k]?.risk);
      return names.length ? `${t.name} (${names.join(", ")})` : "";
    })
    .filter(Boolean)
    .join("; ");
}
