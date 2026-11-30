/** Stage G: wa_export (a complete local copy of a world, bounded per call, resumable). Offline. */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config/index.js";
import { type Manifest, notListable } from "../src/export/index.js";
import { seedData } from "./helpers/fake-wa.js";
import { connect } from "./helpers/setup.js";

const OPEN = "world-open-0001"; // read_only: may be exported
const EDIT = "world-edit-0003";
const wref = (id: string) => ({ id, entityClass: "World" });
const date = (d: string) => ({ date: `${d} 10:00:00.000000`, timezone_type: 3, timezone: "UTC" });

function data() {
  const d = seedData();
  d.secrets.push({
    id: "secret-edit-0001",
    title: "Invented Secret",
    content: "[p]Invented secret text.[/p]",
    world: wref(EDIT),
    updateDate: date("2026-07-07"),
  });
  const extra = (d as { extra: Record<string, unknown[]> }).extra;
  extra.map = [{ id: "map-edit-0001", title: "Invented Map", world: wref(EDIT) }];
  extra.layer = [{ id: "layer-edit-0001", title: "Invented Layer", map: { id: "map-edit-0001" } }];
  extra.marker = [{ id: 701, title: "Invented Marker", map: { id: "map-edit-0001" } }];
  return d;
}

const manifestOf = (dir: string) =>
  JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")) as Manifest;
type Call = (
  name: string,
  args?: Record<string, unknown>,
) => Promise<{ isError: boolean; text: string }>;

async function exportAll(call: Call, world: string) {
  const texts: string[] = [];
  for (let i = 0; i < 20; i++) {
    const r = await call("wa_export", { world_id: world });
    texts.push(r.text);
    if (/complete:/.test(r.text) || r.isError) break;
  }
  return texts;
}

describe("wa_export", () => {
  it("exports a world in bounded steps, resumes, and returns no content", async () => {
    const { call, fake, config } = await connect({ data: data() });
    const texts = await exportAll(call, OPEN);
    // 125 elements (120 articles, an event, a timeline, a category, an image, the world), 40 reads per call.
    expect(texts.length).toBeGreaterThan(3);
    expect(texts[0]).toMatch(/Export of world world-open-0001 started \(/);
    expect(texts[1]).toMatch(
      /in progress .* left\. Call wa_export again with the same world_id to continue\./,
    );
    const last = texts.at(-1)!;
    expect(last).toMatch(
      /Export of world world-open-0001 complete: \d+ element\(s\), \d+ KB, in \//,
    );
    expect(last).toMatch(
      /Per type: article 120, category 1, history 1, image 1, timeline 1, world 1\./,
    );
    expect(last).toMatch(/Not in the export: note, notebook, notesection .*image files/);
    expect(last).toMatch(/secrets included: keep it private/);
    for (const t of texts) expect(t).not.toMatch(/Invented Article|Plain invented text/);

    const [dir] = readdirSync(join(config.exportDir, OPEN)).map((n) =>
      join(config.exportDir, OPEN, n),
    );
    const m = manifestOf(dir!);
    expect(m).toMatchObject({ version: 1, world: OPEN, status: "complete", pending: [] });
    expect(m.counts.article).toBe(120);
    expect(m.granularity.article).toBe("2");
    const article = JSON.parse(
      readFileSync(join(dir!, "article", "article-open-0001.json"), "utf8"),
    ) as Record<string, unknown>;
    expect(article.content).toBe("Plain invented text for article 1.");
    expect(article.success).toBeUndefined();
    expect(existsSync(join(dir!, "world", `${OPEN}.json`))).toBe(true);
    expect(statSync(join(dir!, "article", "article-open-0001.json")).mode & 0o777).toBe(0o600);
    expect(statSync(join(dir!, "article")).mode & 0o777).toBe(0o700);
    expect(statSync(dir!).mode & 0o777).toBe(0o700);
    // Each element was read once.
    const reads = fake.calls.filter((c) => c.method === "GET" && c.path === "article");
    expect(new Set(reads.map((c) => c.query.id)).size).toBe(reads.length);
  });

  it("follows child lists, and includes secrets", async () => {
    const { call, config } = await connect({ data: data() });
    const last = (await exportAll(call, EDIT)).at(-1)!;
    expect(last).toMatch(/layer 1, map 1, marker 1, secret 1/);
    const [dir] = readdirSync(join(config.exportDir, EDIT)).map((n) =>
      join(config.exportDir, EDIT, n),
    );
    expect(existsSync(join(dir!, "marker", "701.json"))).toBe(true);
    expect(readFileSync(join(dir!, "secret", "secret-edit-0001.json"), "utf8")).toContain(
      "Invented secret text.",
    );
  });

  it("answers a blocked world like a missing one, before any call", async () => {
    const { call, fake, config } = await connect({ data: data() });
    const r = await call("wa_export", { world_id: "world-blocked-0002" });
    expect(r.text).toMatch(/Not found: world "world-blocked-0002"/);
    expect(fake.calls).toHaveLength(0);
    expect(existsSync(join(config.exportDir, "world-blocked-0002"))).toBe(false);
  });

  it("records what cannot be exported by kind only, and skips an element of another world", async () => {
    const { call, config } = await connect({
      data: data(),
      fake: {
        override: (c) => {
          if (c.method === "GET" && c.path === "category" && c.query.id === "category-edit-0001")
            return new Response(JSON.stringify({ success: false, error: "access_denied" }), {
              status: 403,
              headers: { "content-type": "application/json" },
            });
          if (c.method === "GET" && c.path === "article" && c.query.id === "article-edit-0002")
            return new Response(
              JSON.stringify({
                id: "article-edit-0002",
                title: "Moved",
                world: { id: "world-full-0004" },
              }),
              { headers: { "content-type": "application/json" } },
            );
          return undefined;
        },
      },
    });
    const last = (await exportAll(call, EDIT)).at(-1)!;
    expect(last).toMatch(
      /Not exported: 2 \(forbidden 1, other_world 1\); the manifest lists them\./,
    );
    expect(last).not.toContain("access_denied");
    const [dir] = readdirSync(join(config.exportDir, EDIT)).map((n) =>
      join(config.exportDir, EDIT, n),
    );
    expect(manifestOf(dir!).failures).toEqual(
      expect.arrayContaining([
        { type: "category", id: "category-edit-0001", error: "forbidden" },
        { type: "article", id: "article-edit-0002", error: "other_world" },
      ]),
    );
    expect(existsSync(join(dir!, "article", "article-edit-0002.json"))).toBe(false);
  });

  it("starts a new export after a complete one, or on restart", async () => {
    let t = Date.parse("2026-08-01T10:00:00Z");
    const { call, config } = await connect({ data: data(), now: () => new Date(t) });
    await exportAll(call, EDIT);
    t += 60_000;
    await call("wa_export", { world_id: EDIT });
    t += 60_000;
    await call("wa_export", { world_id: EDIT, restart: true });
    expect(readdirSync(join(config.exportDir, EDIT)).sort()).toEqual([
      "20260801T100000Z",
      "20260801T100100Z",
      "20260801T100200Z",
    ]);
  });

  it("deletes exports past their retention at startup", async () => {
    const exportDir = join(
      (await connect()).config.exportDir,
      "..",
      `ahm-exports-retention-${process.pid}-${Date.now()}`,
    );
    for (const stamp of ["20260601T100000Z", "20260725T100000Z"]) {
      mkdirSync(join(exportDir, EDIT, stamp), { recursive: true });
      writeFileSync(join(exportDir, EDIT, stamp, "manifest.json"), "{}");
    }
    await connect({
      config: { exportDir, exportRetentionDays: 30 },
      now: () => new Date("2026-08-01T10:00:00Z"),
    });
    expect(readdirSync(join(exportDir, EDIT))).toEqual(["20260725T100000Z"]);
  });

  it("names the types no list reaches, and reads its settings", () => {
    expect(notListable()).toEqual(["note", "notebook", "notesection"]);
    const env = { WA_APP_KEY: "fake-app-key-1234", WA_AUTH_TOKEN: "fake-token-5678" };
    const c = loadConfig({ ...env, XDG_DATA_HOME: "/invented/data" });
    expect(c.exportDir).toBe("/invented/data/anvil-hammer-mcp/exports");
    expect(c.exportRetentionDays).toBe(30);
    expect(loadConfig({ ...env, WA_EXPORT_DIR: "/srv/exports" }).exportDir).toBe("/srv/exports");
    expect(() => loadConfig({ ...env, WA_EXPORT_RETENTION_DAYS: "0" })).toThrow(
      /WA_EXPORT_RETENTION_DAYS must be an integer between 1 and 3650/,
    );
  });
});
