/** Stage F: the write cap and the change journal. Offline. */
import { createHash } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadConfig } from "../src/config/index.js";
import { TechLog } from "../src/http/techlog.js";
import { Redactor } from "../src/redact.js";
import { WriteCap } from "../src/write/cap.js";
import { journalValue, textDelta } from "../src/write/journal.js";
import { FAKE_TOKEN, type RecordedCall } from "./helpers/fake-wa.js";
import { connect } from "./helpers/setup.js";

const tmp = (p: string) => mkdtempSync(join(tmpdir(), p));
const sent = (calls: RecordedCall[]) =>
  calls.filter((c) => ["PUT", "PATCH", "DELETE"].includes(c.method));

type Entry = Record<string, unknown> & { fields?: Record<string, Record<string, unknown>> };
function journal(dir: string): Entry[] {
  return readdirSync(dir)
    .filter((n) => n.startsWith("journal-"))
    .sort()
    .flatMap((n) =>
      readFileSync(join(dir, n), "utf8")
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l) as Entry),
    );
}
const raw = (dir: string) =>
  readdirSync(dir)
    .filter((n) => n.startsWith("journal-"))
    .map((n) => readFileSync(join(dir, n), "utf8"))
    .join("");

/** A clock the test moves by hand. */
function clock(iso: string) {
  let t = Date.parse(iso);
  return { now: () => new Date(t), advance: (ms: number) => (t += ms) };
}

afterEach(() => vi.restoreAllMocks());

describe("journal values", () => {
  it("keeps a value of 200 characters or less whole, and digests a longer one", () => {
    const short = "a".repeat(200);
    expect(journalValue(short)).toBe(short);
    const long = "b".repeat(201);
    expect(journalValue(long)).toEqual({
      chars: 201,
      sha256: createHash("sha256").update(long).digest("hex").slice(0, 12),
    });
    expect(journalValue({ id: "article-edit-0001" })).toEqual({ id: "article-edit-0001" });
    expect(journalValue({ data: "c".repeat(300) })).toMatchObject({ chars: 311 });
    expect(journalValue(null)).toBeNull();
    expect(journalValue(true)).toBe(true);
  });

  it("counts the characters added and removed outside the common start and end", () => {
    expect(textDelta("abcXdef", "abcYYdef")).toEqual({ added: 2, removed: 1 });
    expect(textDelta("same", "same")).toEqual({ added: 0, removed: 0 });
    expect(textDelta("aaa", "aaaa")).toEqual({ added: 1, removed: 0 });
    expect(textDelta("", "new")).toEqual({ added: 3, removed: 0 });
    expect(textDelta("gone", "")).toEqual({ added: 0, removed: 4 });
  });
});

describe("change journal", () => {
  it("writes one line per update: tool, action, element, world, backup, short values whole", async () => {
    const logDir = join(tmp("ahm-j-"), "logs");
    const { call, config } = await connect({ config: { logDir } });
    await call("wa_get", { type: "article", id: "article-edit-0001" });
    const r = await call("wa_update_article", {
      id: "article-edit-0001",
      fields: { nickname: "Invented new nickname" },
    });
    expect(r.isError, r.text).toBe(false);
    const entries = journal(config.logDir);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toEqual({
      ts: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/),
      tool: "wa_update_article",
      action: "update",
      type: "article",
      id: "article-edit-0001",
      world: "world-edit-0003",
      backup: expect.stringMatching(/-update\.json$/),
      result: "ok",
      fields: { nickname: { before: "Original nickname", after: "Invented new nickname" } },
    });
    const [file] = readdirSync(logDir);
    expect(file).toMatch(/^journal-\d{4}-\d{2}-\d{2}\.jsonl$/);
    expect(statSync(join(logDir, file!)).mode & 0o777).toBe(0o600);
    expect(statSync(logDir).mode & 0o777).toBe(0o700);
  });

  it("keeps no excerpt of a long text: length, short hash, characters added and removed", async () => {
    const { call, config } = await connect();
    await call("wa_get", { type: "article", id: "article-edit-0001" });
    const long = `Zephyrquill ${"invented words ".repeat(20)}`;
    const r = await call("wa_update_article", {
      id: "article-edit-0001",
      replace_fields: ["content"],
      fields: { content: long },
    });
    expect(r.isError, r.text).toBe(false);
    const a = await call("wa_update_article", {
      id: "article-edit-0001",
      append: { content: "Quillzephyr closing paragraph." },
    });
    expect(a.isError, a.text).toBe(false);
    const [first, second] = journal(config.logDir);
    const c1 = first!.fields!.content!;
    expect(c1.before).toBe("Original invented content.");
    expect(c1.after).toEqual({
      chars: expect.any(Number),
      sha256: expect.stringMatching(/^[0-9a-f]{12}$/),
    });
    expect(c1.removed).toBeGreaterThan(0);
    const c2 = second!.fields!.content!;
    // The second write starts from the text the first one left.
    expect(c2.before).toEqual(c1.after);
    expect(c2.removed).toBe(0);
    expect(c2.added).toBeGreaterThan("Quillzephyr closing paragraph.".length);
    expect(raw(config.logDir)).not.toMatch(/Zephyrquill|Quillzephyr|invented words/);
  });

  it("journals a create with the values read back and the fields World Anvil ignored", async () => {
    const { call, config } = await connect({ fake: { ignore: (_t, f) => f === "motto" } });
    const r = await call("wa_create_article", {
      world_id: "world-edit-0003",
      title: "Invented Guild",
      template: "organization",
      fields: { motto: "Invented motto" },
    });
    expect(r.isError, r.text).toBe(false);
    const [e] = journal(config.logDir);
    expect(e).toMatchObject({
      tool: "wa_create_article",
      action: "create",
      type: "article",
      id: expect.stringMatching(/^created-article-/),
      world: "world-edit-0003",
      result: "ok",
      ignored: ["motto"],
    });
    expect(e!.backup).toBeUndefined();
    expect(e!.fields!.title).toEqual({ after: "Invented Guild" });
    expect(e!.fields!.state).toEqual({ after: "private" });
    expect(e!.fields!.motto).toEqual({});
    expect(e!.fields!.world).toBeUndefined();
  });

  it("redacts keys from journal lines", async () => {
    const { call, config } = await connect();
    await call("wa_get", { type: "article", id: "article-edit-0001" });
    await call("wa_update_article", {
      id: "article-edit-0001",
      fields: { nickname: `pasted ${FAKE_TOKEN} by mistake` },
    });
    expect(raw(config.logDir)).not.toContain(FAKE_TOKEN);
    expect(journal(config.logDir)[0]!.fields!.nickname!.after).toBe("pasted [REDACTED] by mistake");
  });

  it("journals a write World Anvil refuses (kind only, never the message), and counts it", async () => {
    const { call, config, fake } = await connect({
      config: { maxWritesPerHour: 1 },
      fake: {
        override: (c) =>
          c.method === "PATCH"
            ? new Response(JSON.stringify({ success: false, error: "invented refusal text" }), {
                status: 422,
                headers: { "content-type": "application/json" },
              })
            : undefined,
      },
    });
    await call("wa_get", { type: "article", id: "article-edit-0001" });
    const r = await call("wa_update_article", {
      id: "article-edit-0001",
      fields: { nickname: "Refused nickname" },
    });
    expect(r.isError).toBe(true);
    const [e] = journal(config.logDir);
    expect(e).toMatchObject({
      action: "update",
      result: "failed",
      error: "rejected",
      backup: expect.any(String),
      fields: { nickname: { before: "Original nickname", after: "Refused nickname" } },
    });
    expect(raw(config.logDir)).not.toContain("invented refusal text");
    const again = await call("wa_update_article", {
      id: "article-edit-0001",
      fields: { nickname: "Second try" },
    });
    expect(again.text).toMatch(/write limit is reached/);
    expect(sent(fake.calls)).toHaveLength(1);
  });

  it("journals an accepted write whose read-back failed as unverified", async () => {
    let patched = false;
    const { call, config } = await connect({
      fake: {
        override: (c) => {
          if (c.method === "PATCH") patched = true;
          else if (patched && c.method === "GET" && c.path === "article")
            return new Response("", { status: 500 });
          return undefined;
        },
      },
    });
    await call("wa_get", { type: "article", id: "article-edit-0001" });
    const r = await call("wa_update_article", {
      id: "article-edit-0001",
      fields: { nickname: "Unconfirmed nickname" },
    });
    expect(r.isError).toBe(true);
    expect(journal(config.logDir)[0]).toMatchObject({
      result: "unverified",
      error: "server",
      fields: { nickname: { before: "Original nickname", after: "Unconfirmed nickname" } },
    });
  });

  it("journals a create that returned no ID as unverified, and counts it", async () => {
    const { call, config } = await connect({
      config: { maxWritesPerHour: 1 },
      fake: {
        override: (c) =>
          c.method === "PUT"
            ? new Response(JSON.stringify({ success: true }), {
                headers: { "content-type": "application/json" },
              })
            : undefined,
      },
    });
    const r = await call("wa_create_article", { world_id: "world-edit-0003", title: "No ID" });
    expect(r.text).toMatch(/did not return the new element's ID/);
    expect(journal(config.logDir)[0]).toMatchObject({
      action: "create",
      result: "unverified",
      error: "no_id",
      fields: { title: { after: "No ID" } },
    });
    const again = await call("wa_create_article", { world_id: "world-edit-0003", title: "Again" });
    expect(again.text).toMatch(/write limit is reached/);
  });

  it("records the upsert tools by name", async () => {
    const { call, config } = await connect();
    const r = await call("wa_upsert_secret", {
      world_id: "world-edit-0003",
      title: "Invented secret",
      content: "Invented secret text.",
    });
    expect(r.isError, r.text).toBe(false);
    expect(journal(config.logDir)[0]).toMatchObject({
      tool: "wa_upsert_secret",
      action: "create",
      type: "secret",
      result: "ok",
    });
  });

  it("refuses a write before sending when the journal cannot be opened, without counting it", async () => {
    const dir = tmp("ahm-j-");
    const logDir = join(dir, "logs");
    writeFileSync(logDir, ""); // a file where the folder should be
    const { call, fake, config } = await connect({
      config: { logDir, maxWritesPerHour: 1, enableDelete: true },
    });
    await call("wa_get", { type: "article", id: "article-edit-0001" });
    await call("wa_get", { type: "article", id: "article-full-0001" });
    const refusals = [
      await call("wa_update_article", { id: "article-edit-0001", fields: { nickname: "No" } }),
      await call("wa_create_article", { world_id: "world-edit-0003", title: "No journal" }),
      await call("wa_delete", { type: "article", id: "article-full-0001" }),
    ];
    for (const r of refusals)
      expect(r.text).toMatch(
        /Refused: the change journal cannot be written in the logs folder \(WA_LOG_DIR\): E[A-Z]+\. Every write is journaled, so nothing was sent\./,
      );
    expect(sent(fake.calls)).toHaveLength(0);
    expect(readdirSync(config.backupDir)).toHaveLength(0);
    // Once the folder is fixed, the write goes through: the refusals were not counted (limit 1).
    rmSync(logDir);
    const ok = await call("wa_update_article", {
      id: "article-edit-0001",
      fields: { nickname: "Now journaled" },
    });
    expect(ok.isError, ok.text).toBe(false);
    expect(journal(logDir)).toHaveLength(1);
  });

  it("keeps a write already sent when the journal line then fails, and says so", async () => {
    const logDir = tmp("ahm-j-");
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const { call, fake } = await connect({
      config: { logDir },
      fake: {
        // The check before sending passed; the day file becomes a folder before the line is appended.
        override: (c) => {
          if (c.method === "PATCH")
            for (const n of readdirSync(logDir)) {
              rmSync(join(logDir, n));
              mkdirSync(join(logDir, n));
            }
          return undefined;
        },
      },
    });
    await call("wa_get", { type: "article", id: "article-edit-0001" });
    const r = await call("wa_update_article", {
      id: "article-edit-0001",
      fields: { nickname: "Still written" },
    });
    expect(r.isError, r.text).toBe(false);
    expect(r.text).toMatch(/change journal could not be written .*the write itself was sent/);
    expect(sent(fake.calls)).toHaveLength(1);
    expect(fake.data.articles.find((a) => a.id === "article-edit-0001")!.nickname).toBe(
      "Still written",
    );
    expect(err).toHaveBeenCalledTimes(1);
  });

  it("deletes day files past the retention at startup, and leaves the technical log alone", async () => {
    const logDir = tmp("ahm-j-");
    for (const n of [
      "journal-2026-01-01.jsonl",
      "journal-2026-07-30.jsonl",
      "technical-2026-01-01.jsonl",
    ])
      writeFileSync(join(logDir, n), "");
    const { now } = clock("2026-08-01T12:00:00Z");
    await connect({ config: { logDir, journalRetentionDays: 180 }, now });
    expect(readdirSync(logDir).sort()).toEqual([
      "journal-2026-07-30.jsonl",
      "technical-2026-01-01.jsonl",
    ]);
    // The technical log's own retention never touches the journal.
    new TechLog(logDir, 1, new Redactor([]), now).prune();
    expect(readdirSync(logDir)).toEqual(["journal-2026-07-30.jsonl"]);
  });
});

describe("write cap", () => {
  it("refuses once the limit is reached, with the count and the next possible time", async () => {
    const c = clock("2026-08-01T10:00:00Z");
    const { call, fake, config } = await connect({ config: { maxWritesPerHour: 2 }, now: c.now });
    await call("wa_get", { type: "article", id: "article-edit-0001" });
    for (const nickname of ["One", "Two"]) {
      const r = await call("wa_update_article", { id: "article-edit-0001", fields: { nickname } });
      expect(r.isError, r.text).toBe(false);
      c.advance(60_000);
    }
    const backups = readdirSync(config.backupDir, { recursive: true }).length;
    const r = await call("wa_update_article", {
      id: "article-edit-0001",
      fields: { nickname: "Three" },
    });
    expect(r.text).toMatch(
      /Refused: the write limit is reached: 2 write\(s\) sent to World Anvil in the last hour, limit 2 \(WA_MAX_WRITES_PER_HOUR\)\. The next write is possible from 2026-08-01T11:00:00Z, in about 58 min\. Nothing was sent\./,
    );
    expect(sent(fake.calls)).toHaveLength(2);
    // Refused before the backup: no copy of an element that is not written.
    expect(readdirSync(config.backupDir, { recursive: true }).length).toBe(backups);
    c.advance(58 * 60_000);
    const later = await call("wa_update_article", {
      id: "article-edit-0001",
      fields: { nickname: "Three" },
    });
    expect(later.isError, later.text).toBe(false);
  });

  it("does not count dry runs or writes refused before sending", async () => {
    const { call, fake, config } = await connect({ config: { maxWritesPerHour: 1 } });
    await call("wa_get", { type: "article", id: "article-edit-0001" });
    const dry = await call("wa_update_article", {
      id: "article-edit-0001",
      fields: { nickname: "Dry" },
      dry_run: true,
    });
    expect(dry.isError, dry.text).toBe(false);
    await call("wa_get", { type: "article", id: "article-open-0001" });
    const ro = await call("wa_update_article", {
      id: "article-open-0001",
      fields: { title: "Read only" },
    });
    expect(ro.text).toMatch(/read_only/);
    const real = await call("wa_update_article", {
      id: "article-edit-0001",
      fields: { nickname: "Real" },
    });
    expect(real.isError, real.text).toBe(false);
    expect(sent(fake.calls)).toHaveLength(1);
    expect(journal(config.logDir)).toHaveLength(1);
  });

  it("counts restores and deletes like any write, shared by every session", async () => {
    const c = clock("2026-08-01T10:00:00Z");
    const first = await connect({
      config: { maxWritesPerHour: 3, enableDelete: true },
      now: c.now,
    });
    const { call, config } = first;
    await call("wa_get", { type: "article", id: "article-full-0001" });
    await call("wa_update_article", {
      id: "article-full-0001",
      replace_fields: ["content"],
      fields: { content: "Changed." },
    });
    const list = await call("wa_restore", { type: "article", id: "article-full-0001" });
    const backupId = /"backup_id": "([^"]+)"/.exec(list.text)![1]!;
    const restored = await call("wa_restore", {
      type: "article",
      id: "article-full-0001",
      backup_id: backupId,
    });
    expect(restored.isError, restored.text).toBe(false);
    const d = await call("wa_delete", { type: "article", id: "article-full-0001" });
    expect(d.isError, d.text).toBe(false);
    expect(journal(config.logDir).map((e) => [e.tool, e.action])).toEqual([
      ["wa_update_article", "update"],
      ["wa_restore", "restore"],
      ["wa_delete", "delete"],
    ]);
    const created = await call("wa_create_article", { world_id: "world-full-0004", title: "Four" });
    expect(created.text).toMatch(/write limit is reached: 3 write\(s\)/);
    // A restart (a new server on the same folders) starts from the journal.
    const restarted = await connect({
      config: { ...config, maxWritesPerHour: 3 },
      now: c.now,
    });
    const again = await restarted.call("wa_create_article", {
      world_id: "world-full-0004",
      title: "Four",
    });
    expect(again.text).toMatch(/write limit is reached: 3 write\(s\)/);
  });

  it("is seeded from the journal of the last hour, across midnight, skipping damaged lines", async () => {
    const logDir = tmp("ahm-j-");
    const line = (ts: string) => JSON.stringify({ ts, action: "update", result: "ok" });
    writeFileSync(
      join(logDir, "journal-2026-07-31.jsonl"),
      [line("2026-07-31T23:00:00.000Z"), line("2026-07-31T23:50:00.000Z")].join("\n") + "\n",
    );
    writeFileSync(
      join(logDir, "journal-2026-08-01.jsonl"),
      `${line("2026-08-01T00:10:00.000Z")}\n{damaged\n`,
    );
    const { now } = clock("2026-08-01T00:20:00Z");
    const { call } = await connect({ config: { logDir, maxWritesPerHour: 3 }, now });
    await call("wa_get", { type: "article", id: "article-edit-0001" });
    const ok = await call("wa_update_article", {
      id: "article-edit-0001",
      fields: { nickname: "Third of the hour" },
    });
    expect(ok.isError, ok.text).toBe(false);
    const refused = await call("wa_update_article", {
      id: "article-edit-0001",
      fields: { nickname: "Fourth" },
    });
    expect(refused.text).toMatch(
      /3 write\(s\) sent to World Anvil in the last hour, limit 3 .* possible from 2026-08-01T00:50:00Z, in about 30 min/,
    );
  });

  it("drops writes older than an hour from the count", () => {
    const c = clock("2026-08-01T10:00:00Z");
    const cap = new WriteCap(2, c.now, [Date.parse("2026-08-01T09:00:00Z")]);
    expect(cap.used()).toBe(0);
    cap.take();
    cap.take();
    expect(() => cap.take()).toThrow(/limit 2/);
    c.advance(3_600_001);
    expect(cap.used()).toBe(0);
  });
});

describe("configuration", () => {
  const env = { WA_APP_KEY: "fake-app-key-1234", WA_AUTH_TOKEN: "fake-token-5678" };
  it("defaults to 60 writes per hour, 180 days, and the logs folder in the data folder", () => {
    const c = loadConfig({ ...env, XDG_DATA_HOME: "/invented/data" });
    expect(c.maxWritesPerHour).toBe(60);
    expect(c.journalRetentionDays).toBe(180);
    expect(c.logDir).toBe("/invented/data/anvil-hammer-mcp/logs");
    expect(loadConfig({ ...env, WA_LOG_DIR: "/srv/logs" }).logDir).toBe("/srv/logs");
    expect(loadConfig({ ...env, WA_MAX_WRITES_PER_HOUR: "5" }).maxWritesPerHour).toBe(5);
  });

  it("refuses a cap or a retention out of range", () => {
    for (const v of ["0", "-1", "abc", "1.5", "10001"])
      expect(() => loadConfig({ ...env, WA_MAX_WRITES_PER_HOUR: v }), v).toThrow(
        /WA_MAX_WRITES_PER_HOUR must be an integer between 1 and 10000/,
      );
    expect(() => loadConfig({ ...env, WA_JOURNAL_RETENTION_DAYS: "0" })).toThrow(
      /WA_JOURNAL_RETENTION_DAYS must be an integer between 1 and 3650/,
    );
  });
});
