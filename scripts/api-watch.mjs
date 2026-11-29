#!/usr/bin/env node
// Weekly API watch (stage F). Downloads World Anvil's official OpenAPI spec
// (YAML, split into many files linked by $ref), reduces it to a structural
// summary (routes and their verbs, schema names and their field names, never
// descriptions or examples), and compares it with docs/api-reference.json.
// No dependency: the workflow runs it without installing anything, so it
// carries a small reader for the subset of YAML the spec uses.
//
//   node scripts/api-watch.mjs                    compare; prints a summary
//   node scripts/api-watch.mjs --out report.md    also write the issue text when it differs
//   node scripts/api-watch.mjs --write            replace the reference with today's spec
//   node scripts/api-watch.mjs --parse file.yml   print a YAML file as JSON (tests)
// Options: --spec <url or folder> (default: the official spec), --reference <file>,
// --simulate-change (drop one route from the reference: a test of the issue path).
// In GitHub Actions it writes changed=true|false and marker=<hash> to $GITHUB_OUTPUT.
// Exit 0 when the comparison ran (changed or not), 1 when the spec could not be read.
import { createHash } from "node:crypto";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { posix } from "node:path";
import { pathToFileURL } from "node:url";

export const SPEC_URL =
  "https://wa-cdn.nyc3.cdn.digitaloceanspaces.com/assets/prod/boromir-documentation/swagger/openapi.yml";
const VERBS = ["get", "put", "post", "patch", "delete"];
const MAX_LINES = 200;

// ---------- YAML: the subset the spec uses ----------

class YamlError extends Error {}

const indentOf = (s) => s.length - s.trimStart().length;
const blankOrComment = (s) => /^\s*(#.*)?$/.test(s);
const isSeqItem = (b) => b === "-" || b.startsWith("- ");

/** Remove a trailing comment: "#" after a blank, outside quotes. */
function stripComment(s) {
  let q = "";
  for (let k = 0; k < s.length; k++) {
    const c = s[k];
    if (q) {
      if (q === "'" && c === "'" && s[k + 1] === "'") k++;
      else if (q === '"' && c === "\\") k++;
      else if (c === q) q = "";
    } else if (c === '"' || c === "'") {
      if (k === 0 || /[\s[{,:-]/.test(s[k - 1])) q = c;
    } else if (c === "#" && (k === 0 || /\s/.test(s[k - 1]))) return s.slice(0, k).trimEnd();
  }
  return s.trimEnd();
}

/** Core-schema resolution of a plain scalar. */
function plainValue(s) {
  if (s === "" || s === "~" || /^(null|Null|NULL)$/.test(s)) return null;
  if (/^(true|True|TRUE)$/.test(s)) return true;
  if (/^(false|False|FALSE)$/.test(s)) return false;
  if (/^[-+]?\d+$/.test(s)) return Number(s);
  if (/^[-+]?(\d+\.\d*|\.\d+|\d+)([eE][-+]?\d+)?$/.test(s)) return Number(s);
  return s;
}

function unquote(s) {
  if (s[0] === "'") return s.slice(1, -1).replace(/''/g, "'");
  const esc = { n: "\n", t: "\t", r: "\r", '"': '"', "\\": "\\", "/": "/", 0: "\0", " ": " " };
  return s
    .slice(1, -1)
    .replace(/\\(u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|.)/g, (_m, e) =>
      e.length > 1 ? String.fromCharCode(parseInt(e.slice(1), 16)) : (esc[e] ?? e),
    );
}

/** End index (exclusive) of the quoted string starting at s[0], or -1. */
function quoteEnd(s) {
  const q = s[0];
  for (let k = 1; k < s.length; k++) {
    if (q === "'" && s[k] === "'") {
      if (s[k + 1] === "'") k++;
      else return k + 1;
    } else if (q === '"' && s[k] === "\\") k++;
    else if (q === '"' && s[k] === '"') return k + 1;
  }
  return -1;
}

/** "key: rest" → {key, rest}; undefined if the line is not a mapping entry. */
function splitKey(body) {
  if (body[0] === '"' || body[0] === "'") {
    const end = quoteEnd(body);
    if (end < 0) return undefined;
    const after = body.slice(end).trimStart();
    if (after !== ":" && !after.startsWith(": ")) return undefined;
    return { key: unquote(body.slice(0, end)), rest: after.slice(1).trim() };
  }
  if (/^[[{]/.test(body)) return undefined;
  const m = /^(.*?):(?: (.*)|$)/.exec(body);
  if (!m || m[1].trim() === "") return undefined;
  return { key: m[1].trim(), rest: (m[2] ?? "").trim() };
}

function parseFlow(s, where) {
  let pos = 0;
  const fail = (what) => {
    throw new YamlError(`${where}: ${what} in flow value ${JSON.stringify(s)}`);
  };
  const ws = () => {
    while (pos < s.length && /\s/.test(s[pos])) pos++;
  };
  const value = (inMap) => {
    ws();
    const c = s[pos];
    if (c === "[") return seq();
    if (c === "{") return map();
    if (c === '"' || c === "'") {
      const end = quoteEnd(s.slice(pos));
      if (end < 0) fail("unclosed quote");
      const v = unquote(s.slice(pos, pos + end));
      pos += end;
      return v;
    }
    const start = pos;
    while (pos < s.length && !/[,\]}]/.test(s[pos])) {
      if (inMap && s[pos] === ":" && /[\s,\]}]|$/.test(s[pos + 1] ?? "")) break;
      pos++;
    }
    return plainValue(s.slice(start, pos).trim());
  };
  const seq = () => {
    pos++;
    const out = [];
    for (;;) {
      ws();
      if (s[pos] === "]") return (pos++, out);
      out.push(value(false));
      ws();
      if (s[pos] === ",") pos++;
      else if (s[pos] !== "]") fail("expected , or ]");
    }
  };
  const map = () => {
    pos++;
    const out = {};
    for (;;) {
      ws();
      if (s[pos] === "}") return (pos++, out);
      const k = value(true);
      ws();
      let v = null;
      if (s[pos] === ":") {
        pos++;
        ws();
        if (s[pos] !== "," && s[pos] !== "}") v = value(true);
      }
      out[String(k)] = v;
      ws();
      if (s[pos] === ",") pos++;
      else if (s[pos] !== "}") fail("expected , or }");
    }
  };
  const v = value(false);
  ws();
  if (pos < s.length) fail("unexpected text after the value");
  return v;
}

/** Parse the YAML subset of the spec: block mappings and sequences, scalars, block scalars, flow values. */
export function parseYaml(text, where = "yaml") {
  const raw = text
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .split("\n");
  const lines = raw.map((s) => ({ indent: indentOf(s), body: s.trimStart() }));
  let i = 0;
  const fail = (what) => {
    throw new YamlError(`${where}:${i + 1}: ${what}`);
  };
  const peek = () => {
    while (i < raw.length && blankOrComment(lines[i].body)) i++;
    return i < raw.length ? lines[i] : undefined;
  };

  /** A node made of the lines indented at least `min`. */
  const block = (min) => {
    const p = peek();
    if (!p || p.indent < min) return null;
    if (isSeqItem(p.body)) return seq(p.indent);
    if (splitKey(stripComment(p.body))) return map(p.indent);
    i++;
    return inline(stripComment(p.body), p.indent - 1, false);
  };

  const map = (ind) => {
    const out = {};
    for (;;) {
      const p = peek();
      if (!p || p.indent < ind || (p.indent === ind && isSeqItem(p.body))) return out;
      if (p.indent > ind) fail("unexpected indentation");
      const kv = splitKey(stripComment(p.body));
      if (!kv) fail("expected a key");
      i++;
      out[kv.key] = inline(kv.rest, ind, true);
    }
  };

  const seq = (ind) => {
    const out = [];
    for (;;) {
      const p = peek();
      if (!p || p.indent !== ind || !isSeqItem(p.body)) {
        if (p && p.indent > ind) fail("unexpected indentation");
        return out;
      }
      const rest = p.body === "-" ? "" : p.body.slice(2);
      const lead = p.body.length - p.body.slice(1).trimStart().length; // "-" and the blanks after it
      const item = rest.trimStart();
      if (isSeqItem(item)) {
        // "- - value": a sequence starting on this line.
        lines[i] = { indent: ind + lead, body: item };
        out.push(seq(ind + lead));
      } else if (item && !/^[|>[{]/.test(item) && splitKey(stripComment(item))) {
        // "- key: value": a mapping starting on this line, at the column of its key.
        lines[i] = { indent: ind + lead, body: item };
        out.push(map(ind + lead));
      } else {
        i++;
        out.push(inline(stripComment(rest.trimStart()), ind, false));
      }
    }
  };

  /** The value written after "key:" or "- ", for a node whose parent is at `ind`. */
  const inline = (rest, ind, sameIndentSeq) => {
    if (rest === "") {
      const p = peek();
      if (sameIndentSeq && p && p.indent === ind && isSeqItem(p.body)) return seq(ind);
      return block(ind + 1);
    }
    if (/^[&*!]/.test(rest)) fail("anchors, aliases and tags are not supported");
    if (/^[|>]/.test(rest)) return blockScalar(rest, ind);
    if (rest[0] === "[" || rest[0] === "{") {
      let s = rest;
      while (!balanced(s) && i < raw.length) s += " " + stripComment(raw[i++].trim());
      return parseFlow(s, `${where}:${i}`);
    }
    if (rest[0] === '"' || rest[0] === "'") {
      let s = rest;
      while (quoteEnd(s) < 0 && i < raw.length) {
        const next = raw[i++].trim();
        s += next === "" ? "\n" : (s.endsWith("\n") ? "" : " ") + next;
      }
      const end = quoteEnd(s);
      if (end < 0) fail("unclosed quote");
      if (s.slice(end).trim()) fail("text after a quoted value");
      return unquote(s.slice(0, end));
    }
    // A plain scalar, maybe folded over more-indented lines.
    let s = rest;
    let breaks = 0;
    while (i < raw.length) {
      const line = raw[i];
      if (line.trim() === "") {
        breaks++;
        i++;
        continue;
      }
      if (indentOf(line) <= ind || /^\s*#/.test(line)) break;
      const t = stripComment(line.trim());
      // A key or an item there is misplaced, not part of the text.
      if (splitKey(t) || isSeqItem(t)) fail("unexpected indentation");
      s += breaks ? "\n".repeat(breaks) + t : " " + t;
      breaks = 0;
      i++;
    }
    // Blank lines after the scalar belong to no one.
    return plainValue(s);
  };

  const balanced = (s) => {
    let depth = 0;
    let q = "";
    for (let k = 0; k < s.length; k++) {
      const c = s[k];
      if (q) {
        if (q === "'" && c === "'" && s[k + 1] === "'") k++;
        else if (q === '"' && c === "\\") k++;
        else if (c === q) q = "";
      } else if (c === '"' || c === "'") q = c;
      else if (c === "[" || c === "{") depth++;
      else if (c === "]" || c === "}") depth--;
    }
    return depth <= 0 && !q;
  };

  const blockScalar = (header, ind) => {
    const m = /^([|>])([-+]?)(\d?)([-+]?)$/.exec(header);
    if (!m) fail(`unsupported block scalar header ${header}`);
    const literal = m[1] === "|";
    const chomp = m[2] || m[4];
    const explicit = m[3] ? ind + Number(m[3]) : 0;
    const body = [];
    let contentIndent = explicit;
    while (i < raw.length) {
      const line = raw[i];
      if (line.trim() === "") {
        body.push("");
        i++;
        continue;
      }
      const n = indentOf(line);
      if (!contentIndent) {
        if (n <= ind) break;
        contentIndent = n;
      }
      if (n < contentIndent) break;
      body.push(line.slice(contentIndent));
      i++;
    }
    let trailing = 0;
    while (body.length && body[body.length - 1] === "") {
      body.pop();
      trailing++;
    }
    let text;
    if (literal) text = body.join("\n");
    else {
      text = "";
      let breaks = 0;
      let first = true;
      let prevMore = false;
      for (const line of body) {
        if (line === "") {
          breaks++;
          continue;
        }
        const more = /^[ \t]/.test(line);
        if (first) text += "\n".repeat(breaks) + line;
        else if (breaks === 0) text += (more || prevMore ? "\n" : " ") + line;
        else text += (more || prevMore ? "\n" : "") + "\n".repeat(breaks) + line;
        first = false;
        breaks = 0;
        prevMore = more;
      }
    }
    if (!body.length) return "";
    if (chomp === "-") return text;
    if (chomp === "+") return text + "\n" + "\n".repeat(trailing);
    return text + "\n";
  };

  const doc = block(0);
  if (peek()) fail("unexpected content after the document");
  return doc;
}

// ---------- Summary ----------

const isSchemaFile = (rel) => rel.split("/").includes("schemas");
const sortObject = (o) =>
  Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));

/**
 * Structural summary of the spec: every route with its verbs (operationId),
 * every schema reached from a route with its field names. `loadText(rel)`
 * returns a file of the spec by its path relative to the spec's folder.
 */
export async function summarize(loadText, root = "openapi.yml") {
  const docs = new Map();
  const load = async (rel) => {
    if (!docs.has(rel)) docs.set(rel, parseYaml(await loadText(rel), rel));
    return docs.get(rel);
  };
  const target = (from, ref) => {
    const [file, frag = ""] = ref.split("#");
    const rel = file ? posix.normalize(posix.join(posix.dirname(from), file)) : from;
    return { rel, frag };
  };
  const at = (doc, frag) =>
    frag
      .split("/")
      .filter(Boolean)
      .map((k) => k.replace(/~1/g, "/").replace(/~0/g, "~"))
      .reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), doc);

  const schemaFiles = new Set();
  const walked = new Set();
  const walk = async (node, from) => {
    if (Array.isArray(node)) {
      for (const v of node) await walk(v, from);
      return;
    }
    if (!node || typeof node !== "object") return;
    for (const [k, v] of Object.entries(node)) {
      if (k === "$ref" && typeof v === "string") {
        const t = target(from, v);
        if (isSchemaFile(t.rel)) schemaFiles.add(t.rel);
        const key = isSchemaFile(t.rel) ? t.rel : `${t.rel}#${t.frag}`;
        if (walked.has(key)) continue;
        walked.add(key);
        const doc = await load(t.rel);
        // A schema file is walked whole: its schemas link to one another.
        await walk(isSchemaFile(t.rel) ? doc : at(doc, t.frag), t.rel);
      } else await walk(v, from);
    }
  };

  const spec = await load(root);
  const routes = {};
  for (const [path, item] of Object.entries(spec?.paths ?? {})) {
    let node = item;
    let from = root;
    if (item && typeof item.$ref === "string") {
      const t = target(root, item.$ref);
      node = at(await load(t.rel), t.frag);
      from = t.rel;
    }
    const verbs = {};
    for (const v of VERBS) if (node && node[v]) verbs[v] = String(node[v].operationId ?? "");
    routes[path] = verbs;
    await walk(node, from);
  }

  const fieldsOf = async (schema, from, seen) => {
    const out = new Set();
    if (!schema || typeof schema !== "object") return out;
    if (typeof schema.$ref === "string") {
      const t = target(from, schema.$ref);
      const key = `${t.rel}#${t.frag}`;
      if (!seen.has(key)) {
        seen.add(key);
        for (const f of await fieldsOf(at(await load(t.rel), t.frag), t.rel, seen)) out.add(f);
      }
    }
    for (const f of Object.keys(schema.properties ?? {})) out.add(f);
    for (const k of ["allOf", "oneOf", "anyOf"])
      for (const part of Array.isArray(schema[k]) ? schema[k] : [])
        for (const f of await fieldsOf(part, from, seen)) out.add(f);
    return out;
  };
  const looksLikeSchema = (o) =>
    o &&
    typeof o === "object" &&
    ["type", "properties", "allOf", "oneOf", "anyOf", "$ref"].some((k) => k in o);

  const schemas = {};
  for (const rel of schemaFiles) {
    const doc = await load(rel);
    const name = rel.replace(/\.ya?ml$/, "");
    const entries = looksLikeSchema(doc) ? [["", doc]] : Object.entries(doc ?? {});
    for (const [k, s] of entries) {
      const fields = [...(await fieldsOf(s, rel, new Set()))].sort();
      schemas[k ? `${name}#${k}` : name] = fields;
    }
  }
  return {
    source: SPEC_URL,
    version: String(spec?.info?.version ?? ""),
    routes: sortObject(routes),
    schemas: sortObject(schemas),
  };
}

/** The reference file: one line per route and per schema, so that a change reads as a small diff. */
export function formatSummary(s) {
  const block = (o) =>
    "{\n" +
    Object.entries(o)
      .map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`)
      .join(",\n") +
    "\n  }";
  return (
    "{\n" +
    `  "source": ${JSON.stringify(s.source)},\n` +
    `  "version": ${JSON.stringify(s.version)},\n` +
    `  "routes": ${block(s.routes)},\n` +
    `  "schemas": ${block(s.schemas)}\n` +
    "}\n"
  );
}

// ---------- Comparison and report ----------

const minus = (a, b) => a.filter((x) => !b.includes(x));

export function compare(ref, now) {
  const d = {
    version: ref.version !== now.version ? { from: ref.version, to: now.version } : undefined,
    routesAdded: minus(Object.keys(now.routes), Object.keys(ref.routes)).map((r) => ({
      route: r,
      verbs: Object.keys(now.routes[r]),
    })),
    routesRemoved: minus(Object.keys(ref.routes), Object.keys(now.routes)),
    verbs: [],
    schemasAdded: minus(Object.keys(now.schemas), Object.keys(ref.schemas)).map((s) => ({
      schema: s,
      fields: now.schemas[s].length,
    })),
    schemasRemoved: minus(Object.keys(ref.schemas), Object.keys(now.schemas)),
    fields: [],
  };
  for (const r of Object.keys(now.routes)) {
    if (!ref.routes[r]) continue;
    const a = Object.keys(now.routes[r]);
    const b = Object.keys(ref.routes[r]);
    if (minus(a, b).length || minus(b, a).length)
      d.verbs.push({ route: r, added: minus(a, b), removed: minus(b, a) });
  }
  for (const s of Object.keys(now.schemas)) {
    if (!ref.schemas[s]) continue;
    const added = minus(now.schemas[s], ref.schemas[s]);
    const removed = minus(ref.schemas[s], now.schemas[s]);
    if (added.length || removed.length) d.fields.push({ schema: s, added, removed });
  }
  const changed =
    !!d.version ||
    [d.routesAdded, d.routesRemoved, d.verbs, d.schemasAdded, d.schemasRemoved, d.fields].some(
      (l) => l.length,
    );
  return { changed, diff: d };
}

const code = (s) => "`" + String(s).replace(/`/g, "'") + "`";
const codes = (l) => l.map(code).join(", ");

function capped(lines) {
  if (lines.length <= MAX_LINES) return lines;
  return [...lines.slice(0, MAX_LINES), `- … and ${lines.length - MAX_LINES} more.`];
}

/** The issue text. Names only: routes, verbs, schemas, fields. */
export function report(diff, { date, marker, test = false }) {
  const out = [];
  if (test)
    out.push(
      "**Test run** of the issue path (`test_issue` on a manual run): one route was removed from the reference on purpose, so it shows as added. Close this issue.",
      "",
    );
  out.push(
    `The official World Anvil API spec (${SPEC_URL}) differs from \`docs/api-reference.json\`, the summary this server was last checked against. Found by the weekly API watch on ${date}. Only names are compared: routes, verbs, schemas and their fields.`,
    "",
  );
  if (diff.version)
    out.push(`**Spec version:** ${code(diff.version.from)} → ${code(diff.version.to)}`, "");
  const routes = [
    ...diff.routesAdded.map(
      (r) => `- Added: ${code(r.route)} (${r.verbs.join(", ") || "no verb"})`,
    ),
    ...diff.routesRemoved.map((r) => `- Removed: ${code(r)}`),
    ...diff.verbs.map(
      (v) =>
        `- ${code(v.route)}: ${[
          v.added.length && `verbs added ${codes(v.added)}`,
          v.removed.length && `verbs removed ${codes(v.removed)}`,
        ]
          .filter(Boolean)
          .join("; ")}`,
    ),
  ];
  if (routes.length) out.push("### Routes", "", ...capped(routes), "");
  const schemas = [
    ...diff.schemasAdded.map((s) => `- Added: ${code(s.schema)} (${s.fields} field(s))`),
    ...diff.schemasRemoved.map((s) => `- Removed: ${code(s)}`),
    ...diff.fields.map(
      (f) =>
        `- ${code(f.schema)}: ${[
          f.added.length && `fields added ${codes(f.added)}`,
          f.removed.length && `fields removed ${codes(f.removed)}`,
        ]
          .filter(Boolean)
          .join("; ")}`,
    ),
  ];
  if (schemas.length) out.push("### Schemas", "", ...capped(schemas), "");
  out.push(
    "### What to do",
    "",
    "1. Compare with the registry (`src/registry/`): a route or field this server uses may have changed.",
    "2. If it has, fix the registry and run the live tests that cover it.",
    "3. Update the reference with `node scripts/api-watch.mjs --write`, commit `docs/api-reference.json` in a pull request, then close this issue.",
    "",
    `<!-- api-watch:${marker} -->`,
  );
  return out.join("\n") + "\n";
}

export const markerOf = (diff) =>
  createHash("sha256").update(JSON.stringify(diff)).digest("hex").slice(0, 16);

// ---------- Command line ----------

function loader(base) {
  if (/^https?:\/\//.test(base)) {
    const dir = new URL(".", base);
    return async (rel) => {
      const url = new URL(rel, dir);
      const res = await fetch(url, {
        headers: {
          "user-agent": "anvil-hammer-mcp api-watch (https://github.com/barrator/anvil-hammer-mcp)",
        },
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) throw new Error(`${url.pathname}: HTTP ${res.status}`);
      return res.text();
    };
  }
  return async (rel) => readFileSync(posix.join(base, rel), "utf8");
}

async function main(argv) {
  const opt = (name) => {
    const k = argv.indexOf(name);
    return k >= 0 ? argv[k + 1] : undefined;
  };
  const flag = (name) => argv.includes(name);
  if (opt("--parse")) {
    const file = opt("--parse");
    process.stdout.write(JSON.stringify(parseYaml(readFileSync(file, "utf8"), file)) + "\n");
    return 0;
  }
  const spec = opt("--spec") ?? SPEC_URL;
  const refFile = opt("--reference") ?? "docs/api-reference.json";
  const root = /^https?:\/\//.test(spec) ? new URL(spec).pathname.split("/").pop() : "openapi.yml";
  let now;
  try {
    now = await summarize(loader(spec), root);
  } catch (err) {
    console.error(
      `api-watch: could not read the spec: ${err instanceof Error ? err.message : String(err)}`,
    );
    return 1;
  }
  if (flag("--write")) {
    writeFileSync(refFile, formatSummary(now));
    console.log(
      `api-watch: wrote ${refFile} (${Object.keys(now.routes).length} routes, ${Object.keys(now.schemas).length} schemas).`,
    );
    return 0;
  }
  const ref = JSON.parse(readFileSync(refFile, "utf8"));
  const test = flag("--simulate-change");
  if (test) {
    // The first route (by name) is dropped: it shows as added.
    ref.routes = Object.fromEntries(Object.entries(ref.routes).slice(1));
  }
  const { changed, diff } = compare(ref, now);
  const marker = `${test ? "test-" : ""}${markerOf(diff)}`;
  if (process.env.GITHUB_OUTPUT)
    appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\nmarker=${marker}\n`);
  const out = opt("--out");
  if (changed && out)
    writeFileSync(out, report(diff, { date: new Date().toISOString().slice(0, 10), marker, test }));
  console.log(
    changed
      ? `api-watch: the spec differs from the reference (${diff.routesAdded.length} route(s) added, ${diff.routesRemoved.length} removed, ${diff.verbs.length} with other verbs; ${diff.schemasAdded.length} schema(s) added, ${diff.schemasRemoved.length} removed, ${diff.fields.length} with other fields).`
      : "api-watch: no difference from the reference.",
  );
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (err) => {
      console.error(`api-watch: ${err instanceof Error ? err.message : String(err)}`);
      process.exit(1);
    },
  );
}
