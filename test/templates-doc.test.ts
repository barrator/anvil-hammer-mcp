/**
 * docs/templates.md must match the registry. `npm run docs:templates` sets
 * WA_WRITE_TEMPLATES_DOC=1 and rewrites it instead of failing.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderTemplatesDoc } from "../scripts/templates-doc.js";
import { REGISTRY } from "../src/registry/index.js";

const FILE = "docs/templates.md";

describe("docs/templates.md", () => {
  it("is up to date with the registry", () => {
    const expected = renderTemplatesDoc(REGISTRY.article!);
    if (process.env.WA_WRITE_TEMPLATES_DOC === "1") writeFileSync(FILE, expected);
    expect(readFileSync(FILE, "utf8")).toBe(expected);
  });

  it("lists every template with its own fields", () => {
    const doc = renderTemplatesDoc(REGISTRY.article!);
    for (const name of ["location", "organization", "person", "rank", "settlement", "language"])
      expect(doc).toContain(`## ${name}`);
    expect(doc).toContain("| `motto` |");
    expect(doc).toMatch(/\| `portrait` \| [^|]* \| ref \| image \| verified/);
    // The editor's label (stage H probe).
    expect(doc).toMatch(/\| `birthplace` \| Place of Birth \| string \|/);
  });
});
