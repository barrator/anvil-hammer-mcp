/** The privacy scan, run end to end on a throwaway git repository with invented terms. Offline. */
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const SCRIPT = resolve("scripts/privacy-scan.mjs");
const dirs: string[] = [];

function repo(): string {
  const dir = mkdtempSync(join(tmpdir(), "ahm-privacy-"));
  dirs.push(dir);
  const git = (...args: string[]) => execFileSync("git", args, { cwd: dir, stdio: "ignore" });
  git("init", "-q", "-b", "main");
  git("config", "user.name", "Invented Author");
  git("config", "user.email", "invented@example.invalid");
  git("config", "commit.gpgsign", "false");
  return dir;
}

function commit(dir: string, files: Record<string, string>, message: string) {
  for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, name), content);
  execFileSync("git", ["add", "-A"], { cwd: dir });
  execFileSync("git", ["commit", "-q", "-m", message], { cwd: dir });
}

function run(dir: string, terms: string | undefined, args: string[] = []) {
  const termsFile = join(dir, "..", `${dir.split("/").pop()}-terms.txt`);
  if (terms !== undefined) writeFileSync(termsFile, terms);
  dirs.push(termsFile);
  const r = spawnSync("node", [SCRIPT, ...args], {
    cwd: dir,
    env: { ...process.env, PRIVACY_TERMS_FILE: termsFile },
    encoding: "utf8",
  });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe("privacy-scan", () => {
  it("finds a term only in the history, a commit message or a file name, and never prints it", () => {
    const dir = repo();
    commit(dir, { "notes.md": "A page about Zorblax Keep.\n" }, "Add notes");
    commit(dir, { "notes.md": "Nothing to see.\n" }, "Remove the name");
    commit(dir, { "quillfeather.txt": "x\n" }, "Mention Vantrell Dunmoor in a message");
    const r = run(
      dir,
      "# invented terms\nzorblax keep\n\nVantrell Dunmoor\nquillfeather\nabsent-term\n",
    );
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/Term on line 2:\n {2}history blobs: 1 \(notes\.md\)/);
    expect(r.out).toMatch(/Term on line 4:\n {2}commit messages: 1/);
    expect(r.out).toMatch(/Term on line 5:\n {2}file names: 1 \(quillfeather\.txt\)/);
    expect(r.out).not.toMatch(/Term on line 6/);
    for (const t of ["Zorblax", "zorblax", "Vantrell", "Dunmoor"]) expect(r.out).not.toContain(t);
    expect(r.out).toMatch(/4 term\(s\); scanned/);
  });

  it("passes when no term appears anywhere", () => {
    const dir = repo();
    commit(dir, { "a.md": "Invented content only.\n" }, "First");
    const r = run(dir, "Zorblax Keep\n");
    expect(r.code, r.out).toBe(0);
    expect(r.out).toContain("no term found");
  });

  it("refuses to run without terms, with a tracked terms file, or with too short terms", () => {
    const dir = repo();
    commit(dir, { "a.md": "x\n" }, "First");
    expect(run(dir, undefined).code).toBe(2);
    expect(run(dir, "ab\n").out).toMatch(/shorter than 3 characters/);
    commit(dir, { "privacy-terms.txt": "Zorblax Keep\n" }, "Oops");
    const tracked = spawnSync("node", [SCRIPT], {
      cwd: dir,
      env: { ...process.env, PRIVACY_TERMS_FILE: join(dir, "privacy-terms.txt") },
      encoding: "utf8",
    });
    expect(tracked.status).toBe(2);
    expect(tracked.stderr).toMatch(/is tracked by git/);
  });

  it("with --github, also scans issue and pull request texts, comments and reviews", async () => {
    const dir = repo();
    commit(dir, { "a.md": "x\n" }, "First");
    writeFileSync(
      join(dir, "package.json"),
      JSON.stringify({ repository: { url: "git+https://github.com/invented/repo.git" } }),
    );
    const routes: Record<string, unknown> = {
      "/repos/invented/repo/issues": [
        { number: 1, title: "Add the Zorblax Keep page", body: null, pull_request: {} },
        { number: 2, title: "A clean issue", body: "Nothing here." },
      ],
      "/repos/invented/repo/pulls/1/reviews": [{ body: "Approved." }],
      "/repos/invented/repo/issues/comments": [
        { body: "About Vantrell Dunmoor", issue_url: "https://x.invalid/issues/2" },
      ],
      "/repos/invented/repo/pulls/comments": [],
    };
    const server = createServer((req, res) => {
      const path = new URL(req.url ?? "/", "http://x").pathname;
      res.setHeader("content-type", "application/json");
      if (!(path in routes)) res.statusCode = 404;
      res.end(JSON.stringify(routes[path] ?? { message: "Not Found" }));
    });
    await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
    const port = (server.address() as AddressInfo).port;
    const termsFile = join(dir, "..", `${dir.split("/").pop()}-gh-terms.txt`);
    writeFileSync(termsFile, "Zorblax Keep\nVantrell Dunmoor\n");
    dirs.push(termsFile);
    const r = await new Promise<{ code: number | null; out: string }>((done) => {
      const child = spawn("node", [SCRIPT, "--github"], {
        cwd: dir,
        env: {
          ...process.env,
          PRIVACY_TERMS_FILE: termsFile,
          PRIVACY_SCAN_GITHUB_API: `http://127.0.0.1:${port}`,
          GITHUB_TOKEN: "",
        },
      });
      let out = "";
      child.stdout.on("data", (d: Buffer) => (out += d.toString()));
      child.stderr.on("data", (d: Buffer) => (out += d.toString()));
      child.on("close", (code) => done({ code, out }));
    });
    server.close();
    expect(r.code, r.out).toBe(1);
    expect(r.out).toMatch(/Term on line 1:\n {2}issue and PR texts: 1 \(#1\)/);
    expect(r.out).toMatch(/Term on line 2:\n {2}issue and PR comments: 1 \(#2\)/);
    expect(r.out).toMatch(/2 issues and pull requests, 1 reviews, 1 comments/);
    expect(r.out).not.toContain("Zorblax");
  });
});
