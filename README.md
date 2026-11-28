# Tracker Studio

**RuTracker has one of the best catalogs on the internet. And an interface stuck in 2005.**

Covers instead of rows. Instant previews instead of page reloads. Dark mode instead of a white blindfold. The same tracker you love finally looking like it.

<!-- TODO: Before/After screenshot or a 15s GIF of the Quick Drawer here this is the strongest hook, insert as the first thing under the title -->

Free. Open source. No account, no server, no telemetry. The entire extension runs in your browser, and you can read every line before installing it.

---

## What changes for you

🎬 **Browse it like a storefront.** Posters, grids, infinite scroll. Movies, games and music look like a library, not a spreadsheet from last decade.

⚡ **Click a card, not a page.** A quick-view panel slides in with the cover, a YouTube trailer, screenshots, the file list and comments. Close it, and you are exactly where you were. Nothing reloads. Ever.

🏆 **Find what's actually popular.** RuTracker refuses to sort by downloads when several categories are selected. Studio politely asks each category one at a time, pauses whenever the server says "too fast", and merges the top 500 locally. The most-downloaded releases across up to 40 categories, in one click.

⌨️ **Ctrl+K does everything.** Jump to any category, search the tracker, switch theme or language, open saved filters. Like a native app.

🖼️ **Dead image links, handled.** Old releases are full of dead image hosts that serve ads instead of covers. Studio detects them and finds a real cover through image search.

🎨 **Make it yours.** Dark or light theme, card size, grid width, animations on/off, Russian or English interface. Everything is remembered locally, on your machine.

## Nothing to fear

- **One click back.** The classic RuTracker is always one click away (the ✨ Studio button) and pages like posting and private messages keep the original interface automatically.
- **Nothing leaves your browser.** Settings and the cover cache stay local (localStorage / IndexedDB). No analytics, no tracking, no backend. Full details: [`PRIVACY.md`](PRIVACY.md).
- **The server is respected.** Requests are queued two at a time with pauses, and HTTP 429/503 responses trigger exponential backoff. The extension asks, it never hammers.
- **Permissions you can audit.** google.com / bing.com / youtube.com are requested *solely* to fetch covers and trailers when a release doesn't have its own.

## Install in 30 seconds

**Chrome / Edge** (and any Chromium browser)

1. Download `tracker-studio-<version>-chrome.zip` from [Releases](https://github.com/CharlesSBL/tracker-studio/releases) and unpack it to a permanent place.
2. Open `chrome://extensions` (or `edge://extensions`) and enable **Developer mode**.
3. Click **Load unpacked** and pick the unpacked folder. Reload RuTracker, done.

**Firefox**

1. Download `tracker-studio-<version>-firefox.zip` from Releases and unpack it.
2. Open `about:debugging#/runtime/this-firefox` and click **Load Temporary Add-on…**, then pick `manifest.json` from the folder.
3. Temporary add-ons are removed on restart; a permanent AMO listing is on the way.

**Safari** requires macOS + Xcode, because Apple does not allow building Safari extensions on Windows or Linux. Download `tracker-studio-<version>-safari.zip` and follow the `SAFARI-BUILD.md` inside (one `xcrun safari-web-extension-converter` command on a Mac).

<details>
<summary><b>For the curious: how it works</b> (no API, no bundler, no framework)</summary>

RuTracker has no public API, only server-rendered HTML in `windows-1251`. Studio parses the live DOM with pure functions (`Document → Object`), decodes pages through an explicit `TextDecoder`, encodes search POSTs with its own windows-1251 encoder, and routes with `history.pushState`; the old page is only hidden behind a CSS class, never destroyed.

- **Architecture:** IIFE modules communicating through a single `window.RT` namespace, load order declared in `manifest.json`; styles split into 12 cascade layers. Zero build step: the files in this repo *are* the extension.
- **Covers:** `IntersectionObserver` loads posters only for visible cards; cache lives in `IndexedDB` (with a RAM fallback), not `localStorage`.
- **Security:** imported post HTML passes `RT.sanitizeImported()` before touching the live DOM: `on*` attributes, `<script>`, foreign `<iframe>`s and `javascript:` URLs are stripped (XSS via user-generated content is a real vector here).
- **Quality:** a custom AST-based gate (`tools/check.ts`: manifest vs files, module load order, dead permissions, innerHTML, unsanitized clones, wording) + 32 regression tests on Bun + happy-dom. Run it all: `bun run verify`.
- **Honest limits:** the parser depends on RuTracker's markup (`#tor-tbl`, `tr.hl-tr`, …). If the tracker changes its templates, individual features fall back to the classic view. Tests hold the contract; they can't replace the live site.

</details>

## License

[GPL-3.0-or-later](LICENSE). Unofficial project, not affiliated with RuTracker.org; "RuTracker" is a trademark of its owners. The code processes only publicly available page HTML. It does not contain or distribute any of the service's resources.

*Use in accordance with the service's terms and applicable law.*
