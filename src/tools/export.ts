/** wa_export (stage G): a complete local copy of a world, written to disk, never returned. */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { EXPORT_BUDGET } from "../export/index.js";
import { type ToolContext, enabled, handler, notFound, serverLine, textResult } from "./context.js";

const size = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export function registerExportTool(server: McpServer, ctx: ToolContext) {
  if (!enabled(ctx, "wa_export")) return;
  server.registerTool(
    "wa_export",
    {
      title: "Export a world",
      description:
        "Write a complete copy of a world you can read to the server's exports folder: one JSON file per element at " +
        "full granularity (original BBCode, secrets included) and a manifest. Nothing of the content is returned: " +
        `only counts, the folder and its size. About ${EXPORT_BUDGET} elements are read per call; call again with the ` +
        "same world_id to continue; once complete, a new call starts a new export. restart: true starts a new one " +
        "now. Notebooks cannot be exported (World Anvil lists them nowhere) and image files are not downloaded.",
      inputSchema: {
        world_id: z.string().trim().min(1).max(100).describe("The world ID."),
        restart: z.boolean().default(false).describe("Start a new export instead of going on."),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    handler(ctx, "wa_export", async ({ world_id, restart }) => {
      // A world the server may not read answers like a missing one, before any call.
      if (!ctx.access.canRead(world_id)) throw notFound("world", world_id);
      const r = await ctx.exporter.run(ctx, world_id, restart);
      const m = r.manifest;
      const written = Object.values(m.counts).reduce((a, b) => a + b, 0);
      const lines: string[] = [];
      if (m.status === "complete")
        lines.push(
          `Export of world ${world_id} complete: ${written} element(s), ${size(m.bytes)}, in ${r.dir}.`,
        );
      else
        lines.push(
          `Export of world ${world_id} ${r.started ? "started" : "in progress"} (${r.dir}): ${r.read} read in this call, ` +
            `${written} written so far, ${m.pending.length} left. Call wa_export again with the same world_id to continue.`,
        );
      lines.push(
        `Per type: ${
          Object.entries(m.counts)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([t, n]) => `${t} ${n}`)
            .join(", ") || "none yet"
        }.`,
      );
      if (m.failures.length) {
        const kinds = new Map<string, number>();
        for (const f of m.failures) kinds.set(f.error, (kinds.get(f.error) ?? 0) + 1);
        lines.push(
          `Not exported: ${m.failures.length} (${[...kinds]
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([k, n]) => `${k} ${n}`)
            .join(", ")}); the manifest lists them.`,
        );
      }
      if (m.incompleteLists.length)
        lines.push(
          `Lists cut at the list limit, so incomplete: ${m.incompleteLists.length} (see the manifest).`,
        );
      if (m.status === "complete")
        lines.push(
          `Not in the export: ${m.notListable.join(", ") || "nothing"} (no list leads to them from the world), and image files (only their metadata).`,
          "The folder holds the world's content in clear, secrets included: keep it private and back it up encrypted.",
        );
      return textResult(ctx, lines.map(serverLine).join("\n"));
    }),
  );
}
