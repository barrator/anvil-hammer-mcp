/**
 * Specialized write tools for frequent tasks (stage E): a secret attached to an
 * article, and a dated timeline event. Both go through the same write service
 * as every other tool: access, references in the same world, conflicts, dry
 * run, backup, read-back; new elements are private. Their parameters and calls
 * are in ops.ts, shared with wa_batch.
 */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { WriteContext } from "../write/service.js";
import { enabled, handler } from "./context.js";
import {
  CONFLICT_NOTE,
  TEXT_NOTE,
  dryRun,
  expected,
  id,
  secretCall,
  secretShape,
  timelineEventCall,
  timelineEventShape,
} from "./ops.js";
import { WRITE, render, runCall } from "./write.js";

export { mergeLane, parseLane } from "./ops.js";

// ---------- secrets ----------

export function registerSecretTool(server: McpServer, ctx: WriteContext) {
  if (!enabled(ctx, "wa_upsert_secret")) return;
  server.registerTool(
    "wa_upsert_secret",
    {
      title: "Create or update a secret",
      description:
        "Without id: create a secret in a world (private by default), optionally attached to an article and " +
        "restricted to subscriber groups. With id: update only what is given. The article and the groups must be " +
        "in the same world. subscriber_group_ids replaces the list; [] removes the restriction." +
        CONFLICT_NOTE +
        TEXT_NOTE,
      inputSchema: {
        world_id: id("world").optional().describe("Required to create."),
        ...secretShape,
        expected_update_date: expected,
        dry_run: dryRun,
      },
      annotations: WRITE,
    },
    handler(ctx, "wa_upsert_secret", async (a, state) =>
      render(
        ctx,
        await runCall(ctx, state, secretCall(a), a.dry_run, {
          expectedUpdateDate: a.expected_update_date,
        }),
      ),
    ),
  );
}

// ---------- timeline events ----------

export function registerTimelineEventTool(server: McpServer, ctx: WriteContext) {
  if (!enabled(ctx, "wa_upsert_timeline_event")) return;
  server.registerTool(
    "wa_upsert_timeline_event",
    {
      title: "Create or update a timeline event",
      description:
        "Without id: create a dated event (a history entry) on one or more timelines of a world, private by default. " +
        "With id: update only what is given. Dates: the year is text, month/day/hour/minute are whole numbers; an " +
        'end needs its own year (nothing is deduced). lane places the event in a column of a "parallel" timeline. ' +
        "timelines given on update replaces the list. Linked articles and timelines must be in the same world." +
        CONFLICT_NOTE +
        TEXT_NOTE,
      inputSchema: {
        world_id: id("world").optional().describe("Required to create."),
        ...timelineEventShape,
        expected_update_date: expected,
        dry_run: dryRun,
      },
      annotations: WRITE,
    },
    handler(ctx, "wa_upsert_timeline_event", async (a, state) =>
      render(
        ctx,
        await runCall(ctx, state, timelineEventCall(a), a.dry_run, {
          expectedUpdateDate: a.expected_update_date,
        }),
      ),
    ),
  );
}
