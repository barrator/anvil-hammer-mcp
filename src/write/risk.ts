/**
 * Risky writes (stage L): asked, never refused. A field with a `risk` in the
 * registry (a world's scripts, a secret's author…) is written only once the
 * user has approved that exact write.
 *
 * The user is asked by the client (elicitation) when it can. When it cannot, or
 * when no answer comes (some clients say they can ask and show nothing), the
 * write is held and the answer carries a one-time code: the assistant asks the
 * user in the conversation and calls again with it. The code is valid for that
 * exact write, in this session, once, for ten minutes. As for a batch's token,
 * the assistant holds the code itself: it makes sure the question comes up, it
 * does not prove that a person answered.
 */
import { createHash, randomBytes } from "node:crypto";
import type { Json } from "../api/client.js";
import type { TypeDef } from "../registry/types.js";
import type { SessionState } from "../session.js";
import { NoAnswerError } from "../tools/confirm.js";
import { ToolError } from "../tools/context.js";
import { canonical } from "./canonical.js";
import { knownFields } from "./fields.js";

export const APPROVAL_TTL_MS = 10 * 60_000;

export interface RiskyWrite {
  type: string;
  id?: string;
  title?: string;
  worldId: string;
  risks: string[];
}

export interface Approval {
  /** The one-time code of an earlier answer, given once the user agreed. */
  code?: string;
  /** Asks the user through the client; throws when they decline, NoAnswerError when nobody answered. */
  ask?: (what: RiskyWrite) => Promise<void>;
}

/** What the user must know before this body is sent, one line per risky field. */
export function risksOf(def: TypeDef, template: string | undefined, body: Json): string[] {
  const known = knownFields(def, template);
  return Object.keys(body).flatMap((k) => {
    const risk = known[k]?.risk;
    return risk ? [`${k}: ${risk}`] : [];
  });
}

const hash = (s: string) => createHash("sha256").update(s).digest("hex");

/** Returns once the user approved this exact write; otherwise throws, and nothing is sent. */
export async function requireApproval(
  state: SessionState,
  approval: Approval | undefined,
  planned: unknown,
  what: RiskyWrite,
  now: () => Date,
): Promise<void> {
  if (!what.risks.length) return;
  const digest = hash(canonical(planned));
  const at = now().getTime();
  for (const [k, a] of state.approvals) if (a.expires <= at) state.approvals.delete(k);
  if (approval?.code) {
    const key = hash(approval.code);
    const known = state.approvals.get(key);
    state.approvals.delete(key); // Single use, whatever follows.
    if (known?.digest === digest) return;
    throw new ToolError(
      "Refused: this approval code is unknown, expired, already used, or was given for a different write. " +
        "Call again without approve to get a new one. Nothing was sent.",
    );
  }
  if (approval?.ask) {
    try {
      await approval.ask(what);
      return;
    } catch (err) {
      if (!(err instanceof NoAnswerError)) throw err;
      // No question was shown, or nobody answered it: ask in the conversation instead.
    }
  }
  const code = randomBytes(18).toString("base64url");
  state.approvals.set(hash(code), { digest, expires: now().getTime() + APPROVAL_TTL_MS });
  throw new ToolError(
    [
      "Waiting for the user's approval; nothing was sent. This write is allowed, but it is risky:",
      ...what.risks.map((r) => `- ${r}`),
      "Tell the user, in the conversation, what will change and these risks, and wait for their answer. " +
        `Only if they agree, call again with the same parameters and approve: "${code}" ` +
        `(valid once, ${APPROVAL_TTL_MS / 60_000} minutes, for this exact write). If they do not agree, stop there.`,
    ].join("\n"),
  );
}
