/**
 * Renders docs/templates.md from the registry: the generic article fields and,
 * for each article template, its own fields (editor's label, kind, link target, status).
 * Regenerate with `npm run docs:templates`; test/templates-doc.test.ts fails
 * when the file is out of date.
 */
import type { FieldDef, TypeDef } from "../src/registry/types.js";

function kind(f: FieldDef): string {
  if (f.kind === "string" && f.bbcode) return "text (BBCode)";
  return f.kind;
}

function linksTo(f: FieldDef): string {
  if (f.kind !== "ref" && f.kind !== "refs") return "";
  if (f.refType === "internal") return "internal ID";
  return f.refType ?? "";
}

function status(f: FieldDef): string {
  const s = f.status === "verified" ? "verified" : "unverified";
  if (f.kindConfirmed === false) return `${s}, kind inferred`;
  return s;
}

function access(f: FieldDef): string {
  if (f.hidden) return "never shown";
  if (f.writable === false) return "read-only";
  return "read, write";
}

const label = (f: FieldDef) => (f.label ?? "").replace(/\|/g, "\\|");

function table(fields: Record<string, FieldDef>): string[] {
  const rows = Object.entries(fields).sort(([a], [b]) => a.localeCompare(b));
  return [
    "| Field | Label | Kind | Links to | Status | Access |",
    "| --- | --- | --- | --- | --- | --- |",
    ...rows.map(
      ([name, f]) =>
        `| \`${name}\` | ${label(f)} | ${kind(f)} | ${linksTo(f)} | ${status(f)} | ${access(f)} |`,
    ),
  ];
}

export function renderTemplatesDoc(article: TypeDef): string {
  const templates = Object.entries(article.templates ?? {}).sort(([a], [b]) => a.localeCompare(b));
  const out: string[] = [
    "# Article templates",
    "",
    "Generated from the registry (`src/registry/`) by `npm run docs:templates`. Do not edit by hand: a test fails when this file is out of date.",
    "",
    "Every article has the generic fields below; each template adds its own. **Label** is the name the World Anvil editor shows for the field, where the template probe saw it. **verified** means a live test saw the field in a real World Anvil response at granularity 2 (in the test world, or in a second world read without writing); **kind inferred** means the kind comes from the name or the spec and no real value confirmed it yet. Probed templates refuse unknown fields in `wa_create_article` and `wa_update_article`; other templates accept them with a warning.",
    "",
    `Templates: ${templates.map(([n, t]) => `${n} (${Object.keys(t.fields).length} fields${t.probed ? "" : ", not probed"})`).join(", ")}.`,
    "",
    "## Generic article fields",
    "",
    ...table(article.fields),
  ];
  for (const [name, t] of templates) {
    out.push(
      "",
      `## ${name}`,
      "",
      `${t.description} ${t.probed ? "Probed: unknown fields are refused." : "Not probed: unknown fields are accepted with a warning."}`,
    );
    for (const q of t.quirks ?? []) out.push("", `Quirk: ${q}`);
    out.push("", ...table(t.fields));
  }
  return out.join("\n") + "\n";
}
