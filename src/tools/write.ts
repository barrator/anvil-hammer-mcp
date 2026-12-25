import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { Json } from "../api/client.js";
import { compactElement } from "../output/compact.js";
import { UNTRUSTED_NOTICE, wrapUntrusted } from "../output/untrusted.js";
import { TYPE_NAMES } from "../registry/index.js";
import {
  type WriteContext,
  type WriteOutcome,
  createElement,
  deleteElement,
  listBackups,
  restoreElement,
  updateElement,
} from "../write/service.js";
import type { Approval } from "../write/risk.js";
import { userConfirmation } from "./confirm.js";
import { ToolError, enabled, handler, serverLine, textResult } from "./context.js";
import {
  CONFLICT_NOTE,
  TEXT_NOTE,
  type WriteCall,
  createArticleCall,
  createArticleShape,
  createCall,
  createShape,
  dryRun,
  expected,
  id,
  approve,
  updateArticleCall,
  updateArticleShape,
  updateCall,
  updateShape,
} from "./ops.js";

/** A world's title for a confirmation question; undefined if it cannot be read. */
async function worldTitle(ctx: WriteContext, worldId: string): Promise<string | undefined> {
  try {
    const w = await ctx.client.request<Json>("GET", "world", { id: worldId, granularity: "0" });
    return typeof w.title === "string" ? w.title : undefined;
  } catch {
    return undefined;
  }
}

/** How a risky write gets approved: the client's question when it can ask, else a code (write/risk.ts). */
export function approvalOf(
  server: McpServer,
  ctx: WriteContext,
  requestId: string | number | undefined,
  code: string | undefined,
): Approval {
  const confirm = userConfirmation(server, ctx, "risk", requestId);
  return {
    code,
    ask: confirm
      ? async (w) => {
          const world = await worldTitle(ctx, w.worldId);
          const what =
            w.type === "world"
              ? "Change the settings of"
              : `${w.id ? "Change" : "Create"} the ${w.type} "${w.title ?? w.id ?? ""}" in`;
          await confirm(
            [
              `${what} the World Anvil world ${world ? `"${world}" ` : ""}(${w.worldId})? This is risky:`,
              ...w.risks.map((r) => `- ${r}`),
              ...(w.id ? ["A backup is saved first."] : []),
            ].join("\n"),
          );
        }
      : undefined,
  };
}

/** Run a call built by ops.ts through the write service. */
export async function runCall(
  ctx: WriteContext,
  state: Parameters<typeof createElement>[1],
  call: WriteCall,
  dryRunFlag: boolean,
  { approval, ...extra }: Partial<Parameters<typeof updateElement>[2]> = {},
): Promise<WriteOutcome> {
  return call.kind === "create"
    ? createElement(ctx, state, { ...call.input, approval, dryRun: dryRunFlag })
    : updateElement(ctx, state, { ...call.input, ...extra, approval, dryRun: dryRunFlag });
}

const RISK_NOTE =
  " A risky field is allowed, but the user is asked first: when the answer holds an approval code, explain the risk " +
  "in the conversation, wait for the user's answer, and call again with approve only if they agree.";

export const WRITE = { readOnlyHint: false, destructiveHint: false, openWorldHint: true } as const;
const DESTRUCTIVE = { readOnlyHint: false, destructiveHint: true, openWorldHint: true } as const;

const writableTypes = TYPE_NAMES;

export function render(ctx: WriteContext, o: WriteOutcome): ReturnType<typeof textResult> {
  const lines: string[] = [];
  const what = `${o.type}${o.id ? ` "${o.id}"` : ""}`;
  if (o.action === "dry_run") {
    lines.push(
      serverLine(`Dry run: nothing was written. This is exactly what would be sent for ${what}:`),
    );
    lines.push(JSON.stringify(o.planned, null, 2));
  } else {
    const verb = o.action.charAt(0).toUpperCase() + o.action.slice(1);
    lines.push(serverLine(`${verb} ${what}.`));
  }
  if (o.copied)
    lines.push(
      serverLine(
        `Copied from the model article ${o.copied.from}: ${o.copied.fields.join(", ") || "nothing"}` +
          `${o.action === "dry_run" ? " (their values are in the body above)" : ""}. The model was not changed.`,
      ),
    );
  if (o.defaultsApplied.length)
    lines.push(serverLine(`Safe defaults applied: ${o.defaultsApplied.join(", ")}.`));
  if (o.backup) lines.push(serverLine(`Backup saved before the change: ${o.backup.backupId}.`));
  const c = o.comparison;
  if (c) {
    if (c.stored.length) lines.push(serverLine(`Stored: ${c.stored.join(", ")}.`));
    if (c.ignored.length) {
      lines.push(
        serverLine(`WARNING: World Anvil accepted but did NOT store: ${c.ignored.join(", ")}.`),
      );
    }
    if (c.different.length) {
      lines.push(
        serverLine(`WARNING: stored with a different value than sent: ${c.different.join(", ")}.`),
      );
    }
  }
  if (o.action === "dry_run" && o.risks.length)
    lines.push(
      serverLine(`Risky: the user is asked before this is sent.\n- ${o.risks.join("\n- ")}`),
    );
  for (const w of o.warnings) lines.push(serverLine(`Warning: ${w}`));
  const shown: Json = {};
  if (o.after) {
    const a = compactElement(o.after);
    for (const k of [
      "id",
      "title",
      "url",
      "editURL",
      "state",
      "isDraft",
      "isWip",
      "templateType",
      "updateDate",
    ]) {
      if (k in a) shown[k] = a[k];
    }
  }
  if (o.extra) Object.assign(shown, { details: o.extra });
  if (Object.keys(shown).length) {
    lines.push(serverLine(UNTRUSTED_NOTICE));
    lines.push(wrapUntrusted(`${o.type}:${o.id ?? "new"}`, JSON.stringify(shown, null, 2)));
  }
  return textResult(ctx, lines.join("\n"));
}

export function registerWriteTools(server: McpServer, ctx: WriteContext) {
  if (enabled(ctx, "wa_create"))
    server.registerTool(
      "wa_create",
      {
        title: "Create an element",
        description:
          "Create any registered element type (except worlds). New elements are private and draft by default; " +
          'pass "state": "public" only when the user explicitly asks. Referenced elements must be in the same world. ' +
          "Fields unknown to the registry are sent with a warning; the result lists fields World Anvil ignored." +
          RISK_NOTE +
          TEXT_NOTE,
        inputSchema: { ...createShape, dry_run: dryRun, approve },
        annotations: WRITE,
      },
      handler(ctx, "wa_create", async (a, state, extra) =>
        render(
          ctx,
          await runCall(ctx, state, createCall(a), a.dry_run, {
            approval: approvalOf(server, ctx, extra.requestId, a.approve),
          }),
        ),
      ),
    );

  if (enabled(ctx, "wa_update"))
    server.registerTool(
      "wa_update",
      {
        title: "Update an element",
        description:
          "Update only the given fields of an element. A full backup is saved first and the result is read back." +
          RISK_NOTE +
          CONFLICT_NOTE +
          TEXT_NOTE,
        inputSchema: { ...updateShape, expected_update_date: expected, dry_run: dryRun, approve },
        annotations: WRITE,
      },
      handler(ctx, "wa_update", async (a, state, extra) =>
        render(
          ctx,
          await runCall(ctx, state, updateCall(a), a.dry_run, {
            expectedUpdateDate: a.expected_update_date,
            approval: approvalOf(server, ctx, extra.requestId, a.approve),
          }),
        ),
      ),
    );

  if (enabled(ctx, "wa_create_article"))
    server.registerTool(
      "wa_create_article",
      {
        title: "Create an article",
        description:
          "Create an article of a template (person, organization, settlement, rank, location, article…). " +
          "Private and draft by default; public only if the user explicitly asks. For probed templates, unknown " +
          "fields are refused before anything is sent; other templates accept them with a warning. " +
          "model_id copies the structure of a model article of the same world (template, category, subscriber " +
          "groups, type, tags, icon; text only with copy_text); the dry run shows what is copied." +
          TEXT_NOTE,
        inputSchema: { world_id: id("world"), ...createArticleShape, dry_run: dryRun, approve },
        annotations: WRITE,
      },
      handler(ctx, "wa_create_article", async (a, state, extra) =>
        render(
          ctx,
          await runCall(ctx, state, createArticleCall(a, a.world_id), a.dry_run, {
            approval: approvalOf(server, ctx, extra.requestId, a.approve),
          }),
        ),
      ),
    );

  if (enabled(ctx, "wa_update_article"))
    server.registerTool(
      "wa_update_article",
      {
        title: "Update an article",
        description:
          "Update only the given fields of an article, validated against its template. Backup first, read back after. " +
          "To add text, use append (RECOMMENDED): it adds Markdown at the end of a text field without rewriting what is there. " +
          "remove_sidebar_lines removes --Key::Value-- lines by key, keeping the rest of the text as it is." +
          CONFLICT_NOTE +
          TEXT_NOTE,
        inputSchema: {
          ...updateArticleShape,
          expected_update_date: expected,
          dry_run: dryRun,
          approve,
        },
        annotations: WRITE,
      },
      handler(ctx, "wa_update_article", async (a, state, extra) =>
        render(
          ctx,
          await runCall(ctx, state, updateArticleCall(a), a.dry_run, {
            expectedUpdateDate: a.expected_update_date,
            approval: approvalOf(server, ctx, extra.requestId, a.approve),
          }),
        ),
      ),
    );

  if (enabled(ctx, "wa_restore"))
    server.registerTool(
      "wa_restore",
      {
        title: "Restore from a backup",
        description:
          "Without backup_id: list an element's backups. With backup_id: put the element back exactly as it was " +
          "(a write: conflict-checked, backed up first, read back). If the element was deleted it is recreated with a " +
          "NEW ID; links to the old ID break. A public backup is restored as private unless restore_public: true. " +
          "scan_links: true also searches the world's articles for the old ID " +
          "(slow: up to 100 articles, about 1.5 minutes).",
        inputSchema: {
          type: z.enum(writableTypes),
          id: id("element"),
          backup_id: z.string().trim().min(1).optional(),
          scan_links: z.boolean().default(false),
          restore_public: z
            .boolean()
            .default(false)
            .describe(
              "Only if the user explicitly asks: make the element public again when the backup was public.",
            ),
          expected_update_date: expected,
          dry_run: dryRun,
          approve,
        },
        annotations: WRITE,
      },
      handler(
        ctx,
        "wa_restore",
        async (
          {
            type,
            id,
            backup_id,
            scan_links,
            restore_public,
            expected_update_date,
            dry_run,
            approve,
          },
          state,
          extra,
        ) => {
          if (!backup_id) {
            const list = listBackups(ctx, type, id).map((b) => ({
              backup_id: b.backupId,
              reason: b.reason,
              taken_at: b.takenAt,
              title: b.element.title,
            }));
            if (list.length === 0) throw new ToolError(`No backups for ${type} "${id}".`);
            return textResult(
              ctx,
              [
                serverLine(
                  `${list.length} backup(s) for ${type} "${id}", newest first. ${UNTRUSTED_NOTICE}`,
                ),
                wrapUntrusted(`backups:${type}:${id}`, JSON.stringify(list, null, 2)),
              ].join("\n"),
            );
          }
          return render(
            ctx,
            await restoreElement(ctx, state, {
              type,
              id,
              backupId: backup_id,
              dryRun: dry_run,
              scanLinks: scan_links,
              restorePublic: restore_public,
              expectedUpdateDate: expected_update_date,
              approval: approvalOf(server, ctx, extra.requestId, approve),
            }),
          );
        },
      ),
    );

  if (ctx.enableDelete) {
    if (enabled(ctx, "wa_delete"))
      server.registerTool(
        "wa_delete",
        {
          title: "Delete an element",
          description:
            "Delete an element of a full_edit world. A full backup is saved first (restore recreates it with a new ID). " +
            "If your client supports it, the user is asked to approve the delete first." +
            CONFLICT_NOTE,
          inputSchema: {
            type: z.enum(writableTypes),
            id: id("element"),
            expected_update_date: expected,
            dry_run: dryRun,
          },
          annotations: DESTRUCTIVE,
        },
        handler(
          ctx,
          "wa_delete",
          async ({ type, id, expected_update_date, dry_run }, state, extra) => {
            // With a client that offers elicitation, the user approves each delete.
            const confirm = userConfirmation(server, ctx, "delete", extra.requestId);
            return render(
              ctx,
              await deleteElement(ctx, state, {
                type,
                id,
                expectedUpdateDate: expected_update_date,
                dryRun: dry_run,
                confirm: confirm
                  ? async (w) => {
                      const world = await worldTitle(ctx, w.worldId);
                      await confirm(
                        `Delete the ${w.type} "${w.title ?? w.id}" (${w.id}) in the World Anvil world ` +
                          `${world ? `"${world}" ` : ""}(${w.worldId})? ` +
                          "A full backup is saved first; restoring it recreates the element with a new ID.",
                      );
                    }
                  : undefined,
              }),
            );
          },
        ),
      );
  }
}
