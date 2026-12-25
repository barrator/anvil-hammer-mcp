/** Stage G: wa_batch (dry run, token, execution, budget), user confirmation, sidebar line removal. Offline. */
import { canonical } from "../src/write/canonical.js";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { SUPPORTED_PROTOCOL_VERSIONS } from "@modelcontextprotocol/sdk/types.js";
import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config/index.js";
import { createToolContext } from "../src/server.js";
import { FIRST_MRTR_PROTOCOL } from "../src/tools/confirm.js";
import { canonical } from "../src/write/batch.js";
import { type RecordedCall, seedData } from "./helpers/fake-wa.js";
import { connect, testConfig, untrustedJson } from "./helpers/setup.js";

const EDIT = "world-edit-0003"; // edit_only
const FULL = "world-full-0004"; // full_edit
const OPEN = "world-open-0001"; // read_only
const ORDER = { entityClass: "OrganizationType", id: "otype-fake-0001", title: "Invented Order" };
const date = (d: string) => ({ date: `${d} 10:00:00.000000`, timezone_type: 3, timezone: "UTC" });
const wref = (id: string) => ({ id, entityClass: "World" });
const writes = (calls: RecordedCall[]) =>
  calls.filter((c) => ["PUT", "PATCH", "DELETE"].includes(c.method));
const tokenOf = (text: string) => /confirm: "([A-Za-z0-9_-]{20,})"/.exec(text)?.[1];

type Report = {
  op: number;
  operation: string;
  result: string;
  type?: string;
  id?: string;
  title?: string;
  reason?: string;
  send?: Record<string, unknown>;
  before?: Record<string, unknown>;
  defaults?: string[];
  stored?: string[];
  backup?: string;
};
const dryReports = (text: string) => (untrustedJson(text) as { operations: Report[] }).operations;
const runReports = (text: string) => untrustedJson(text) as Report[];

function data() {
  const d = seedData();
  const org = d.articles.find((a) => a.id === "article-edit-0002")!;
  org.sidebarcontent = "--Motto::Invented motto--\n--Founded::Year 12-- \n[p]Kept paragraph.[/p]";
  // A typed organization elsewhere teaches the type's ID by name.
  d.articles.find((a) => a.id === "article-full-0002")!.type = ORDER;
  d.articles.push({
    id: "article-edit-0003",
    title: "Invented Guildhall",
    entityClass: "Settlement",
    templateType: "settlement",
    state: "private",
    world: wref(EDIT),
    updateDate: date("2026-07-06"),
  });
  (d as { subscribergroups: unknown[] }).subscribergroups.push({
    id: "subscribergroup-edit-0001",
    title: "Invented Readers",
    world: wref(EDIT),
  });
  return d;
}

async function setup(opts: Parameters<typeof connect>[0] = {}) {
  const c = await connect({ data: data(), ...opts });
  await c.call("wa_get", { type: "article", id: "article-full-0002", granularity: "2" });
  return c;
}

const OPS = [
  {
    op: "update_article",
    id: "article-edit-0002",
    links: { type: "Invented Order", subscribergroups: ["subscribergroup-edit-0001"] },
    remove_sidebar_lines: { sidebarcontent: ["Motto"] },
  },
  { op: "upsert_article", title: "Invented Guild", template: "organization" },
  { op: "create_article", title: "Invented Squire", template: "person" },
];

describe("wa_batch: dry run, then its confirmed execution", () => {
  it("dry-runs every operation without writing, then runs them with the token", async () => {
    const { call, fake, config } = await setup();
    const dry = await call("wa_batch", { world_id: EDIT, operations: OPS });
    expect(dry.isError, dry.text).toBe(false);
    expect(writes(fake.calls)).toHaveLength(0);
    expect(dry.text).toMatch(
      /Dry run of a batch of 3 operation\(s\) on world world-edit-0003: 2 to create, 1 to update\. Nothing was written\./,
    );
    expect(dry.text).toMatch(
      /This client cannot ask the user to approve it, so the token is the only confirmation/,
    );
    const r = dryReports(dry.text);
    expect(r.map((x) => [x.op, x.result, x.type])).toEqual([
      [1, "would_update", "article"],
      [2, "would_create", "article"],
      [3, "would_create", "article"],
    ]);
    expect(r[0]!.id).toBe("article-edit-0002");
    expect(r[0]!.send).toMatchObject({
      type: { id: "otype-fake-0001" },
      subscribergroups: [{ id: "subscribergroup-edit-0001" }],
      sidebarcontent: "--Founded::Year 12-- \n[p]Kept paragraph.[/p]",
    });
    expect(r[0]!.before).toMatchObject({ sidebarcontent: expect.stringContaining("--Motto::") });
    expect(r[1]!.defaults).toEqual(expect.arrayContaining(["state=private", "isDraft=true"]));

    const token = tokenOf(dry.text)!;
    const run = await call("wa_batch", { world_id: EDIT, operations: OPS, confirm: token });
    expect(run.isError, run.text).toBe(false);
    expect(run.text).toMatch(
      /Batch [0-9a-f]{12} on world world-edit-0003: 3 done, 0 ignored \(nothing to change\), 0 refused, 0 not run\./,
    );
    expect(run.text).toMatch(/Batch budget: 3 of 300 writes in the last hour/);
    const done = runReports(run.text);
    expect(done.map((x) => x.result)).toEqual(["done", "done", "done"]);
    expect(done[0]!.backup).toMatch(/-update\.json$/);
    const org = fake.data.articles.find((a) => a.id === "article-edit-0002")!;
    expect(org.sidebarcontent).toBe("--Founded::Year 12-- \n[p]Kept paragraph.[/p]");
    expect(org.type).toEqual({ id: "otype-fake-0001" });
    const guild = fake.data.articles.find((a) => a.title === "Invented Guild")!;
    expect(guild).toMatchObject({ state: "private", isDraft: true, templateType: "organization" });
    // Journal: one line per write, with the batch's ID and the operation's rank.
    const lines = readdirSync(config.logDir)
      .filter((n) => n.startsWith("journal-"))
      .flatMap((n) => readFileSync(join(config.logDir, n), "utf8").trim().split("\n"))
      .map((l) => JSON.parse(l) as Record<string, unknown>);
    expect(lines.map((l) => [l.tool, l.op, l.action])).toEqual([
      ["wa_batch", 1, "update"],
      ["wa_batch", 2, "create"],
      ["wa_batch", 3, "create"],
    ]);
    expect(new Set(lines.map((l) => l.batch)).size).toBe(1);
    expect(String(lines[0]!.batch)).toMatch(/^[0-9a-f]{12}$/);
    expect(readFileSync(join(config.logDir, readdirSync(config.logDir)[0]!), "utf8")).not.toContain(
      token,
    );
  });

  it("needs the token of the exact same list, once, in time, and accepts any key order", async () => {
    let t = Date.parse("2026-08-01T10:00:00Z");
    const { call, fake } = await setup({ now: () => new Date(t) });
    const none = await call("wa_batch", {
      world_id: EDIT,
      operations: OPS,
      confirm: "x".repeat(32),
    });
    expect(none.text).toMatch(/token is unknown, already used, or from another session/);

    const changed = [
      ...OPS.slice(0, 2),
      { op: "create_article", title: "Other", template: "person" },
    ];
    const token = tokenOf((await call("wa_batch", { world_id: EDIT, operations: OPS })).text)!;
    const other = await call("wa_batch", { world_id: EDIT, operations: changed, confirm: token });
    expect(other.text).toMatch(
      /the operations differ from the ones the dry run checked; .* it is now invalid/,
    );
    const after = await call("wa_batch", { world_id: EDIT, operations: OPS, confirm: token });
    expect(after.text).toMatch(/token is unknown, already used/);

    const reordered = OPS.map((o) => Object.fromEntries(Object.entries(o).reverse()));
    const t2 = tokenOf((await call("wa_batch", { world_id: EDIT, operations: OPS })).text)!;
    t += 11 * 60_000;
    const late = await call("wa_batch", { world_id: EDIT, operations: reordered, confirm: t2 });
    expect(late.text).toMatch(/the confirmation token expired \(it is valid 10 minutes\)/);
    expect(writes(fake.calls)).toHaveLength(0);

    const t3 = tokenOf((await call("wa_batch", { world_id: EDIT, operations: OPS })).text)!;
    const ok = await call("wa_batch", { world_id: EDIT, operations: reordered, confirm: t3 });
    expect(ok.text).toMatch(/3 done/);
    const again = await call("wa_batch", { world_id: EDIT, operations: OPS, confirm: t3 });
    expect(again.text).toMatch(/token is unknown, already used/);
  });

  it("issues no token when an operation is refused, and refuses unwritable worlds whole", async () => {
    const { call, fake } = await setup({ config: { batchMaxOperations: 3 } });
    const r = await call("wa_batch", {
      world_id: EDIT,
      operations: [
        { op: "update_article", id: "article-full-0001", fields: { title: "Elsewhere" } },
        { op: "create_article", title: "Bad", template: "person", fields: { notAField: 1 } },
        { op: "update_article", id: "article-edit-0001", fields: { nickname: "One" } },
        { op: "update_article", id: "article-edit-0001", fields: { nickname: "Two" } },
      ].slice(0, 3),
    });
    const reports = dryReports(r.text);
    expect(reports[0]!.reason).toMatch(
      /belongs to world world-full-0004, not to the batch's world/,
    );
    expect(reports[1]!.result).toBe("refused");
    expect(r.text).toMatch(/2 operation\(s\) refused .* No token was issued\./);
    expect(tokenOf(r.text)).toBeUndefined();

    const dup = await call("wa_batch", {
      world_id: EDIT,
      operations: [
        { op: "update_article", id: "article-edit-0001", fields: { nickname: "One" } },
        { op: "update_article", id: "article-edit-0001", fields: { nickname: "Two" } },
      ],
    });
    expect(dryReports(dup.text)[1]!.reason).toMatch(/operation 1 already targets this element/);
    const big = await call("wa_batch", {
      world_id: EDIT,
      operations: Array.from({ length: 4 }, (_, i) => ({ op: "create_article", title: `T${i}` })),
    });
    expect(big.text).toMatch(/4 operations; a batch holds at most 3 \(WA_BATCH_MAX_OPERATIONS\)/);
    expect((await call("wa_batch", { world_id: OPEN, operations: OPS })).text).toMatch(
      /this world is read_only; batches need full_edit or edit_only/,
    );
    const before = fake.calls.length;
    expect(
      (await call("wa_batch", { world_id: "world-blocked-0002", operations: OPS })).text,
    ).toMatch(/Not found: world "world-blocked-0002"/);
    expect(fake.calls.length).toBe(before);
    expect(writes(fake.calls)).toHaveLength(0);
  });

  it("stops at the first refusal by default, or runs the others with on_error: continue", async () => {
    const ops = [
      { op: "update_article", id: "article-edit-0001", fields: { nickname: "First" } },
      { op: "update_article", id: "article-edit-0002", title: "Second" },
      { op: "update_article", id: "article-edit-0003", title: "Third" },
    ];
    for (const onError of ["stop", "continue"] as const) {
      const { call, fake } = await setup();
      const token = tokenOf((await call("wa_batch", { world_id: EDIT, operations: ops })).text)!;
      // Someone edits the second article on the site after the dry run.
      fake.data.articles.find((a) => a.id === "article-edit-0002")!.updateDate = date("2030-01-01");
      const r = await call("wa_batch", {
        world_id: EDIT,
        operations: ops,
        confirm: token,
        on_error: onError,
      });
      const reports = runReports(r.text);
      expect(reports[1]!.result).toBe("refused");
      expect(reports[1]!.reason).toMatch(/changed by someone else since the batch's dry run/);
      expect(reports.map((x) => x.result)).toEqual(
        onError === "stop" ? ["done", "refused", "not_run"] : ["done", "refused", "done"],
      );
      if (onError === "stop") expect(r.text).toMatch(/It stopped at the first refusal/);
    }
  });

  it("marks an operation that changes nothing as ignored, and gives no token when nothing would change", async () => {
    const { call, fake } = await setup();
    const same = [
      {
        op: "update_article",
        id: "article-edit-0001",
        fields: { content: "Original invented content." },
        replace_fields: ["content"],
      },
    ];
    const r = await call("wa_batch", { world_id: EDIT, operations: same });
    expect(dryReports(r.text)[0]!.result).toBe("ignored");
    expect(r.text).toMatch(
      /Nothing to write: every operation would change nothing\. No token was issued\./,
    );
    const mixed = [...same, { op: "create_article", title: "Invented Page" }];
    const token = tokenOf((await call("wa_batch", { world_id: EDIT, operations: mixed })).text)!;
    const run = await call("wa_batch", { world_id: EDIT, operations: mixed, confirm: token });
    expect(runReports(run.text).map((x) => x.result)).toEqual(["ignored", "done"]);
    expect(writes(fake.calls)).toHaveLength(1);
  });
});

describe("upsert_article", () => {
  it("updates the one article of the same template with that exact title, creates otherwise", async () => {
    const { call } = await setup();
    const r = await call("wa_batch", {
      world_id: EDIT,
      operations: [
        {
          op: "upsert_article",
          title: "Editable Organization",
          template: "organization",
          fields: { motto: "Invented new motto" },
        },
        { op: "upsert_article", title: "Editable Organization", template: "person" },
        { op: "upsert_article", title: "editable organization", template: "organization" },
      ],
    });
    expect(dryReports(r.text).map((x) => [x.result, x.id])).toEqual([
      ["would_update", "article-edit-0002"],
      ["would_create", undefined],
      ["would_create", undefined],
    ]);
    // Run again with nothing new: the matching article is left as it is.
    const again = await call("wa_batch", {
      world_id: EDIT,
      operations: [
        { op: "upsert_article", title: "Editable Organization", template: "organization" },
      ],
    });
    expect(dryReports(again.text)[0]).toMatchObject({ result: "ignored", id: "article-edit-0002" });
  });

  it("refuses several matches, and a create whose title appeared since the dry run", async () => {
    const { call, fake } = await setup();
    fake.data.articles.push({
      id: "article-edit-0004",
      title: "Editable Organization",
      entityClass: "Organization",
      templateType: "organization",
      world: wref(EDIT),
      updateDate: date("2026-07-07"),
    });
    const two = await call("wa_batch", {
      world_id: EDIT,
      operations: [
        { op: "upsert_article", title: "Editable Organization", template: "organization" },
      ],
    });
    expect(dryReports(two.text)[0]!.reason).toMatch(
      /2 organization articles are titled "Editable Organization" in this world \(article-edit-0002, article-edit-0004\)/,
    );
    const ops = [
      { op: "upsert_article", title: "Invented Mint", template: "organization" },
      { op: "create_article", title: "Invented Coin" },
    ];
    const token = tokenOf((await call("wa_batch", { world_id: EDIT, operations: ops })).text)!;
    fake.data.articles.push({
      id: "article-edit-0005",
      title: "Invented Mint",
      entityClass: "Organization",
      world: wref(EDIT),
      updateDate: date("2026-07-08"),
    });
    const run = await call("wa_batch", { world_id: EDIT, operations: ops, confirm: token });
    const reports = runReports(run.text);
    expect(reports[0]!.reason).toMatch(
      /was created since the dry run\. Run the dry run again: it will update it/,
    );
    expect(reports.map((x) => x.result)).toEqual(["refused", "not_run"]);
    expect(writes(fake.calls)).toHaveLength(0);
  });
});

describe("batch budget", () => {
  it("has a budget of its own: the single-write cap is neither used nor raised", async () => {
    const { call, config } = await setup({
      config: { maxWritesPerHour: 1, maxBatchWritesPerHour: 3 },
    });
    await call("wa_get", { type: "article", id: "article-edit-0001" });
    expect(
      (await call("wa_update_article", { id: "article-edit-0001", fields: { nickname: "A" } }))
        .isError,
    ).toBe(false);
    const two = [
      { op: "create_article", title: "Invented One" },
      { op: "create_article", title: "Invented Two" },
    ];
    const t1 = tokenOf((await call("wa_batch", { world_id: EDIT, operations: two })).text)!;
    expect((await call("wa_batch", { world_id: EDIT, operations: two, confirm: t1 })).text).toMatch(
      /2 done/,
    );
    // The single-write cap is still full.
    expect(
      (await call("wa_update_article", { id: "article-edit-0001", fields: { nickname: "B" } }))
        .text,
    ).toMatch(
      /write limit is reached: 1 write\(s\) sent to World Anvil in the last hour, limit 1 \(WA_MAX_WRITES_PER_HOUR\)/,
    );
    // Two more do not fit in a budget of 3: refused whole, before any write.
    const more = [
      { op: "create_article", title: "Invented Three" },
      { op: "create_article", title: "Invented Four" },
    ];
    const t2 = tokenOf((await call("wa_batch", { world_id: EDIT, operations: more })).text)!;
    const refused = await call("wa_batch", { world_id: EDIT, operations: more, confirm: t2 });
    expect(refused.text).toMatch(
      /these 2 writes do not fit in the hourly limit: 2 batch write\(s\) sent to World Anvil in the last hour, limit 3 \(WA_MAX_BATCH_WRITES_PER_HOUR\)\. They are possible from .* Nothing was sent\./,
    );
    // After a restart, each count starts again from its own journal lines.
    const again = await connect({ data: data(), config: { ...config } });
    const t3 = tokenOf((await again.call("wa_batch", { world_id: EDIT, operations: more })).text)!;
    expect(
      (await again.call("wa_batch", { world_id: EDIT, operations: more, confirm: t3 })).text,
    ).toMatch(/2 batch write\(s\) sent to World Anvil in the last hour, limit 3/);
  });
});

describe("confirmation by the user (elicitation)", () => {
  const two = [
    { op: "update_article", id: "article-edit-0001", fields: { nickname: "Asked" } },
    { op: "create_article", title: "Invented Asked Page" },
  ];

  it("asks the user with a summary, and runs only on an explicit yes", async () => {
    const { call, fake, elicited } = await setup({
      elicit: () => ({ action: "accept", content: { confirm: true } }),
    });
    const dry = await call("wa_batch", { world_id: EDIT, operations: two });
    expect(dry.text).toMatch(/The user will then be asked to approve the batch/);
    expect(elicited).toHaveLength(0);
    const run = await call("wa_batch", {
      world_id: EDIT,
      operations: two,
      confirm: tokenOf(dry.text)!,
    });
    expect(run.text).toMatch(/2 done/);
    expect(elicited).toHaveLength(1);
    expect(elicited[0]).toContain(
      'Write to the World Anvil world "Testland Gamma" (world-edit-0003)?',
    );
    expect(elicited[0]).toContain("1 to create (1 article); 1 to update (1 article).");
    expect(elicited[0]).toContain("Titles: Editable Person; Invented Asked Page.");
    expect(elicited[0]).toContain("New elements are private and draft.");
    expect(writes(fake.calls)).toHaveLength(2);
  });

  for (const [answer, why] of [
    [{ action: "decline" }, /the user declined/],
    [{ action: "cancel" }, /the user cancelled/],
    [{ action: "accept", content: { confirm: false } }, /the user answered no/],
  ] as const) {
    it(`writes nothing and invalidates the token when the user does not approve (${answer.action})`, async () => {
      const { call, fake } = await setup({ elicit: () => answer });
      const token = tokenOf((await call("wa_batch", { world_id: EDIT, operations: two })).text)!;
      const run = await call("wa_batch", { world_id: EDIT, operations: two, confirm: token });
      expect(run.text).toMatch(why);
      expect(run.text).toMatch(/Nothing was written/);
      expect(writes(fake.calls)).toHaveLength(0);
      expect(
        (await call("wa_batch", { world_id: EDIT, operations: two, confirm: token })).text,
      ).toMatch(/token is unknown, already used/);
    });
  }

  it("treats no answer in time as a refusal, and says what to do if no question appeared", async () => {
    const { call, fake } = await setup({
      elicit: () => new Promise(() => undefined),
      confirmTimeoutMs: 50,
    });
    const token = tokenOf((await call("wa_batch", { world_id: EDIT, operations: two })).text)!;
    const run = await call("wa_batch", { world_id: EDIT, operations: two, confirm: token });
    expect(run.text).toContain(
      "The client said it can ask the user, but no answer came. If no question appeared, the client may not " +
        "show it; WA_CONFIRM_WITH_USER=off falls back to the token. Nothing was written.",
    );
    expect(writes(fake.calls)).toHaveLength(0);

    const del = await setup({
      config: { enableDelete: true },
      elicit: () => new Promise(() => undefined),
      confirmTimeoutMs: 50,
    });
    await del.call("wa_get", { type: "article", id: "article-full-0001" });
    const d = await del.call("wa_delete", { type: "article", id: "article-full-0001" });
    expect(d.text).toContain(
      "The client said it can ask the user, but no answer came. If no question appeared, the client may not " +
        "show it; WA_CONFIRM_WITH_USER=off deletes without asking (the backup is still saved first). " +
        "Nothing was written.",
    );
    expect(writes(del.fake.calls)).toHaveLength(0);
    expect(readdirSync(del.config.backupDir)).toHaveLength(0);
  });

  it("reads WA_CONFIRM_TIMEOUT_SECONDS", () => {
    const env = { WA_APP_KEY: "fake-app-key-1234", WA_AUTH_TOKEN: "fake-token-5678" };
    expect(loadConfig(env).confirmTimeoutSeconds).toBe(120);
    expect(loadConfig({ ...env, WA_CONFIRM_TIMEOUT_SECONDS: "300" }).confirmTimeoutSeconds).toBe(
      300,
    );
    for (const bad of ["5", "601", "1.5"])
      expect(() => loadConfig({ ...env, WA_CONFIRM_TIMEOUT_SECONDS: bad })).toThrow(
        /WA_CONFIRM_TIMEOUT_SECONDS must be an integer between 10 and 600/,
      );
    expect(createToolContext(testConfig({ confirmTimeoutSeconds: 45 })).confirmTimeoutMs).toBe(
      45_000,
    );
  });

  it("does not ask with WA_CONFIRM_WITH_USER=off, nor for single writes", async () => {
    const { call, elicited } = await setup({
      config: { confirmWithUser: "off" },
      elicit: () => ({ action: "decline" }),
    });
    const dry = await call("wa_batch", { world_id: EDIT, operations: two });
    expect(dry.text).toMatch(
      /Confirmation by the user is turned off on this server \(WA_CONFIRM_WITH_USER=off\), so the token is the only confirmation/,
    );
    expect(dry.text).not.toMatch(/This client cannot ask the user/);
    expect(
      (await call("wa_batch", { world_id: EDIT, operations: two, confirm: tokenOf(dry.text)! }))
        .text,
    ).toMatch(/2 done/);
    const asking = await setup({ elicit: () => ({ action: "decline" }) });
    await asking.call("wa_get", { type: "article", id: "article-edit-0001" });
    const unit = await asking.call("wa_update_article", {
      id: "article-edit-0001",
      fields: { nickname: "Solo" },
    });
    expect(unit.isError, unit.text).toBe(false);
    expect(asking.elicited).toHaveLength(0);
    expect(elicited).toHaveLength(0);
  });

  it("asks before a delete, never for its dry run, and deletes nothing on a no", async () => {
    const yes = await setup({
      config: { enableDelete: true },
      elicit: () => ({ action: "accept", content: { confirm: true } }),
    });
    await yes.call("wa_get", { type: "article", id: "article-full-0001" });
    expect(
      (await yes.call("wa_delete", { type: "article", id: "article-full-0001", dry_run: true }))
        .isError,
    ).toBe(false);
    expect(yes.elicited).toHaveLength(0);
    const d = await yes.call("wa_delete", { type: "article", id: "article-full-0001" });
    expect(d.isError, d.text).toBe(false);
    expect(yes.elicited[0]).toMatch(
      /^Delete the article "Deletable Article" \(article-full-0001\) in the World Anvil world "Testland Delta" \(world-full-0004\)\? A full backup is saved first/,
    );

    const no = await setup({
      config: { enableDelete: true },
      elicit: () => ({ action: "decline" }),
    });
    await no.call("wa_get", { type: "article", id: "article-full-0001" });
    const r = await no.call("wa_delete", { type: "article", id: "article-full-0001" });
    expect(r.text).toMatch(/Refused: the user declined\. Nothing was written\./);
    expect(writes(no.fake.calls)).toHaveLength(0);
    expect(readdirSync(no.config.backupDir)).toHaveLength(0);

    const plain = await setup({ config: { enableDelete: true } });
    await plain.call("wa_get", { type: "article", id: "article-full-0001" });
    expect(
      (await plain.call("wa_delete", { type: "article", id: "article-full-0001" })).isError,
    ).toBe(false);
  });

  it("recognizes the older capability form, elicitation: {}", async () => {
    const { call, fake, elicited } = await setup({
      elicitCapability: {},
      elicit: () => ({ action: "decline" }),
    });
    const dry = await call("wa_batch", { world_id: EDIT, operations: two });
    expect(dry.text).toMatch(/The user will then be asked to approve the batch/);
    const run = await call("wa_batch", {
      world_id: EDIT,
      operations: two,
      confirm: tokenOf(dry.text)!,
    });
    expect(run.text).toMatch(/the user declined/);
    expect(elicited).toHaveLength(1);
    expect(writes(fake.calls)).toHaveLength(0);
  });

  it("says what applies: no backup line without updates, no privacy line without creates", async () => {
    const { call, elicited } = await setup({
      elicit: () => ({ action: "accept", content: { confirm: true } }),
    });
    for (const ops of [
      [{ op: "create_article", title: "Invented Only Create" }],
      [{ op: "update_article", id: "article-edit-0001", fields: { nickname: "Only update" } }],
    ]) {
      const t = tokenOf((await call("wa_batch", { world_id: EDIT, operations: ops })).text)!;
      await call("wa_batch", { world_id: EDIT, operations: ops, confirm: t });
    }
    expect(elicited[0]).toContain("New elements are private and draft.");
    expect(elicited[0]).not.toContain("backup");
    expect(elicited[1]).toContain("A backup is saved before each update.");
    expect(elicited[1]).not.toContain("New elements");
  });

  it("checks the budget again after the user's answer, before the first write", async () => {
    const a = [
      { op: "create_article", title: "Invented Batch A1" },
      { op: "create_article", title: "Invented Batch A2" },
    ];
    const b = [
      { op: "create_article", title: "Invented Batch B1" },
      { op: "create_article", title: "Invented Batch B2" },
    ];
    let other: (() => Promise<unknown>) | undefined;
    const c = await setup({
      config: { maxBatchWritesPerHour: 3 },
      elicit: async (message) => {
        // While the user reads batch A's question, batch B runs and takes most of the budget.
        if (message.includes("Invented Batch A1") && other) {
          const run = other;
          other = undefined;
          await run();
        }
        return { action: "accept", content: { confirm: true } };
      },
    });
    const ta = tokenOf((await c.call("wa_batch", { world_id: EDIT, operations: a })).text)!;
    const tb = tokenOf((await c.call("wa_batch", { world_id: EDIT, operations: b })).text)!;
    other = () => c.call("wa_batch", { world_id: EDIT, operations: b, confirm: tb });
    const r = await c.call("wa_batch", { world_id: EDIT, operations: a, confirm: ta });
    expect(r.text).toMatch(/these 2 writes do not fit in the hourly limit: 2 batch write\(s\)/);
    expect(c.fake.data.articles.some((x) => x.title === "Invented Batch A1")).toBe(false);
    expect(c.fake.data.articles.some((x) => x.title === "Invented Batch B1")).toBe(true);
  });

  it("waits for the MRTR switch: the SDK still negotiates only versions with server-initiated requests", () => {
    // When this fails, the SDK speaks 2026-07-28 or later: src/tools/confirm.ts must return an
    // InputRequiredResult instead of awaiting elicitInput before that SDK update is merged.
    for (const v of SUPPORTED_PROTOCOL_VERSIONS) expect(v < FIRST_MRTR_PROTOCOL, v).toBe(true);
  });
});

describe("remove_sidebar_lines", () => {
  it("removes the lines of the given keys and keeps every other byte", async () => {
    const { call, fake } = await setup();
    await call("wa_get", { type: "article", id: "article-edit-0002" });
    const r = await call("wa_update_article", {
      id: "article-edit-0002",
      remove_sidebar_lines: { sidebarcontent: ["Founded"] },
    });
    expect(r.isError, r.text).toBe(false);
    expect(fake.data.articles.find((a) => a.id === "article-edit-0002")!.sidebarcontent).toBe(
      "--Motto::Invented motto--\n[p]Kept paragraph.[/p]",
    );
  });

  it("refuses a key that is not there, a field that is not text, and a field changed at the same time", async () => {
    const { call, fake } = await setup();
    await call("wa_get", { type: "article", id: "article-edit-0002" });
    const cases: [Record<string, unknown>, RegExp][] = [
      [{ remove_sidebar_lines: { sidebarcontent: ["Nope"] } }, /has no sidebar line for "Nope"/],
      [
        { remove_sidebar_lines: { title: ["Motto"] } },
        /"title" is not a text field of organization/,
      ],
      [
        {
          remove_sidebar_lines: { sidebarcontent: ["Motto"] },
          fields: { sidebarcontent: "x" },
          replace_fields: ["sidebarcontent"],
        },
        /"sidebarcontent" is both changed and given sidebar lines to remove/,
      ],
    ];
    for (const [args, why] of cases)
      expect((await call("wa_update_article", { id: "article-edit-0002", ...args })).text).toMatch(
        why,
      );
    expect(writes(fake.calls)).toHaveLength(0);
  });
});

describe("configuration", () => {
  const env = { WA_APP_KEY: "fake-app-key-1234", WA_AUTH_TOKEN: "fake-token-5678" };
  it("defaults to 25 operations, 300 batch writes per hour, and confirmation auto", () => {
    const c = loadConfig(env);
    expect([c.batchMaxOperations, c.maxBatchWritesPerHour, c.confirmWithUser]).toEqual([
      25,
      300,
      "auto",
    ]);
    expect(loadConfig({ ...env, WA_CONFIRM_WITH_USER: "off" }).confirmWithUser).toBe("off");
    expect(() => loadConfig({ ...env, WA_CONFIRM_WITH_USER: "ask" })).toThrow(/"auto" or "off"/);
    expect(() => loadConfig({ ...env, WA_BATCH_MAX_OPERATIONS: "101" })).toThrow(
      /between 1 and 100/,
    );
    expect(() => loadConfig({ ...env, WA_MAX_BATCH_WRITES_PER_HOUR: "0" })).toThrow(
      /between 1 and 10000/,
    );
  });

  it("digests a list the same way whatever its key order", () => {
    expect(canonical({ b: 1, a: [{ d: 2, c: 3 }] })).toBe(canonical({ a: [{ c: 3, d: 2 }], b: 1 }));
    expect(canonical([1, 2])).not.toBe(canonical([2, 1]));
  });
});

void FULL;
