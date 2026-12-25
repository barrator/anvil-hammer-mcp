/**
 * An element's author (stage K). World Anvil accepts any user of the site as
 * an author, even one with no role in the world (seen live), so this server
 * checks it: the new author must be the world's owner or one of its listed
 * co-authors, given by username or by user ID. The list is read from the
 * world itself (granularity 1) and kept for a minute in the session.
 */
import type { Json } from "../api/client.js";
import type { TypeDef } from "../registry/types.js";
import { refId } from "../resolver.js";
import type { SessionState } from "../session.js";
import { type ToolContext, ToolError } from "../tools/context.js";
import { knownFields } from "./fields.js";

export const MEMBERS_TTL_MS = 60_000;

export interface WorldMember {
  id: string;
  /** As World Anvil returns it: what a given username is compared with. */
  username: string;
  /** The same, made safe for a server line. */
  name: string;
  owner: boolean;
}

const cache = new WeakMap<SessionState, Map<string, { at: number; members: WorldMember[] }>>();

/** A username in a server line: one short line, whatever World Anvil returned. */
const shortName = (v: unknown) =>
  typeof v === "string"
    ? v
        .replace(/[^\p{L}\p{N} ._@-]/gu, "")
        .trim()
        .slice(0, 60)
    : "";

/** The world's owner, then its co-authors. Only call it for a world this session may write to. */
async function membersOf(
  ctx: ToolContext,
  state: SessionState,
  worldId: string,
): Promise<WorldMember[]> {
  const now = ctx.now().getTime();
  const worlds = cache.get(state) ?? new Map<string, { at: number; members: WorldMember[] }>();
  cache.set(state, worlds);
  const known = worlds.get(worldId);
  if (known && now - known.at < MEMBERS_TTL_MS) return known.members;
  const world = await ctx.client.request<Json>("GET", "world", { id: worldId, granularity: "1" });
  const members: WorldMember[] = [];
  const add = (v: unknown, owner: boolean) => {
    const id = refId(v);
    if (!id || members.some((m) => m.id === id)) return;
    const title = (v as Json).title;
    const username = typeof title === "string" ? title.trim() : "";
    members.push({ id, username, name: shortName(title), owner });
  };
  add(world.owner, true);
  if (Array.isArray(world.authors)) for (const a of world.authors) add(a, false);
  worlds.set(worldId, { at: now, members });
  return members;
}

const describe = (m: WorldMember) => `${m.name || m.id}${m.owner ? " (owner)" : ""}`;

/** What the caller gave: a username or an ID, as text or as {"id": ...}. */
function givenAuthor(v: unknown): string | undefined {
  if (typeof v === "string") return v.trim() || undefined;
  return refId(v)?.trim() || undefined;
}

/**
 * Replace the author given in a body by a member of the world, or refuse. An
 * author the element already has is taken out: there is nothing to change.
 * Run after the access check, so that nothing leaks from a blocked world.
 */
export async function resolveAuthor(
  ctx: ToolContext,
  state: SessionState,
  def: TypeDef,
  template: string | undefined,
  body: Json,
  worldId: string,
  current?: Json,
): Promise<{ body: Json; notes: string[] }> {
  const known = knownFields(def, template);
  let out: Json = { ...body };
  const notes: string[] = [];
  for (const field of Object.keys(body)) {
    const f = known[field];
    if (f?.refType !== "user" || f.writable === false) continue;
    const given = givenAuthor(body[field]);
    if (!given)
      throw new ToolError(
        `Refused: "${field}" needs a username or a user ID; it cannot be emptied. Nothing was sent.`,
      );
    const members = await membersOf(ctx, state, worldId);
    const byId = members.filter((m) => m.id === given);
    const found = byId.length
      ? byId
      : members.filter((m) => m.username.toLowerCase() === given.toLowerCase());
    const [next] = found;
    if (!next || found.length > 1)
      throw new ToolError(
        `Refused: ${found.length ? "several members" : "no member"} of this world ${found.length ? "have" : "has"} the ${field} given. ` +
          `It must be the world's owner or one of its co-authors: ${members.map(describe).join(", ") || "none listed"}. Nothing was sent.`,
      );
    const before = current?.[field] as Json | null | undefined;
    if (current && refId(before) === next.id) {
      out = Object.fromEntries(Object.entries(out).filter(([k]) => k !== field));
      notes.push(`${field}: already ${describe(next)}, so it was not sent.`);
      continue;
    }
    out[field] = { id: next.id };
    notes.push(
      current
        ? `${field}: changes from ${shortName(before?.title) || refId(before) || "nobody"} to ${describe(next)}.`
        : `${field}: ${describe(next)}.`,
    );
  }
  return { body: out, notes };
}
