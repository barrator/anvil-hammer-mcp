#!/usr/bin/env node
// Prints the CHANGELOG.md section of a version (without its heading), for the
// release notes; exits 1 if the section is missing or empty (release guard).
//
//   node scripts/changelog-section.mjs 1.0.0
import { readFileSync } from "node:fs";

const version = process.argv[2];
if (!version) {
  console.error("Usage: node scripts/changelog-section.mjs <version>");
  process.exit(2);
}
const lines = readFileSync("CHANGELOG.md", "utf8").split("\n");
const start = lines.findIndex((l) => l.startsWith(`## [${version}]`));
if (start === -1) {
  console.error(`CHANGELOG.md has no section "## [${version}]".`);
  process.exit(1);
}
let end = lines.findIndex((l, i) => i > start && /^## \[/.test(l));
if (end === -1) end = lines.length;
// Link references at the end of the file ("[1.0.0]: https://…") are not part of a section.
const body = lines
  .slice(start + 1, end)
  .filter((l) => !/^\[[^\]]+\]: /.test(l))
  .join("\n")
  .trim();
if (!body) {
  console.error(`The CHANGELOG.md section for ${version} is empty.`);
  process.exit(1);
}
console.log(body);
