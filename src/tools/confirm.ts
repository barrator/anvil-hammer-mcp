/**
 * Confirmation by the user (stage G), through MCP elicitation in form mode.
 *
 * Asked before a batch runs and before a delete, when WA_CONFIRM_WITH_USER is
 * "auto" (the default) and the client declared form elicitation. The user sees
 * a summary and answers yes or no. Anything but an explicit yes refuses the
 * write: no, cancel, no answer in time, or an error while asking.
 *
 * Without elicitation, a batch relies on its dry-run token alone. The
 * assistant obtains and uses that token itself: it prevents careless mistakes,
 * but it is not a confirmation by a person, and it stops neither a loop nor an
 * injection.
 *
 * Protocol 2026-07-28 removes server-initiated requests (an `elicitation/create`
 * sent while a tools/call is running) in favour of Multi Round-Trip Requests:
 * the tool call returns an InputRequiredResult (`resultType: "input_required"`,
 * `inputRequests`, `requestState`) and the client calls again with
 * `inputResponses`. This module is the only place that asks the user. With
 * that protocol it will return such a result instead of awaiting elicitInput:
 * the batch token's ID goes into an integrity-protected `requestState`, and
 * single use stays enforced on the server. A test fails as soon as the SDK
 * negotiates a version from 2026-07-28 on, so the switch is made before such an
 * SDK update can be merged.
 */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { ErrorCode, McpError } from "@modelcontextprotocol/sdk/types.js";
import type { WriteContext } from "../write/service.js";
import { ToolError } from "./context.js";

/** How long the user has to answer (WA_CONFIRM_TIMEOUT_SECONDS). */
export const DEFAULT_CONFIRM_TIMEOUT_SECONDS = 120;
/** First protocol version without server-initiated requests (MRTR instead). */
export const FIRST_MRTR_PROTOCOL = "2026-07-28";

/** Nobody answered (no question shown, time out, or the request failed): not the same as a no. */
export class NoAnswerError extends ToolError {
  override name = "NoAnswerError";
}

/** Resolves when the user approved; throws a ToolError otherwise. */
export type Confirm = (message: string) => Promise<void>;

const SCHEMA = {
  type: "object" as const,
  properties: {
    confirm: {
      type: "boolean" as const,
      title: "Yes, write these changes",
      description: "Leave unchecked, or decline, to write nothing.",
      default: false,
    },
  },
  required: ["confirm"],
};

/** What off would do instead of asking, for the refusal after no answer. */
const WITHOUT_ASKING = {
  batch: "WA_CONFIRM_WITH_USER=off falls back to the token",
  risk: "the assistant can ask in the conversation instead",
  delete: "WA_CONFIRM_WITH_USER=off deletes without asking (the backup is still saved first)",
} as const;

/**
 * The confirmation step for one tool call, or undefined when the user cannot
 * be asked (setting off, or a client without form elicitation).
 */
export function userConfirmation(
  server: McpServer,
  ctx: WriteContext,
  kind: keyof typeof WITHOUT_ASKING,
  requestId?: string | number,
): Confirm | undefined {
  if (ctx.confirmWithUser === "off") return undefined;
  if (!server.server.getClientCapabilities()?.elicitation?.form) return undefined;
  return async (message: string) => {
    let answer;
    try {
      answer = await server.server.elicitInput(
        { mode: "form", message, requestedSchema: SCHEMA },
        {
          timeout: ctx.confirmTimeoutMs,
          ...(requestId !== undefined ? { relatedRequestId: requestId } : {}),
        },
      );
    } catch (err) {
      // Seen with a client that declares elicitation but does not always show the question.
      if (err instanceof McpError && err.code === Number(ErrorCode.RequestTimeout))
        throw new NoAnswerError(
          "The client said it can ask the user, but no answer came. If no question appeared, the client may not " +
            `show it; ${WITHOUT_ASKING[kind]}. Nothing was written.`,
        );
      throw new NoAnswerError(
        "Refused: the user's confirmation could not be obtained (the request to the client failed). Nothing was written.",
      );
    }
    if (answer.action !== "accept" || answer.content?.confirm !== true) {
      const how =
        answer.action === "accept"
          ? "answered no"
          : answer.action === "decline"
            ? "declined"
            : "cancelled";
      throw new ToolError(`Refused: the user ${how}. Nothing was written.`);
    }
  };
}
