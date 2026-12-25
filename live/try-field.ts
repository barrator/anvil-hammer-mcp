/** Does World Anvil store a value sent in one field? Write, read back, compare, put the original back (stage L). */
import type { Json, WorldAnvilClient } from "../src/api/client.js";
import type { FieldKind } from "../src/registry/types.js";
import { sameValue } from "../src/write/fields.js";
import { errorKind } from "./observe.js";

export interface FieldResult {
  /** "stored", "ignored", "different" (stored as something else) or an error kind. */
  result: string;
  /** Shape of the value that was stored, or of the last one tried: never the value. */
  sent: string;
  /** What came back instead (its shape), or World Anvil's reason; IDs masked. */
  detail?: string;
  /** Was the original value there again after it was sent back? */
  restored?: boolean;
}

export interface Target {
  raw: WorldAnvilClient;
  path: string;
  id: string;
  granularity: string;
}

export const readTarget = (t: Target) =>
  t.raw.request<Json>("GET", t.path, { id: t.id, granularity: t.granularity });
export const patchTarget = (t: Target, body: Json) =>
  t.raw.request<Json>("PATCH", t.path, { id: t.id }, body);

/** An error message with every ID masked and the call's route kept. */
export const reasonOf = (e: unknown): string =>
  (e instanceof Error ? e.message : String(e))
    .replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, "<id>")
    .replace(/\b\d{4,}\b/g, "<n>")
    .slice(0, 240);

const shape = (v: unknown): string =>
  Array.isArray(v)
    ? `[${v.length ? shape(v[0]) : ""}]`
    : v && typeof v === "object"
      ? `{${Object.keys(v).join(",")}}`
      : typeof v;

/** A value as it is sent: references by their id only. */
export function asSent(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(asSent);
  if (v && typeof v === "object") {
    const id = (v as Json).id;
    if (id === -1) return null;
    if (typeof id === "string" || typeof id === "number") return { id };
  }
  return v ?? null;
}

/** Test values for a kind, the first one that differs from the current value is the most telling. */
export function candidates(kind: FieldKind, current: unknown): unknown[] {
  switch (kind) {
    case "boolean":
      return [!(current === true || current === 1), current === true || current === 1];
    case "integer":
      return [current === 7 ? 8 : 7];
    case "date":
      return [
        "2001-02-03 00:00:00",
        { date: "2001-02-03 00:00:00.000000", timezone_type: 3, timezone: "UTC" },
      ];
    case "object":
      return [{ mcpTest: "yes" }, '{"mcpTest":"yes"}'];
    case "string":
      return ["mcp-test"];
    default:
      return [];
  }
}

/** Try each candidate until one is stored, then send the original back. */
export async function tryField(
  t: Target,
  field: string,
  values: unknown[],
  before: Json,
): Promise<FieldResult> {
  let out: FieldResult = { result: "not tested", sent: "" };
  for (const v of values) {
    if (sameValue(v, before[field])) continue;
    try {
      await patchTarget(t, { [field]: v });
      const got = (await readTarget(t))[field];
      const result = sameValue(v, got)
        ? "stored"
        : sameValue(before[field], got)
          ? "ignored"
          : "different";
      out = {
        result,
        sent: shape(v),
        ...(result === "different" ? { detail: `came back as ${shape(got)}` } : {}),
      };
    } catch (e) {
      out = { result: errorKind(e), sent: shape(v), detail: reasonOf(e) };
    }
    if (out.result === "stored") break;
  }
  if (out.result === "not tested" || out.result === "ignored") return out;
  return { ...out, restored: await putBack(t, field, before[field]) };
}

/** Send an original value back and check it; an empty one is tried as null, then as "". */
export async function putBack(t: Target, field: string, original: unknown): Promise<boolean> {
  const first = asSent(original);
  for (const v of first === null ? [null, ""] : [first]) {
    try {
      if (sameValue((await readTarget(t))[field], original)) return true;
      await patchTarget(t, { [field]: v });
      if (sameValue((await readTarget(t))[field], original)) return true;
    } catch {
      // Refused: try the next form; the caller reports what is not restored.
    }
  }
  return false;
}
