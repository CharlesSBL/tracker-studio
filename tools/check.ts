/**
 * Quality gate run before every release packaging.
 * Usage: bun run tools/check.ts
 *
 * Goal: catch classes of errors that `node --check` cannot see — a file missing
 * from the manifest, a dead permission, broken module load order, HTML injection.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { parse } from "acorn";

const ROOT = join(import.meta.dir, "..");
const EXT = join(ROOT, "modernui");

const results: Array<{ level: "ok" | "warn" | "fail"; area: string; message: string }> = [];
const add = (level: "ok" | "warn" | "fail", area: string, message: string) =>
  results.push({ level, area, message });

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });

const read = (file: string) => readFileSync(file, "utf8");
const rel = (file: string) => relative(ROOT, file).replaceAll("\\", "/");

// ---------------------------------------------------------------- manifest
const pkg = JSON.parse(read(join(ROOT, "package.json")));
const manifest = JSON.parse(read(join(EXT, "manifest.json")));

if (manifest.name !== "Tracker Studio") add("warn", "manifest", `Unexpected name: ${manifest.name}`);
if (manifest.version !== pkg.version) add("fail", "manifest", `Manifest version (${manifest.version}) != package.json (${pkg.version})`);
if (manifest.manifest_version !== 3) add("fail", "manifest", "manifest_version must be 3");

const script = manifest.content_scripts[0];
const listed = [...script.js, ...script.css, "background.js", ...Object.values(manifest.icons ?? {}), ...(manifest.web_accessible_resources?.flatMap((w: any) => w.resources) ?? [])];

for (const path of listed) {
  if (!existsSync(join(EXT, path))) add("fail", "manifest", `Path listed in manifest does not exist: ${path}`);
}

// ------------------------------------------------------- file tree and orphans
const FORBIDDEN = ["backups", ".map", "content.js", "styles.css"];
// Assets that are not loaded via the manifest but must stay in the repo (AMO listing icon).
const ASSETS = ["logo.svg"];
for (const file of walk(EXT)) {
  const r = rel(file);
  const name = file.split(/[\\/]/).pop() ?? "";
  if (FORBIDDEN.some((bad) => name === bad || r.includes("/backups/"))) {
    add("fail", "tree", `File outside the manifest inside the extension folder: ${r}`);
  } else if (ASSETS.includes(name) || name.endsWith(".json")) {
    continue;
  } else if (!listed.includes(r.replace("modernui/", ""))) {
    add("fail", "tree", `File is not declared in the manifest: ${r}`);
  }
}

// ------------------------------------------------- syntax + IIFE convention
const transpiler = new Bun.Transpiler({ lang: "js" });
for (const path of script.js) {
  const file = join(EXT, path);
  if (!existsSync(file)) continue;
  const source = read(file);
  try {
    transpiler.transformSync(source);
  } catch (error) {
    add("fail", "syntax", `${path}: ${(error as Error).message.split("\n")[0]}`);
    continue;
  }
  if (path.startsWith("src/vendor/")) continue;
  if (!/^\s*\(\(\)\s*=>\s*\{/.test(source)) add("fail", "convention", `${path}: missing IIFE — modules communicate only through window.RT`);
  if (!source.includes('"use strict"')) add("fail", "convention", `${path}: missing "use strict"`);
  const lines = source.split("\n").length;
  if (lines > 300) add("warn", "budget", `${path}: ${lines} lines (spec target: 150–300)`);
}

// ------------------------------------------------- module load order
const definitions = new Map<string, number>();
script.js.forEach((path, index) => {
  if (!existsSync(join(EXT, path))) return;
  const source = read(join(EXT, path));
  for (const match of source.matchAll(/\bRT\.([A-Za-z_$][\w$]*)\s*=/g)) {
    if (!definitions.has(match[1])) definitions.set(match[1], index);
  }
});

// AST analysis: only code executed at module load time (the IIFE body) counts,
// because references inside function bodies are safe — they run after everything is loaded.
const FNS = new Set(["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression"]);
const eagerRefs = (source: string, file: string): string[] => {
  let ast: any;
  try {
    ast = parse(source, { ecmaVersion: "latest", sourceType: "script" });
  } catch (error) {
    add("fail", "load-order", `${file}: parser rejects the file — ${(error as Error).message}`);
    return [];
  }
  const names: string[] = [];
  const walk = (node: any, allowFn: boolean) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) { node.forEach((child) => walk(child, allowFn)); return; }
    if (typeof node.type !== "string") return;
    if (FNS.has(node.type)) {
      if (!allowFn) return;
      walk(node.params, false);
      walk(node.body, false);
      return;
    }
    if (node.type === "MemberExpression" && !node.computed &&
        node.object?.type === "Identifier" && node.object.name === "RT" &&
        node.property?.type === "Identifier") {
      names.push(node.property.name);
    }
    for (const key of Object.keys(node)) {
      if (key === "type" || key === "start" || key === "end" || key === "loc" || key === "range") continue;
      walk(node[key], allowFn);
    }
  };
  walk(ast, true); // allowFn=true only for the outer IIFE
  return names;
};

script.js.forEach((path, index) => {
  if (!existsSync(join(EXT, path)) || path.startsWith("src/vendor/")) return;
  const offenders = new Set<string>();
  for (const name of eagerRefs(read(join(EXT, path)), path)) {
    if (name === "RT") continue;
    const definedAt = definitions.get(name);
    if (definedAt === undefined) offenders.add(`${name} (not defined anywhere)`);
    else if (definedAt > index) offenders.add(`${name} (defined in ${script.js[definedAt]}, i.e. later)`);
  }
  for (const offender of offenders) add("fail", "load-order", `${path}: eagerly executed code references RT.${offender}`);
});

// ------------------------------------------------------ XSS: no HTML injection
for (const path of script.js) {
  if (!existsSync(join(EXT, path)) || path.startsWith("src/vendor/")) continue;
  const source = read(join(EXT, path));
  const hits = [...source.matchAll(/\.(innerHTML|outerHTML|insertAdjacentHTML)\s*=\s*([^;\n]*)/g)]
    .filter((m) => !/^(""|'')\s*$/.test(m[2].trim()));
  for (const hit of hits) add("fail", "XSS", `${path}: ${hit[1]} = ${hit[2].trim().slice(0, 30)} — use RT.el / textContent`);
}
if (!read(join(EXT, "src/core.js")).includes("RT.sanitizeImported")) add("fail", "XSS", "core.js does not export RT.sanitizeImported");
const imported = script.js
  .filter((p) => !p.startsWith("src/vendor/"))
  .filter((p) => /\.cloneNode\(|\.importNode\(/.test(read(join(EXT, p))));
for (const path of imported) {
  const source = read(join(EXT, path));
  if (!source.includes("sanitizeImported")) add("fail", "XSS", `${path}: cloneNode/importNode without RT.sanitizeImported`);
}

// ------------------------------------------------ permissions: zero dead ones
const code = script.js.map((p) => (existsSync(join(EXT, p)) ? read(join(EXT, p)) : "")).join("\n") + read(join(EXT, "background.js"));
for (const permission of manifest.permissions ?? []) {
  if (!code.includes(`chrome.${permission}`)) add("fail", "permissions", `"${permission}" declared but unused in code (AMO reviewers ask about this)`);
}
for (const host of manifest.host_permissions ?? []) {
  const domain = host
    .replace(/^\*:\/\//, "")
    .replace(/^\*\./, "")
    .replace(/\/\*$/, "")
    .replace(/\*$/, "");
  if (domain.includes("rutracker")) continue;
  if (!new RegExp(`https?:\\/\\/(?:[^"'\\s]*\\.)?${domain.replace(/\./g, "\\.")}`, "i").test(code)) {
    add("fail", "permissions", `host_permissions "${host}" — no request to this host anywhere in code`);
  }
}
for (const word of ["bypass", "piracy", "обход ограничени", "omijanie zabezpieczeń"]) {
  if (new RegExp(word, "i").test(code)) add("fail", "wording", `Word "${word}" in extension sources — README/AMO/CV must say "respect rate limits"`);
}

// ------------------------------------------------------------------ report
const counts = { ok: 0, warn: 0, fail: 0 } as Record<string, number>;
for (const r of results) counts[r.level] += 1;
if (counts.fail === 0 && counts.warn === 0) add("ok", "check", "all gates passed");

const width = Math.max(...results.map((r) => r.area.length));
for (const r of results) console.log(`${r.level.toUpperCase().padEnd(4)} ${r.area.padEnd(width)}  ${r.message}`);
console.log(`\ngate: ${counts.fail} FAIL, ${counts.warn} WARN, ${counts.ok} OK`);
process.exit(counts.fail ? 1 : 0);
