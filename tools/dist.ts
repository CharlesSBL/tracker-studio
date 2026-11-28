/**
 * Builds clean release packages from modernui: only files declared in manifest.json
 * + assets (logo) + LICENSE/PRIVACY, without backups, tests or tooling.
 *
 * Produces one package per browser target:
 *   - chrome  : baseline MV3 manifest (Chrome / Edge / any Chromium browser)
 *   - firefox : background.scripts instead of service_worker + gecko id (AMO-ready)
 *   - safari  : Chromium-style sources + SAFARI-BUILD.md; final packaging requires
 *               macOS + Xcode (xcrun safari-web-extension-converter)
 *
 * Usage: bun run tools/dist.ts
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, readdirSync, writeFileSync } from "node:fs";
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
  ...Object.values(manifest.icons ?? {}),
];

// Firefox MV3 still expects an event page via background.scripts, and AMO
// requires a stable extension id under browser_specific_settings.gecko.
const GECKO_ID = "tracker-studio@charlessbl.github.io";
const GECKO_MIN_VERSION = "115.0";

const SAFARI_BUILD_MD = `# Building the Safari extension

Apple requires macOS + Xcode for the final packaging step, so this archive
contains the ready-to-convert sources instead of a finished extension.

1. Unpack this archive to a folder, e.g. \`tracker-studio-safari/\`.
2. On a Mac with Xcode installed, run:

   \`\`\`sh
   xcrun safari-web-extension-converter ./tracker-studio-safari \\
     --location ./build --bundle-identifier dev.charlessbl.tracker-studio \\
     --app-name "Tracker Studio" --no-open
   \`\`\`

3. Open the generated Xcode project, set your signing team and run the
   "Tracker Studio (Extension)" scheme in Safari
   (Develop menu → Allow Unsigned Extensions for local testing).

4. Distribution goes through App Store Connect and requires an Apple
   Developer Program membership.

Safari 16.4+ supports the MV3 \`background.service_worker\` used here;
on older Safari versions convert the background to \`scripts\` the same
way the Firefox package does.
`;

type Target = {
  name: string;
  patchManifest: ((m: any) => any) | null;
  extraFiles: Array<[string, string]>; // [relativePath, contents]
};

const targets: Target[] = [
  { name: "chrome", patchManifest: null, extraFiles: [] },
  {
    name: "firefox",
    patchManifest: (m) => {
      m.background = { scripts: ["background.js"] };
      m.browser_specific_settings = {
        gecko: { id: GECKO_ID, strict_min_version: GECKO_MIN_VERSION },
      };
      return m;
    },
    extraFiles: [],
  },
  { name: "safari", patchManifest: null, extraFiles: [["SAFARI-BUILD.md", SAFARI_BUILD_MD]] },
];

const summaries: string[] = [];

for (const target of targets) {
  const stage = join(ROOT, "dist", `tracker-studio-${version}-${target.name}`);
  const zip = join(ROOT, "dist", `tracker-studio-${version}-${target.name}.zip`);
  rmSync(stage, { recursive: true, force: true });
  rmSync(zip, { force: true });
  mkdirSync(stage, { recursive: true });

  for (const path of files) {
    const source = join(EXT, path);
    if (!existsSync(source)) {
      console.error(`Missing file declared in the manifest: modernui/${path}`);
      process.exit(1);
    }
    const targetPath = join(stage, path);
    mkdirSync(dirname(targetPath), { recursive: true });
    copyFileSync(source, targetPath);
  }

  if (target.patchManifest) {
    const patched = target.patchManifest(JSON.parse(readFileSync(join(stage, "manifest.json"), "utf8")));
    writeFileSync(join(stage, "manifest.json"), JSON.stringify(patched, null, 2) + "\n");
  }

  for (const rootFile of ["LICENSE", "PRIVACY.md"]) {
    if (existsSync(join(ROOT, rootFile))) copyFileSync(join(ROOT, rootFile), join(stage, rootFile));
    else console.warn(`Skipped: ${rootFile} not found in the root directory`);
  }
  for (const [name, contents] of target.extraFiles) {
    writeFileSync(join(stage, name), contents);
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

  summaries.push(
    `dist/tracker-studio-${version}-${target.name}.zip (${(statSync(zip).size / 1024).toFixed(1)} kB, ${listed.length} files)`
  );
  console.log(`\n[${target.name}] ${listed.length} files:\n  ${listed.join("\n  ")}`);
}

console.log(`\nPackages built:\n  ${summaries.join("\n  ")}`);
