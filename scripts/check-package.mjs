#!/usr/bin/env node
// Package check (CI and release): the npm package holds only the built server
// and its documents, and the installed command starts. Run after npm run build.
//
//   npm run check:package
//
// 1. `npm pack --dry-run`: every file must be under dist/, or README.md,
//    LICENSE, package.json; dist/index.js must be there.
// 2. `npm pack` into a temporary folder, install the tarball in an empty
//    project, and run `anvil-hammer-mcp --help` and `--version`.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ALLOWED_FILES = new Set(["README.md", "LICENSE", "package.json"]);
const REQUIRED = ["dist/index.js", "README.md", "LICENSE", "package.json"];

function fail(message) {
  console.error(`check:package: ${message}`);
  process.exit(1);
}

const npm = (args, opts = {}) =>
  execFileSync("npm", args, { encoding: "utf8", maxBuffer: 1 << 26, ...opts });

const [listing] = JSON.parse(npm(["pack", "--dry-run", "--json", "--ignore-scripts"]));
const files = listing.files.map((f) => f.path);
const stray = files.filter((f) => !f.startsWith("dist/") && !ALLOWED_FILES.has(f));
if (stray.length) fail(`unexpected files in the package: ${stray.join(", ")}`);
const missing = REQUIRED.filter((f) => !files.includes(f));
if (missing.length)
  fail(`missing from the package (run npm run build first?): ${missing.join(", ")}`);
console.log(
  `check:package: ${files.length} files, all under dist/ or README, LICENSE, package.json.`,
);

const version = JSON.parse(readFileSync("package.json", "utf8")).version;
const work = mkdtempSync(join(tmpdir(), "ahm-pack-"));
try {
  const [packed] = JSON.parse(
    npm(["pack", "--json", "--ignore-scripts", "--pack-destination", work]),
  );
  const project = join(work, "project");
  mkdirSync(project);
  writeFileSync(
    join(project, "package.json"),
    JSON.stringify({ name: "ahm-pack-check", private: true }),
  );
  npm(["install", "--no-audit", "--no-fund", "--ignore-scripts", join(work, packed.filename)], {
    cwd: project,
  });
  const bin = join(project, "node_modules", ".bin", "anvil-hammer-mcp");
  const help = execFileSync(bin, ["--help"], { encoding: "utf8" });
  if (!/hash-passphrase/.test(help) || !/http/.test(help))
    fail("`--help` does not list the commands.");
  const shown = execFileSync(bin, ["--version"], { encoding: "utf8" }).trim();
  if (shown !== version) fail(`--version prints ${shown}, package.json says ${version}.`);
  console.log(`check:package: the installed command starts (--help, --version ${shown}).`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
