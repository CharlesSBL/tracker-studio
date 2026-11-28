# Tracker Studio

*Русская версия: [README.md](README.md)*

> **Disclaimer:** this plugin promotes nothing and is not affiliated with piracy. The sole purpose of the project is to edit the HTML interface of RuTracker pages, that is, to change only how the site looks and feels. Content, releases and the rules of the service remain untouched.

**RuTracker has one of the best catalogs on the internet. And an interface stuck in 2005.**

Covers instead of rows. Instant preview instead of reloads. A dark theme instead of a white screen. The same tracker you love, finally looking modern.

**Before:** the classic interface

![Classic RuTracker](photos/before.jpg)

**After:** Tracker Studio

![Tracker Studio](photos/after.jpg)

Free. Open source. No account, no server, no telemetry. The whole extension runs in your browser, and every line can be read before installing.

---

## What changes for you

🎬 **Browse it like a store shelf.** Posters, a grid, infinite scroll. Movies, games and music look like a library, not a table from the last decade. Prefer a table? One click and it is back:

![Table mode](photos/table.jpg)

⚡ **Click a card, not a page.** A quick-view panel slides in with the cover, a YouTube trailer, screenshots, the file list and comments. Close it and you are exactly where you were. Nothing reloads. Ever.

![Quick view of a release](photos/item-preview.jpg)

🖼️ Screenshots open in a full-screen viewer with paging:

![Screenshot viewer](photos/item-photo.jpg)

🏆 **Find what is actually popular.** RuTracker forbids sorting by downloads when several sections are selected. Studio politely queries each section in turn, pauses when the server says "too fast", and merges the top 500 locally. The most downloaded releases across 40 sections at once, in one click.

![Multi-section sorting, light theme](photos/light-theme.jpg)

Sections are picked in a convenient category tree with search:

![Category tree](photos/menu.png)

⌨️ **Ctrl+K does everything.** Jump to any section, search the tracker, switch theme or language, open saved filters. Like a native app.

🩹 **Dead image links? Solved.** Old releases are full of dead image hosts that serve ads instead of covers. Studio recognizes them and finds the real cover through image search.

🎨 **Make it yours.** Dark or light theme, card size, grid width, animations on/off, Russian or English interface. Everything is remembered locally, on your machine.

## Why it is safe

- **One click back.** Classic RuTracker is always one click away (the ✨ Studio button), and pages like posting and private messages automatically keep the original interface.
- **Nothing leaves the browser.** Settings and the cover cache stay local (localStorage / IndexedDB). No analytics, no trackers, no backend. Details: [`PRIVACY.md`](PRIVACY.md).
- **The server is respected.** Requests go in a queue of two with pauses, and HTTP 429/503 responses trigger exponential backoff. The extension asks, it does not hammer.
- **Permissions are auditable.** google.com / bing.com / youtube.com are requested *solely* to fetch covers and trailers when a release lacks them.
- **Every mirror works.** .org, .net and .nl are supported equally.
- **No third-party keys or sign-ups.** Covers and trailers are found automatically, no API keys needed.

## Install in 30 seconds

**Chrome / Edge** (and any Chromium browser)

1. Download `tracker-studio-<version>-chrome.zip` from [Releases](https://github.com/CharlesSBL/tracker-studio/releases) and unpack it to a permanent location.
2. Open `chrome://extensions` (or `edge://extensions`) and enable **Developer mode**.
3. Click **Load unpacked** and pick the unpacked folder. Reload RuTracker, done.

**Firefox**

1. Download `tracker-studio-<version>-firefox.zip` from Releases and unpack it.
2. Open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…** and pick `manifest.json` from the folder.
3. Temporary add-ons are removed on restart; permanent publication on AMO is already planned.

**Safari** requires macOS + Xcode: Apple does not allow building Safari extensions on Windows or Linux. Download `tracker-studio-<version>-safari.zip` and follow `SAFARI-BUILD.md` inside (one `xcrun safari-web-extension-converter` command on a Mac).

<details>
<summary><b>For the curious: how it works</b> (no API, no bundler, no framework)</summary>

RuTracker has no public API, only server-side HTML in `windows-1251`. Studio parses the live DOM with pure functions (`Document → Object`), decodes pages with an explicit `TextDecoder`, encodes search POSTs with its own windows-1251 encoder and routes through `history.pushState`; the old page is only hidden by a CSS class, never destroyed.

- **Architecture:** IIFE modules communicating through a single `window.RT` namespace; load order is declared in `manifest.json`; styles are split into 12 cascade layers. Zero build step: the files in this repository are the extension.
- **Covers:** `IntersectionObserver` loads posters only for visible cards; the cache lives in `IndexedDB` (with a RAM fallback), not in `localStorage`.
- **Security:** imported post HTML passes `RT.sanitizeImported()` before reaching the live DOM: `on*` attributes, `<script>`, foreign `<iframe>` and `javascript:` links are stripped (XSS through user content is a real vector here).
- **Quality:** a custom AST check (`tools/check.ts`: manifest against files, module load order, dead permissions, innerHTML, unsanitized clones, wording) + 32 regression tests on Bun + happy-dom. Run everything: `bun run verify`.
- **Honest limits:** the parser depends on RuTracker markup (`#tor-tbl`, `tr.hl-tr`, …). If the tracker changes its templates, individual functions fall back to the classic view. Tests hold the contract but do not replace the live site.

</details>

## License

[GPL-3.0-or-later](LICENSE). An unofficial project, not affiliated with RuTracker.org; "RuTracker" is a trademark of its owners. The code only processes publicly available page HTML. It does not contain or distribute the service's resources.

*Use in accordance with the service rules and applicable law.*

## Project growth

[![Star History Chart](https://api.star-history.com/svg?repos=CharlesSBL/tracker-studio&type=Date)](https://star-history.com/#CharlesSBL/tracker-studio&Date)

| Date | ⭐ Stars | 📥 Release downloads |
|---|---|---|
| 28.11.2026 | 0 | 0 (v1.0.0) |

The chart builds automatically, the table is updated manually as the project grows. If the project is useful, give it a star: it helps others find it.