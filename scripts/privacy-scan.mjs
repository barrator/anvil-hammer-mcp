#!/usr/bin/env node
// Privacy scan: looks for the owner's private terms (world names, IDs, people's
// names) everywhere in the git repository, so that none of them is published.
//
//   npm run privacy-scan            # git: tracked files, every blob of the history,
//                                   # file names, commit messages and authors, tags, refs
//   npm run privacy-scan -- --github  # also the titles, bodies, comments and reviews
//                                     # of the repository's issues and pull requests
//
// The history is every ref of this clone. Branches of pull requests that were
// never merged are not in a normal clone; fetch them first to scan them too:
//   git fetch origin '+refs/pull/*/head:refs/remotes/origin/pr/*'
//
// The terms come from privacy-terms.txt (gitignored; PRIVACY_TERMS_FILE overrides),
// one per line, matched case-insensitively; empty lines and lines starting with #
// are ignored. The output names a term only by its line number, never by its text,
// so it can be pasted into a pull request. Exit code: 0 nothing found, 1 found,
// 2 the scan could not run.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const termsFile = resolve(process.env.PRIVACY_TERMS_FILE ?? "privacy-terms.txt");
const withGithub = process.argv.includes("--github");

function fail(message) {
  console.error(`privacy-scan: ${message}`);
  process.exit(2);
}

function git(args, opts = {}) {
  return execFileSync("git", args, { maxBuffer: 1 << 30, ...opts });
}

// ---------- terms ----------

try {
  git(["rev-parse", "--git-dir"], { stdio: "ignore" });
} catch {
  fail("not inside a git repository (or git is missing).");
}
if (git(["rev-parse", "--is-shallow-repository"]).toString("utf8").trim() === "true")
  fail(
    "this clone is shallow: run git fetch --unshallow first, or the history is not all scanned.",
  );
if (!existsSync(termsFile))
  fail(`no terms file at ${termsFile}. Create it (one term per line) or set PRIVACY_TERMS_FILE.`);
let tracked = false;
try {
  git(["ls-files", "--error-unmatch", termsFile], { stdio: "ignore" });
  tracked = true;
} catch {
  // not tracked (or outside the repository): good
}
if (tracked)
  fail(`${termsFile} is tracked by git: remove it from the repository first (git rm --cached).`);
/** [{ n: line number, term: lowercased text }] */
const terms = readFileSync(termsFile, "utf8")
  .split(/\r?\n/)
  .map((line, i) => ({ n: i + 1, term: line.trim().toLowerCase() }))
  .filter((t) => t.term && !t.term.startsWith("#"));
if (!terms.length) fail(`${termsFile} holds no term.`);
const short = terms.filter((t) => t.term.length < 3);
if (short.length)
  fail(`terms on lines ${short.map((t) => t.n).join(", ")} are shorter than 3 characters.`);

/** term line → place → set of locations (paths, short commit ids…) */
const hits = new Map();
function scan(text, place, where) {
  const lower = text.toLowerCase();
  for (const t of terms) {
    if (!lower.includes(t.term)) continue;
    if (!hits.has(t.n)) hits.set(t.n, new Map());
    const byPlace = hits.get(t.n);
    if (!byPlace.has(place)) byPlace.set(place, new Set());
    byPlace.get(place).add(where);
  }
}
const counts = {};
const count = (place) => (counts[place] = (counts[place] ?? 0) + 1);

// ---------- git ----------

// Tracked files as they are now (staged content).
for (const path of git(["ls-files", "-z"]).toString("utf8").split("\0").filter(Boolean)) {
  count("tracked files");
  scan(path, "file names", path);
  const blob = git(["show", `:${path}`]);
  scan(blob.toString("utf8"), "tracked files", path);
}

// Every blob of the history, each read once, with one of its paths.
const objects = git(["rev-list", "--objects", "--all"]).toString("utf8").split("\n");
const pathOf = new Map();
for (const line of objects) {
  const sp = line.indexOf(" ");
  if (sp > 0) pathOf.set(line.slice(0, sp), line.slice(sp + 1));
  else if (line) pathOf.set(line, "");
}
const types = git(["cat-file", "--batch-check=%(objectname) %(objecttype)"], {
  input: [...pathOf.keys()].join("\n") + "\n",
})
  .toString("utf8")
  .split("\n");
const blobs = types
  .map((l) => l.split(" "))
  .filter(([, type]) => type === "blob")
  .map(([id]) => id);
for (const path of new Set(pathOf.values())) if (path) scan(path, "file names in history", path);
if (blobs.length) {
  const out = git(["cat-file", "--batch"], { input: blobs.join("\n") + "\n" });
  let at = 0;
  while (at < out.length) {
    const nl = out.indexOf(0x0a, at);
    const [id, , size] = out.subarray(at, nl).toString("utf8").split(" ");
    const start = nl + 1;
    const end = start + Number(size);
    count("history blobs");
    scan(
      out.subarray(start, end).toString("utf8"),
      "history blobs",
      pathOf.get(id) || id.slice(0, 12),
    );
    at = end + 1; // content is followed by a newline
  }
}

// Commit messages, authors and committers.
const commits = git(["log", "--all", "--format=%H%x00%an <%ae>%x00%cn <%ce>%x00%B%x1e"])
  .toString("utf8")
  .split("\x1e")
  .map((c) => c.replace(/^\n/, ""))
  .filter(Boolean);
for (const c of commits) {
  const [id, author, committer, message] = c.split("\0");
  count("commits");
  scan(message ?? "", "commit messages", id.slice(0, 12));
  scan(`${author}\n${committer}`, "commit authors", id.slice(0, 12));
}

// Tags (names and messages) and every ref name.
for (const line of git(["for-each-ref", "--format=%(refname)%00%(contents)%1e"])
  .toString("utf8")
  .split("\x1e")
  .map((l) => l.replace(/^\n/, ""))
  .filter(Boolean)) {
  const [ref, contents] = line.split("\0");
  count("refs");
  scan(ref, "ref names", ref);
  if (contents) scan(contents, "tag messages", ref);
}

// ---------- GitHub issues and pull requests (public API, no token) ----------

async function githubTexts() {
  const url = JSON.parse(readFileSync("package.json", "utf8")).repository?.url ?? "";
  const m = /github\.com\/([^/]+)\/([^/.]+)/.exec(url);
  if (!m) fail("package.json repository.url does not name a GitHub repository.");
  // PRIVACY_SCAN_GITHUB_API exists for the offline test only.
  const api = process.env.PRIVACY_SCAN_GITHUB_API ?? "https://api.github.com";
  const base = `${api}/repos/${m[1]}/${m[2]}`;
  const headers = {
    accept: "application/vnd.github+json",
    "user-agent": "anvil-hammer-mcp-privacy-scan",
    ...(process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
  };
  const get = async (path) => {
    const items = [];
    for (let page = 1; page < 100; page++) {
      const sep = path.includes("?") ? "&" : "?";
      const res = await fetch(`${base}${path}${sep}per_page=100&page=${page}`, { headers });
      if (!res.ok)
        fail(
          `GitHub answered ${res.status} for ${path}. Without GITHUB_TOKEN the limit is 60 calls per hour; a network that blocks api.github.com also ends here.`,
        );
      const batch = await res.json();
      items.push(...batch);
      if (batch.length < 100) break;
    }
    return items;
  };
  // Issues include pull requests (title and body).
  for (const i of await get("/issues?state=all")) {
    const where = `#${i.number}`;
    count("issues and pull requests");
    scan(`${i.title}\n${i.body ?? ""}`, "issue and PR texts", where);
    if (i.pull_request)
      for (const r of await get(`/pulls/${i.number}/reviews`)) {
        count("reviews");
        scan(r.body ?? "", "PR reviews", where);
      }
  }
  for (const c of await get("/issues/comments")) {
    count("comments");
    scan(c.body ?? "", "issue and PR comments", `#${c.issue_url.split("/").pop()}`);
  }
  for (const c of await get("/pulls/comments")) {
    count("review comments");
    scan(c.body ?? "", "PR review comments", `#${c.pull_request_url.split("/").pop()}`);
  }
}
if (withGithub) await githubTexts();

// ---------- report (term line numbers only) ----------

const scanned = Object.entries(counts)
  .map(([k, v]) => `${v} ${k}`)
  .join(", ");
console.log(`privacy-scan: ${terms.length} term(s); scanned ${scanned}.`);
if (!hits.size) {
  console.log("privacy-scan: no term found.");
  process.exit(0);
}
for (const [n, byPlace] of [...hits].sort((a, b) => a[0] - b[0])) {
  console.log(`Term on line ${n}:`);
  for (const [place, where] of byPlace) {
    const list = [...where];
    console.log(
      `  ${place}: ${list.length} (${list.slice(0, 10).join(", ")}${list.length > 10 ? ", …" : ""})`,
    );
  }
}
console.log(`privacy-scan: ${hits.size} term(s) found. Nothing was changed.`);
process.exit(1);
