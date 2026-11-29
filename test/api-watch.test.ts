/** Stage F: the weekly API watch (scripts/api-watch.mjs) and the workflows around it. Offline. */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const run = (args: string[], env: Record<string, string> = {}) =>
  spawnSync("node", ["scripts/api-watch.mjs", ...args], {
    encoding: "utf8",
    env: { ...process.env, ...env, GITHUB_OUTPUT: env.GITHUB_OUTPUT ?? "" },
  });
const tmp = () => mkdtempSync(join(tmpdir(), "ahm-watch-"));
const parse = (yaml: string) => {
  const f = join(tmp(), "x.yml");
  writeFileSync(f, yaml);
  const r = run(["--parse", f]);
  if (r.status !== 0) throw new Error(r.stderr);
  return JSON.parse(r.stdout) as unknown;
};

describe("YAML subset", () => {
  it("reads mappings, sequences, scalars, quotes, flow values and comments", () => {
    expect(
      parse(
        [
          "# a comment",
          'openapi: "3.0.3"',
          "info:",
          "  title: Invented API # trailing comment",
          "  'quoted key': 'it''s'",
          "  url: 'https://example.invalid/a#b'",
          "list:",
          "- one",
          "- 2",
          "- name: id",
          "  in: query",
          "  required: true",
          "nested:",
          "  - - inner",
          '  - enum: [ private, public, "x, y" ]',
          "    empty: {}",
          "    map: { a: 1, b: [c] }",
          "nothing:",
          "number: 1.5",
          "nul: ~",
        ].join("\n"),
      ),
    ).toEqual({
      openapi: "3.0.3",
      info: { title: "Invented API", "quoted key": "it's", url: "https://example.invalid/a#b" },
      list: ["one", 2, { name: "id", in: "query", required: true }],
      nested: [
        ["inner"],
        { enum: ["private", "public", "x, y"], empty: {}, map: { a: 1, b: ["c"] } },
      ],
      nothing: null,
      number: 1.5,
      nul: null,
    });
  });

  it("reads block scalars (literal, folded, chomping) and folded plain and quoted scalars", () => {
    expect(
      parse(
        [
          "lit: |-",
          "  line one",
          "    indented",
          "  line three",
          "fold: >",
          "  folded",
          "  text",
          "",
          "  new paragraph",
          "keep: |+",
          "  kept",
          "",
          "plain: a long",
          "  plain value",
          'dq: "a quoted',
          '  value \\u00e9"',
          "after: end",
        ].join("\n"),
      ),
    ).toEqual({
      lit: "line one\n  indented\nline three",
      fold: "folded text\nnew paragraph\n",
      keep: "kept\n\n",
      plain: "a long plain value",
      dq: "a quoted value é",
      after: "end",
    });
  });

  it("refuses what it does not read instead of guessing", () => {
    expect(() => parse("a: &anchor 1\nb: *anchor\n")).toThrow(/anchors, aliases and tags/);
    expect(() => parse("a:\n  b: 1\n   c: 2\n")).toThrow(/unexpected indentation/);
  });
});

/** An invented spec in the official layout: openapi.yml, parts/<x>/<x>.yml, parts/<x>/schemas/<x>.yml. */
function writeSpec(
  dir: string,
  o: { extraField?: boolean; noDelete?: boolean; extraRoute?: boolean } = {},
) {
  mkdirSync(join(dir, "parts/thing/schemas"), { recursive: true });
  mkdirSync(join(dir, "parts/schemas"), { recursive: true });
  writeFileSync(
    join(dir, "openapi.yml"),
    [
      'openapi: "3.0.3"',
      "info:",
      "  title: Invented",
      "  version: 1.0.0 - Invented",
      "paths:",
      "  /thing:",
      "    $ref: 'parts/thing/thing.yml#/thing'",
      "  /world/things:",
      "    $ref: 'parts/thing/world-things.yml#/world-things'",
      ...(o.extraRoute ? ["  /gadget:", "    $ref: 'parts/thing/thing.yml#/thing'"] : []),
    ].join("\n"),
  );
  writeFileSync(
    join(dir, "parts/thing/thing.yml"),
    [
      "thing:",
      "  get:",
      "    operationId: readThing",
      "    responses:",
      "      '200':",
      "        content:",
      "          application/json:",
      "            schema:",
      "              $ref: 'schemas/thing.yml#/ThingFull'",
      "  put:",
      "    operationId: createThing",
      "    description: >",
      "      Creates a thing.",
      ...(o.noDelete ? [] : ["  delete:", "    operationId: deleteThing"]),
    ].join("\n"),
  );
  writeFileSync(
    join(dir, "parts/thing/world-things.yml"),
    "world-things:\n  post:\n    operationId: listThings\n",
  );
  writeFileSync(
    join(dir, "parts/thing/schemas/thing.yml"),
    [
      "ThingRef:",
      "  type: object",
      "  properties:",
      "    id:",
      "      type: string",
      "    title:",
      "      type: string",
      "ThingFull:",
      "  allOf:",
      "    - $ref: '#/ThingRef'",
      "    - type: object",
      "      properties:",
      "        content:",
      "          type: string",
      ...(o.extraField ? ["        lore:", "          type: string"] : []),
      "        updateDate:",
      "          $ref: '../../schemas/date.yml'",
    ].join("\n"),
  );
  writeFileSync(
    join(dir, "parts/schemas/date.yml"),
    "type: object\nproperties:\n  date:\n    type: string\n  timezone:\n    type: string\n",
  );
}

describe("api-watch", () => {
  it("writes a reference of names only: routes with their verbs, schemas with their fields", () => {
    const spec = tmp();
    writeSpec(spec);
    const ref = join(tmp(), "ref.json");
    const r = run(["--spec", spec, "--reference", ref, "--write"]);
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/wrote .* \(2 routes, 3 schemas\)/);
    const s = JSON.parse(readFileSync(ref, "utf8")) as Record<string, unknown>;
    expect(s).toEqual({
      source: expect.stringMatching(/^https:\/\/.*\/openapi\.yml$/),
      version: "1.0.0 - Invented",
      routes: {
        "/thing": { get: "readThing", put: "createThing", delete: "deleteThing" },
        "/world/things": { post: "listThings" },
      },
      schemas: {
        "parts/schemas/date": ["date", "timezone"],
        "parts/thing/schemas/thing#ThingFull": ["content", "id", "title", "updateDate"],
        "parts/thing/schemas/thing#ThingRef": ["id", "title"],
      },
    });
    // One line per route and per schema.
    expect(readFileSync(ref, "utf8")).toContain(
      '    "/thing": {"get":"readThing","put":"createThing","delete":"deleteThing"},\n',
    );
    expect(readFileSync(ref, "utf8")).not.toMatch(/Creates a thing/);
  });

  it("reports nothing when the spec matches, and the changes when it does not", () => {
    const spec = tmp();
    writeSpec(spec);
    const dir = tmp();
    const ref = join(dir, "ref.json");
    run(["--spec", spec, "--reference", ref, "--write"]);
    const output = join(dir, "out.txt");
    const same = run(["--spec", spec, "--reference", ref, "--out", join(dir, "r.md")], {
      GITHUB_OUTPUT: output,
    });
    expect(same.status, same.stderr).toBe(0);
    expect(same.stdout).toMatch(/no difference/);
    expect(readFileSync(output, "utf8")).toMatch(/^changed=false\nmarker=[0-9a-f]{16}\n$/);
    expect(existsSync(join(dir, "r.md"))).toBe(false);

    writeSpec(spec, { extraField: true, noDelete: true, extraRoute: true });
    writeFileSync(output, "");
    const diff = run(["--spec", spec, "--reference", ref, "--out", join(dir, "r.md")], {
      GITHUB_OUTPUT: output,
    });
    expect(diff.status, diff.stderr).toBe(0);
    const marker = /marker=([0-9a-f]{16})/.exec(readFileSync(output, "utf8"))?.[1];
    expect(readFileSync(output, "utf8")).toMatch(/^changed=true\n/);
    const md = readFileSync(join(dir, "r.md"), "utf8");
    expect(md).toContain("- Added: `/gadget` (get, put)");
    expect(md).toContain("- `/thing`: verbs removed `delete`");
    expect(md).toContain("- `parts/thing/schemas/thing#ThingFull`: fields added `lore`");
    expect(md).toContain(`<!-- api-watch:${marker} -->`);
    expect(md).toContain("node scripts/api-watch.mjs --write");
    // The same differences give the same marker: the workflow reports them once.
    writeFileSync(output, "");
    run(["--spec", spec, "--reference", ref, "--out", join(dir, "r.md")], {
      GITHUB_OUTPUT: output,
    });
    expect(readFileSync(output, "utf8")).toContain(`marker=${marker}`);
  });

  it("can simulate a change, to test the issue path", () => {
    const spec = tmp();
    writeSpec(spec);
    const dir = tmp();
    const ref = join(dir, "ref.json");
    run(["--spec", spec, "--reference", ref, "--write"]);
    const output = join(dir, "out.txt");
    const r = run(
      ["--spec", spec, "--reference", ref, "--out", join(dir, "r.md"), "--simulate-change"],
      {
        GITHUB_OUTPUT: output,
      },
    );
    expect(r.status, r.stderr).toBe(0);
    expect(readFileSync(output, "utf8")).toMatch(/changed=true\nmarker=test-[0-9a-f]{16}/);
    const md = readFileSync(join(dir, "r.md"), "utf8");
    expect(md).toMatch(/^\*\*Test run\*\*/);
    expect(md).toContain("- Added: `/thing`");
  });

  it("fails when the spec cannot be read", () => {
    const r = run(["--spec", join(tmp(), "missing"), "--reference", "docs/api-reference.json"]);
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/could not read the spec/);
  });

  it("keeps a reference in the repository, names only", () => {
    const s = JSON.parse(readFileSync("docs/api-reference.json", "utf8")) as {
      source: string;
      routes: Record<string, Record<string, string>>;
      schemas: Record<string, string[]>;
    };
    expect(s.source).toMatch(
      /^https:\/\/wa-cdn\.nyc3\.cdn\.digitaloceanspaces\.com\/.*\/openapi\.yml$/,
    );
    expect(s.routes["/article"]).toMatchObject({ get: "readArticle", put: "createArticle" });
    expect(Object.keys(s.schemas).length).toBeGreaterThan(50);
  });
});

describe("workflows", () => {
  const workflow = (name: string) => {
    const r = run(["--parse", `.github/workflows/${name}`]);
    if (r.status !== 0) throw new Error(r.stderr);
    return JSON.parse(r.stdout) as {
      on: Record<string, unknown>;
      permissions: Record<string, string>;
      jobs: Record<string, { steps: { uses?: string; run?: string }[]; permissions?: unknown }>;
    };
  };

  it("api-watch runs weekly and by hand, with issues: write only and no checkout", () => {
    const w = workflow("api-watch.yml");
    expect(Object.keys(w.on).sort()).toEqual(["schedule", "workflow_dispatch"]);
    expect(w.permissions).toEqual({ issues: "write" });
    for (const job of Object.values(w.jobs)) {
      expect(job.permissions).toBeUndefined();
      expect(job.steps.some((s) => s.uses?.startsWith("actions/checkout"))).toBe(false);
    }
    const steps = JSON.stringify(w.jobs.watch!.steps);
    expect(steps).toContain(
      "https://raw.githubusercontent.com/${{ github.repository }}/${{ github.sha }}",
    );
    const runs = w.jobs.watch!.steps.map((s) => s.run ?? "").join("\n");
    expect(runs).toMatch(/grep -qF "api-watch:\$\{MARKER\}"/);
  });

  it("github-release copies the notes into an existing release that has none, and keeps one that has", () => {
    const w = workflow("release.yml");
    const run = w.jobs["github-release"]!.steps.map((s) => s.run ?? "").join("\n");
    expect(run).toMatch(/gh release view "\$\{GITHUB_REF_NAME\}" --json body --jq \.body/);
    expect(run).toMatch(/gh release edit "\$\{GITHUB_REF_NAME\}" --notes-file release-notes\.md/);
    expect(run).toMatch(/already exists with a description .*left as it is/);
  });
});
