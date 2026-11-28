/**
 * Builds a clean release package from modernui: only files declared in manifest.json
 * + assets (logo) + LICENSE/PRIVACY, without backups, tests or tooling.
 * Usage: bun run tools/dist.ts
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, readdirSync } from "node:fs";
import { join, dirname, relative } from "node:path";

const ROOT = join(import.meta.dir, "..");
const EXT = join(ROOT, "modernui");
const manifest = JSON.parse(readFileSync(join(EXT, "manifest.json"), "utf8"));
const script = manifest.content_scripts[0];
const version = manifest.version as string;

const gate = Bun.spawnSync(["bun", "run", join(ROOT, "tools", "check.ts")], { cwd: ROOT });
if (gate.exitCode !== 0) {
  console.log(gate.stdout.toString() || gate.stderr.toString());
  console.error("Aborted: the tools/check.ts quality gate reported failures (FAIL).");
  process.exit(1);
}

const files = [
  "manifest.json",
  ...script.js,
  ...script.css,
  "background.js",
  "logo.svg",
];

const stage = join(ROOT, "dist", `tracker-studio-${version}`);
const zip = join(ROOT, "dist", `tracker-studio-${version}.zip`);
rmSync(stage, { recursive: true, force: true });
rmSync(zip, { force: true });
mkdirSync(stage, { recursive: true });

for (const path of files) {
  const source = join(EXT, path);
  if (!existsSync(source)) {
    console.error(`Missing file declared in the manifest: modernui/${path}`);
    process.exit(1);
  }
  const target = join(stage, path);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(source, target);
}
for (const rootFile of ["LICENSE", "PRIVACY.md"]) {
  if (existsSync(join(ROOT, rootFile))) copyFileSync(join(ROOT, rootFile), join(stage, rootFile));
  else console.warn(`Skipped: ${rootFile} not found in the root directory`);
}

const listed: string[] = [];
const walk = (dir: string) => readdirSync(dir).forEach((name) => {
  const full = join(dir, name);
  if (statSync(full).isDirectory()) walk(full);
  else listed.push(`${relative(stage, full).replaceAll("\\", "/").padEnd(34)} ${String(statSync(full).size).padStart(9)} B`);
});
walk(stage);

const compress = Bun.spawnSync(
  ["powershell", "-NoProfile", "-Command",
    `Compress-Archive -Path '${join(stage, "*")}' -DestinationPath '${zip}' -Force`],
  { cwd: ROOT }
);
if (compress.exitCode !== 0) {
  console.error(compress.stderr.toString());
  process.exit(1);
}

console.log(`Package: dist/tracker-studio-${version}.zip (${(statSync(zip).size / 1024).toFixed(1)} kB)`);
console.log(`Contents (${listed.length} files):\n  ${listed.join("\n  ")}`);
