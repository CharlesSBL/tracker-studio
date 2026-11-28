# Tracker Studio

An open-source UI redesign of RuTracker: a media-grid catalog with covers, a quick-view drawer, multi-category download sorting, and a Ctrl+K command palette. 
- **No backend, no telemetry** — read the code before you install it.

---

## Table of contents

- [Tracker Studio](#tracker-studio)
  - [Table of contents](#table-of-contents)
  - [Project layout](#project-layout)
  - [Features](#features)
  - [Installation](#installation)
  - [Permissions \& privacy](#permissions--privacy)
  - [Development: Bun](#development-bun)
  - [Known limitations](#known-limitations)
  - [License](#license)

---

## Project layout

```text
.
├── modernui/         # the extension (App Shell + SPA + Quick Drawer)
│   ├── manifest.json    # MV3: module and CSS cascade load order
│   ├── background.js    # service worker: covers and trailers (Bing → Google, YouTube)
│   ├── src/             # IIFE modules communicating through window.RT
│   │   └── views/       # Home / Catalog / Topic + shared card constructors
│   └── styles/          # 12 CSS layers in cascade order
├── tests/               # 30 regression tests (bun test + happy-dom)
├── tools/               # check.ts (quality gate) and dist.ts (release packaging)
├── PRIVACY.md           # what stays local, what goes out
└── LICENSE              # GPL-3.0-or-later
```

Zero `node_modules` in the package, zero bundler, zero `import/export` in the extension code — the files in this repo are the final files. `package.json` describes **dev tooling only** (Bun).

The app is a full SPA rendered on top of RuTracker's server-rendered HTML without any API: a parser reads the existing DOM, the router uses `history.pushState`, and the old page is only hidden with the `rt-active` class. A **Classic view** toggle and an automatic fallback for `posting.php`, `privmsg.php` and `profile.php` always keep the original site one click away.

## Features

- **Storefront-style catalog** — a grid of cards with covers or a table, column switch (2–8 or auto), 75–125% card scale, "Load more" infinite scroll.
- **Download sorting across multiple categories at once** — RuTracker only sorts within a single subforum; Studio queries up to 40 forums in batches of 2 (a queue with a 180 ms gap), merges by topic ID, deduplicates and sorts locally up to 500 results. Server limits are respected: on HTTP 429/503 the queue pauses and retries with exponential backoff.
- **Quick View drawer** — clicking a card opens a panel with the cover, a YouTube trailer, screenshots, parameters, the file list and comments (author and staff posts expanded, the rest collapsed) without losing your place in the list.
- **Ctrl+K command palette** — jump to a forum by name, search the tracker, toggle theme/language/classic mode, open saved filters and recently viewed topics.
- **Best-effort covers** — first the image from the first post; when missing or served by a dead image host (radikal and friends return HTTP 200 with an ad), the service worker is asked for Bing → Google results.
- **Themes and accessibility** — dark/light, high contrast, `prefers-reduced-motion` plus a separate animation toggle (aurora, card entrances) with the decision persisted.

## Installation

1. Download `tracker-studio-<version>.zip` from [Releases](../../releases) and unpack it to a permanent location.
2. Open `chrome://extensions` (or `edge://extensions`) and enable **Developer mode**.
3. Click **Load unpacked** and point at the `modernui` folder.

**Firefox (AMO):** the package requires a manifest variant with `background.scripts` instead of `background.service_worker`; the port has not been verified live yet.

## Permissions & privacy

| Permission / host | Why |
|---|---|
| *(no `permissions`)* | State lives in the RuTracker domain's `localStorage`, the cover cache in `IndexedDB` — no privileged extension API is used |
| `*://rutracker.org/*`, `*.net`, `*.nl` (+ subdomains) | Injecting CSS/JS and fetching topic HTML (cover, files, comments) |
| `*://*.google.com/*` | Image search: gallery screenshots, cover fallback |
| `*://*.bing.com/*` | Card-sized covers (16:9 smart-cropped thumbnail) and video fallback |
| `*://*.youtube.com/*` | Trailer / gameplay embedded in the drawer and lightbox |

**Security & permissions.** The extension requests google.com / bing.com / youtube.com **solely** to fetch covers and trailers when RuTracker doesn't provide them. No telemetry, no backend, 100% open source. All data (settings, cover cache) stays local in your browser (localStorage / IndexedDB) and is never sent anywhere.

Cover requests go through a queue with **2 parallel requests** and a 180 ms gap; **HTTP 429 / 503** responses pause the queue for 4 s and are retried with growing delay — exponential backoff *respecting server limits*, never circumventing them.

Details: [`PRIVACY.md`](PRIVACY.md).

## Development: Bun

```powershell
bun install            # dev tools only (happy-dom, acorn); the extension has no dependencies
bun run tools/check.ts # gate: manifest vs files, syntax, load order, XSS, permissions, wording
bun test               # 30 selector-contract, sanitization and render tests
bun run tools/dist.ts  # dist/tracker-studio-<version>.zip from manifest-listed files only
bun run verify         # check + test + dist in one command
```

`tools/check.ts` deliberately catches classes of errors invisible in the editor: a file present but missing from the manifest; a dead permission (`storage`, `duckduckgo`); a reference to a module loaded later; `innerHTML` assigned anything but an empty string; a DOM clone without `RT.sanitizeImported`.

## Known limitations

1. **Dependence on RuTracker's markup.** Everything is built on selectors (`#tor-tbl`, `tr.hl-tr`, `td.poster_info`, `#t-tor-stats`, `.sp-wrap`). A template change on the tracker side disables individual features — `main.js` then stays on the classic view. The tests in `tests/` hold the contract but cannot replace a snapshot of the live site.
2. **Before/after screenshots and GIFs are not in the repo yet.**
3. **No icons in the manifest** — Chrome requires PNG while the repo only has `logo.svg`.
4. **The Firefox port is untested** — the API surface is small (two `chrome.runtime` calls); `background.scripts` and `:has()` need live verification.
5. **Visual QA is done by a human.** No claim about appearance is the result of automatic verification.

## License

[GPL-3.0-or-later](LICENSE). Unofficial project, not affiliated with RuTracker.org; "RuTracker" is a trademark of its owners. The code processes only publicly available page HTML — it does not contain or distribute any of the service's resources.

*Use in accordance with the service's terms and applicable law.*
