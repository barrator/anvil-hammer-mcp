import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { HarnessError, Ledger, createGuardedFetch, loadLiveConfig } from "../live/harness.js";
import { LiveReport } from "../live/report.js";
import { LiveTemp, anyFailed } from "../live/temp.js";
import { WORLD_ANVIL_BASE_URL } from "../src/constants.js";

const TEST_WORLD = "world-test-fake-0001";
const B = WORLD_ANVIL_BASE_URL;

function setup(readOnly = true) {
  const sent: string[] = [];
  const inner = (async (input: string | URL) => {
    const u = new URL(String(input));
    sent.push(u.pathname + u.search);
    if (u.pathname.endsWith("/world/articles")) {
      return new Response(
        JSON.stringify({ success: true, entities: [{ id: "article-in-test-0001" }] }),
      );
    }
    return new Response("{}");
  }) as typeof fetch;
  const ledger = { has: (id: string) => id === "ledger-element-0001" };
  const g = createGuardedFetch(inner, { testWorldId: TEST_WORLD, ledger, readOnly });
  return { ...g, sent };
}

describe("live-test harness guard", () => {
  it("allows the test world and elements discovered in it", async () => {
    const g = setup();
    await g.fetch(`${B}/identity`);
    await g.fetch(`${B}/world?id=${TEST_WORLD}&granularity=0`);
    await g.fetch(`${B}/world/articles?id=${TEST_WORLD}`, { method: "POST", body: "{}" });
    await g.fetch(`${B}/article?id=article-in-test-0001&granularity=1`);
    await g.fetch(`${B}/article?id=ledger-element-0001&granularity=1`);
    expect(g.sent).toHaveLength(5);
  });

  it.each([
    ["another world", `${B}/world?id=world-other-0002&granularity=0`, "GET"],
    ["listing another world", `${B}/world/articles?id=world-other-0002`, "POST"],
    ["an undiscovered element", `${B}/secret?id=secret-unknown-0001&granularity=2`, "GET"],
    ["another host", "https://example.com/api/external/boromir/identity", "GET"],
    ["a write in read-only mode", `${B}/article?id=ledger-element-0001`, "PATCH"],
    ["a create in read-only mode", `${B}/article`, "PUT"],
    ["a delete in read-only mode", `${B}/article?id=ledger-element-0001`, "DELETE"],
  ])("refuses %s before sending it", async (_label, url, method) => {
    const g = setup();
    await expect(g.fetch(url, { method, body: "{}" })).rejects.toThrow(HarnessError);
    expect(g.sent).toHaveLength(0);
  });

  it("with writes enabled, still limits them to the ledger, MCP-TEST- titles and the test world", async () => {
    const g = setup(false);
    await expect(
      g.fetch(`${B}/article?id=article-in-test-0001`, { method: "PATCH", body: "{}" }),
    ).rejects.toThrow(/not in the ledger/);
    await expect(
      g.fetch(`${B}/article`, {
        method: "PUT",
        body: JSON.stringify({ title: "Real title", world: { id: TEST_WORLD } }),
      }),
    ).rejects.toThrow(/MCP-TEST-/);
    await expect(
      g.fetch(`${B}/article`, {
        method: "PUT",
        body: JSON.stringify({ title: "MCP-TEST-x", world: { id: "world-other-0002" } }),
      }),
    ).rejects.toThrow(/outside the test world/);
    await g.fetch(`${B}/article?id=ledger-element-0001`, { method: "PATCH", body: "{}" });
    expect(g.sent).toHaveLength(1);
  });
});

describe("live-test config and ledger", () => {
  const dir = mkdtempSync(join(tmpdir(), "ahm-live-"));

  it("requires testWorldId and rejects unknown keys", () => {
    const p = join(dir, "a.json");
    writeFileSync(p, JSON.stringify({ testWorldId: "world-test-fake-0001" }));
    expect(loadLiveConfig(p).testWorldId).toBe("world-test-fake-0001");
    writeFileSync(p, JSON.stringify({}));
    expect(() => loadLiveConfig(p)).toThrow(/testWorldId/);
    writeFileSync(p, JSON.stringify({ testWorldId: "x", extraWorld: "y" }));
    expect(() => loadLiveConfig(p)).toThrow(/Unknown key/);
    expect(() => loadLiveConfig(join(dir, "missing.json"))).toThrow(/not found/);
  });

  it("only records MCP-TEST- elements", () => {
    const l = new Ledger(join(dir, "ledger.json"));
    expect(() => l.record("article", "a-1", "Real article")).toThrow(/MCP-TEST-/);
    l.record("article", "a-2", "MCP-TEST-sample");
    expect(new Ledger(join(dir, "ledger.json")).has("a-2")).toBe(true);
  });
});

describe("live report", () => {
  it("ignores the success flag when comparing with the registry", async () => {
    const { LiveReport } = await import("../live/report.js");
    const r = new LiveReport();
    r.type("secret").listFields = ["id", "title", "success", "inventedField"];
    const cmp = r.registryComparison().secret!;
    expect(cmp.notInRegistry).toEqual(["inventedField"]);
    expect(cmp.observed).toEqual(["id", "title"]);
  });
});

describe("live-test harness guard, write mode", () => {
  function writeSetup() {
    const sent: string[] = [];
    const recorded: string[] = [];
    const removed: string[] = [];
    let n = 0;
    const inner = (async (input: string | URL, init: RequestInit = {}) => {
      const u = new URL(String(input));
      sent.push(`${init.method ?? "GET"} ${u.pathname}`);
      if (u.pathname.endsWith("/world/articles")) {
        return new Response(
          JSON.stringify({ success: true, entities: [{ id: "article-in-test-0001" }] }),
        );
      }
      if (init.method === "PUT")
        return new Response(JSON.stringify({ id: `created-${++n}`, title: "x" }));
      return new Response("{}");
    }) as typeof fetch;
    const ledgerIds = new Set(["ledger-timeline-0001"]);
    const ledger = {
      has: (id: string) => ledgerIds.has(id),
      record: (_t: string, id: string) => {
        recorded.push(id);
        ledgerIds.add(id);
      },
      remove: (id: string) => {
        removed.push(id);
        ledgerIds.delete(id);
      },
    };
    const g = createGuardedFetch(inner, { testWorldId: TEST_WORLD, ledger, readOnly: false });
    const put = (path: string, body: unknown) =>
      g.fetch(`${B}/${path}`, { method: "PUT", body: JSON.stringify(body) });
    return { ...g, sent, recorded, removed, put };
  }

  it("accepts a create that names the test world, and records it in the ledger", async () => {
    const g = writeSetup();
    await g.put("article", { title: "MCP-TEST-a", world: { id: TEST_WORLD } });
    expect(g.recorded).toEqual(["created-1"]);
    await g.fetch(`${B}/article?id=created-1`, { method: "PATCH", body: "{}" });
    expect(g.sent).toHaveLength(2);
  });

  it("accepts a create without world whose parent is in the ledger or discovered", async () => {
    const g = writeSetup();
    await g.put("history", {
      title: "MCP-TEST-event",
      timelines: [{ id: "ledger-timeline-0001" }],
    });
    await g.fetch(`${B}/world/articles?id=${TEST_WORLD}`, { method: "POST", body: "{}" });
    await g.put("secret", { title: "MCP-TEST-secret", article: { id: "article-in-test-0001" } });
    expect(g.recorded).toEqual(["created-1", "created-2"]);
  });

  it.each([
    ["no world and no parent", { title: "MCP-TEST-x" }],
    [
      "a parent that is not known to be in the test world",
      { title: "MCP-TEST-x", article: { id: "article-elsewhere-0001" } },
    ],
    ["another world", { title: "MCP-TEST-x", world: { id: "world-other-0002" } }],
    [
      "another world even with a known parent",
      {
        title: "MCP-TEST-x",
        world: { id: "world-other-0002" },
        timelines: [{ id: "ledger-timeline-0001" }],
      },
    ],
    ["a title without the prefix", { title: "Real", world: { id: TEST_WORLD } }],
  ])("refuses a create with %s before sending it", async (_label, body) => {
    const g = writeSetup();
    await expect(g.put("secret", body)).rejects.toThrow(HarnessError);
    expect(g.sent).toHaveLength(0);
  });

  it("removes deleted elements from the ledger", async () => {
    const g = writeSetup();
    await g.fetch(`${B}/timeline?id=ledger-timeline-0001`, { method: "DELETE" });
    expect(g.removed).toEqual(["ledger-timeline-0001"]);
    await expect(
      g.fetch(`${B}/timeline?id=ledger-timeline-0001`, { method: "DELETE" }),
    ).rejects.toThrow(/not in the ledger/);
  });
});

describe("live report checks", () => {
  it("fails the run when any check failed, including late ones", async () => {
    const { LiveReport } = await import("../live/report.js");
    const r = new LiveReport();
    r.check("fine", true);
    expect(() => r.assertAllPassed()).not.toThrow();
    r.check("cleanup: delete subscribergroup", false, "Refused");
    expect(() => r.assertAllPassed()).toThrow(
      /1 live check\(s\) failed: cleanup: delete subscribergroup/,
    );
  });

  it("masks IDs and UUIDs in check details", async () => {
    const { LiveReport } = await import("../live/report.js");
    const r = new LiveReport();
    r.hide("created-article-0001");
    r.check(
      "x",
      false,
      'Refused: subscribergroup "0a1b2c3d-1111-2222-3333-444455556666" and article "created-article-0001" were read',
    );
    const detail = r.checks[0]!.detail!;
    expect(detail).not.toMatch(/0a1b2c3d|created-article-0001/);
    expect(detail.match(/<id>/g)).toHaveLength(2);
  });
});

describe("live-test harness guard, stage E reads", () => {
  function readSetup(readOnly = true) {
    const sent: string[] = [];
    const lists: Record<string, unknown[]> = {
      "/world/maps": [{ id: "map-in-test-0001" }],
      "/map/layers": [{ id: "layer-in-test-0001" }],
      "/world/images": [{ id: 501 }],
      "/user/blocktemplates": [{ id: "blocktemplate-own-0001" }],
      "/blocktemplate/blocktemplateparts": [{ id: "blocktemplatepart-own-0001" }],
      "/markertypes": [{ id: "markertype-shared-0001" }],
      "/rpgsystems": [{ id: 7 }],
    };
    const inner = (async (input: string | URL, init: RequestInit = {}) => {
      const u = new URL(String(input));
      sent.push(`${init.method ?? "GET"} ${u.pathname}`);
      const key = u.pathname.replace(new URL(B).pathname, "");
      if (key === "/identity") return new Response(JSON.stringify({ id: "user-own-0001" }));
      if (lists[key]) return new Response(JSON.stringify({ success: true, entities: lists[key] }));
      if (init.method === "PUT") return new Response(JSON.stringify({ id: "created-1" }));
      return new Response("{}");
    }) as typeof fetch;
    const ledger = { has: () => false, record: () => {}, remove: () => {} };
    return {
      ...createGuardedFetch(inner, { testWorldId: TEST_WORLD, ledger, readOnly }),
      sent,
    };
  }
  const post = (g: ReturnType<typeof readSetup>, path: string) =>
    g.fetch(`${B}/${path}`, { method: "POST", body: "{}" });

  it("allows child lists of discovered elements, and reading what they return", async () => {
    const g = readSetup();
    await post(g, `world/maps?id=${TEST_WORLD}`);
    await post(g, "map/layers?id=map-in-test-0001");
    await g.fetch(`${B}/layer?id=layer-in-test-0001&granularity=2`);
    expect(g.sent).toHaveLength(3);
    await expect(post(g, "map/layers?id=map-elsewhere-0001")).rejects.toThrow(HarnessError);
  });

  it("allows the other spelling of a registered list route, under a discovered parent", async () => {
    const g = readSetup();
    await post(g, `world/maps?id=${TEST_WORLD}`);
    await post(g, "variable_collection/variables?id=map-in-test-0001");
    await post(g, "variablecollection/variables?id=map-in-test-0001");
    expect(g.sent).toHaveLength(3);
    await expect(post(g, "variable_collection/variables?id=elsewhere-0001")).rejects.toThrow(
      HarnessError,
    );
  });

  it("matches numeric ids to the type they were listed as", async () => {
    const g = readSetup();
    await post(g, `world/images?id=${TEST_WORLD}`);
    await g.fetch(`${B}/image?id=501&granularity=2`);
    // The same number as a marker is another element, perhaps in another world.
    await expect(g.fetch(`${B}/marker?id=501&granularity=2`)).rejects.toThrow(HarnessError);
  });

  it("allows the owner's own profile and block templates, and shared lists, read-only", async () => {
    const g = readSetup();
    await expect(g.fetch(`${B}/user?id=user-own-0001`)).rejects.toThrow(/token's own user/);
    await g.fetch(`${B}/identity`);
    await g.fetch(`${B}/user?id=user-own-0001&granularity=0`);
    await expect(g.fetch(`${B}/user?id=user-other-0002`)).rejects.toThrow(HarnessError);
    await post(g, "user/blocktemplates?id=user-own-0001");
    await expect(post(g, "user/blocktemplates?id=user-other-0002")).rejects.toThrow(HarnessError);
    await post(g, "blocktemplate/blocktemplateparts?id=blocktemplate-own-0001");
    await g.fetch(`${B}/blocktemplatepart?id=blocktemplatepart-own-0001&granularity=0`);
    await post(g, "markertypes");
    await post(g, "rpgsystems");
    await g.fetch(`${B}/markertype?id=markertype-shared-0001&granularity=0`);
    await g.fetch(`${B}/rpgsystem?id=7&granularity=0`);
    await expect(post(g, "markertypes?id=x")).rejects.toThrow(/takes no parent/);
  });

  it("never lets an account or shared element prove a create, nor be written", async () => {
    const g = readSetup(false);
    await g.fetch(`${B}/identity`);
    await post(g, "user/blocktemplates?id=user-own-0001");
    await expect(
      g.fetch(`${B}/blocktemplatepart`, {
        method: "PUT",
        body: JSON.stringify({
          title: "MCP-TEST-part",
          template: { id: "blocktemplate-own-0001" },
        }),
      }),
    ).rejects.toThrow(/parent known to be in it/);
    await expect(
      g.fetch(`${B}/blocktemplate?id=blocktemplate-own-0001`, { method: "PATCH", body: "{}" }),
    ).rejects.toThrow(/not in the ledger/);
  });
});

describe("ledger forget", () => {
  it("drops only the named entries, without any call, and reports unknown ids", () => {
    const dir = mkdtempSync(join(tmpdir(), "ahm-live-forget-"));
    const file = join(dir, "ledger.json");
    const l = new Ledger(file);
    l.record("variablecollection", "vc-1", "MCP-TEST-collection");
    l.record("notebook", "nb-1", "MCP-TEST-notebook");
    const r = l.forget(["vc-1", "not-there"]);
    expect(r.forgotten.map((e) => e.id)).toEqual(["vc-1"]);
    expect(r.unknown).toEqual(["not-there"]);
    const again = new Ledger(file);
    expect(again.has("vc-1")).toBe(false);
    expect(again.has("nb-1")).toBe(true);
  });
});

describe("live temporary folders", () => {
  /** A run's folder holding what a live session writes: a backup and a journal line. */
  function run() {
    const temp = new LiveTemp("unit");
    writeFileSync(join(temp.dir("backups"), "mcp-test-backup.json"), "{}");
    writeFileSync(join(temp.dir("logs"), "journal-2026-11-30.jsonl"), "{}\n");
    return temp;
  }

  it("are deleted at the end when every check and every test passed", () => {
    const temp = run();
    const report = new LiveReport();
    report.check("a passing check", true);
    const file = { result: { state: "pass" }, tasks: [{ result: { state: "pass" } }] };
    expect(temp.finish(report, file)).toBe(false);
    expect(existsSync(temp.root)).toBe(false);
    expect(report.summary()).not.toContain("kept for diagnosis");
    expect(report.toJSON()).not.toHaveProperty("keptFolders");
  });

  it("are kept, with their path in the summary, when a check or a test failed", () => {
    const failedCheck = run();
    const report = new LiveReport();
    report.check("a failing check", false);
    expect(failedCheck.finish(report)).toBe(true);
    expect(existsSync(join(failedCheck.root, "backups", "mcp-test-backup.json"))).toBe(true);
    expect(report.summary()).toContain(
      `Temporary folders kept for diagnosis (a check or a test failed): ${failedCheck.root}`,
    );
    expect(report.toJSON()).toMatchObject({ keptFolders: [failedCheck.root] });

    // Every check passed, but a test threw (or a hook failed): kept too.
    const failedTest = run();
    const clean = new LiveReport();
    clean.check("a passing check", true);
    const file = {
      result: { state: "run" },
      tasks: [{ result: { state: "pass" } }, { tasks: [{ result: { state: "fail" } }] }],
    };
    expect(failedTest.finish(clean, file)).toBe(true);
    expect(existsSync(failedTest.root)).toBe(true);
    expect(clean.summary()).toContain(failedTest.root);
    const hook = run();
    expect(hook.finish(new LiveReport(), { result: { errors: [new Error("beforeAll")] } })).toBe(
      true,
    );
    expect(anyFailed(undefined)).toBe(false);
  });
});

describe("live-test harness guard, probe world (stage H)", () => {
  const PROBE_WORLD = "world-probe-fake-0003";
  function probeSetup(readOnly = true, probeWorldId: string | null = PROBE_WORLD) {
    const sent: string[] = [];
    const inner = (async (input: string | URL) => {
      const u = new URL(String(input));
      sent.push(u.pathname + u.search);
      const id = u.searchParams.get("id");
      if (u.pathname.endsWith("/world/articles"))
        return new Response(
          JSON.stringify({
            success: true,
            entities: [
              { id: id === PROBE_WORLD ? "article-in-probe-0001" : "article-in-test-0001" },
            ],
          }),
        );
      if (u.pathname.endsWith("/world/maps"))
        return new Response(
          JSON.stringify({ success: true, entities: [{ id: "map-in-probe-0001" }] }),
        );
      return new Response("{}");
    }) as typeof fetch;
    const ledger = { has: () => false, record: () => undefined };
    return {
      ...createGuardedFetch(inner, {
        testWorldId: TEST_WORLD,
        ledger,
        readOnly,
        ...(probeWorldId === null ? {} : { probeWorldId }),
      }),
      sent,
    };
  }

  it("lets a read-only run read the probe world like the test world, and keeps its elements apart", async () => {
    const g = probeSetup();
    await g.fetch(`${B}/world?id=${PROBE_WORLD}&granularity=2`);
    await g.fetch(`${B}/world/articles?id=${PROBE_WORLD}`, { method: "POST", body: "{}" });
    await g.fetch(`${B}/article?id=article-in-probe-0001&granularity=2`);
    await g.fetch(`${B}/world/maps?id=${PROBE_WORLD}`, { method: "POST", body: "{}" });
    await g.fetch(`${B}/map/layers?id=map-in-probe-0001`, { method: "POST", body: "{}" });
    await g.fetch(`${B}/world/articles?id=${TEST_WORLD}`, { method: "POST", body: "{}" });
    expect(g.sent).toHaveLength(6);
    expect(g.probeIds().sort()).toEqual(["article-in-probe-0001", "map-in-probe-0001"]);
    expect(g.discoveredIds()).toEqual(["article-in-test-0001"]);
    // Still read-only: no write reaches the probe world (or anything else).
    for (const [url, method] of [
      [`${B}/article?id=article-in-probe-0001`, "PATCH"],
      [`${B}/article?id=article-in-probe-0001`, "DELETE"],
      [`${B}/article`, "PUT"],
    ] as const)
      await expect(
        g.fetch(url, {
          method,
          body: JSON.stringify({ title: "MCP-TEST-x", world: { id: PROBE_WORLD } }),
        }),
      ).rejects.toThrow(HarnessError);
    expect(g.sent).toHaveLength(6);
  });

  it("cannot be given to a run that can write, nor be the test world", () => {
    expect(() => probeSetup(false)).toThrow(
      /probe world can only be read by a run that cannot write/,
    );
    expect(() => probeSetup(true, TEST_WORLD)).toThrow(/must differ from the test world/);
  });

  it("refuses the probe world when no probe world is configured", async () => {
    const g = probeSetup(true, null);
    await expect(g.fetch(`${B}/world?id=${PROBE_WORLD}&granularity=0`)).rejects.toThrow(
      /other than the test world/,
    );
    await expect(
      g.fetch(`${B}/world/articles?id=${PROBE_WORLD}`, { method: "POST", body: "{}" }),
    ).rejects.toThrow(/other than the test world/);
    expect(g.sent).toHaveLength(0);
  });

  it("reads probeWorldId from the live config, distinct from the test world", () => {
    const dir = mkdtempSync(join(tmpdir(), "ahm-live-probe-"));
    const p = join(dir, "c.json");
    writeFileSync(p, JSON.stringify({ testWorldId: TEST_WORLD, probeWorldId: ` ${PROBE_WORLD} ` }));
    expect(loadLiveConfig(p)).toMatchObject({ testWorldId: TEST_WORLD, probeWorldId: PROBE_WORLD });
    writeFileSync(p, JSON.stringify({ testWorldId: TEST_WORLD }));
    expect(loadLiveConfig(p).probeWorldId).toBeUndefined();
    writeFileSync(p, JSON.stringify({ testWorldId: TEST_WORLD, probeWorldId: TEST_WORLD }));
    expect(() => loadLiveConfig(p)).toThrow(/must differ from "testWorldId"/);
    writeFileSync(p, JSON.stringify({ testWorldId: TEST_WORLD, probeWorldId: 7 }));
    expect(() => loadLiveConfig(p)).toThrow(/"probeWorldId" must be a non-empty string/);
  });
});

describe("live-test harness guard, world settings (stage L)", () => {
  function guard(opts: { fields?: string[]; snapshot?: unknown; readOnly?: boolean } = {}) {
    const snapshotFile = join(mkdtempSync(join(tmpdir(), "snap-")), "snapshot.json");
    if (opts.snapshot !== undefined) writeFileSync(snapshotFile, JSON.stringify(opts.snapshot));
    const sent: string[] = [];
    const g = createGuardedFetch(
      (async (u: string | URL) => {
        sent.push(String(u));
        return new Response("{}");
      }) as typeof fetch,
      {
        testWorldId: TEST_WORLD,
        ledger: { has: () => false },
        readOnly: opts.readOnly ?? false,
        ...(opts.fields ? { worldSettings: { fields: new Set(opts.fields), snapshotFile } } : {}),
      },
    );
    const patch = (body: unknown, id = TEST_WORLD) =>
      g.fetch(`${B}/world?id=${id}`, { method: "PATCH", body: JSON.stringify(body) });
    return { patch, sent, fetch: g.fetch };
  }
  const snapshot = { world: TEST_WORLD, values: { copyright: "x", title: "T", authors: [] } };

  it("allows only the named settings of the test world, once their snapshot is on disk", async () => {
    const g = guard({ fields: ["copyright", "twitter", "title", "authors"], snapshot });
    await g.patch({ copyright: "y" });
    expect(g.sent).toHaveLength(1);
    await expect(g.patch({ copyright: "y" }, "world-other-0002")).rejects.toThrow(/other than/);
    await expect(g.patch({ displayCss: "y" })).rejects.toThrow(/not allowed in this run/);
    await expect(g.patch({ twitter: "y" })).rejects.toThrow(/not in the snapshot/);
    // Never, even when the run names them.
    await expect(g.patch({ title: "y" })).rejects.toThrow(/not allowed/);
    await expect(g.patch({ copyright: "y", authors: [] })).rejects.toThrow(/authors/);
    await expect(g.fetch(`${B}/world?id=${TEST_WORLD}`, { method: "DELETE" })).rejects.toThrow(
      /not in the ledger/,
    );
    expect(g.sent).toHaveLength(1);
  });

  it("refuses without the option, without a snapshot, with another world's, or read-only", async () => {
    const fields = ["copyright"];
    for (const [g, why] of [
      [guard({ snapshot }), /not allowed in this run/],
      [guard({ fields }), /no snapshot/],
      [guard({ fields, snapshot: { ...snapshot, world: "w2" } }), /not the test world's/],
      [guard({ fields, snapshot, readOnly: true }), /read-only/],
    ] as const) {
      await expect(g.patch({ copyright: "y" })).rejects.toThrow(why);
      expect(g.sent).toHaveLength(0);
    }
  });
});
