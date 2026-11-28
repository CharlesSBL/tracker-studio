<div align="center">

<img src="brand/logo.svg" width="96" height="96" alt="Tracker Studio logo">

# Tracker Studio

**A modern interface for RuTracker: covers, dark theme, quick view.**

[![Version](https://img.shields.io/github/v/release/CharlesSBL/tracker-studio?label=version&color=blue)](https://github.com/CharlesSBL/tracker-studio/releases)
[![License](https://img.shields.io/badge/license-GPL--3.0-green)](LICENSE)
![Chrome / Edge](https://img.shields.io/badge/Chrome%20%2F%20Edge-✓-brightgreen)
![Firefox](https://img.shields.io/badge/Firefox-✓-brightgreen)
![Safari](https://img.shields.io/badge/Safari-macOS-lightgrey)

[Русская версия](README.md) · [Install](#install) · [Features](#features) · [Safety](#safety)

</div>

> [!NOTE]
> This plugin changes **only the appearance** of RuTracker HTML pages. It promotes nothing, is not affiliated with piracy, and does not touch content, releases or the rules of the service.

RuTracker has one of the best catalogs on the internet and an interface stuck in 2005. Tracker Studio fixes that: free, open source, no account, no server, no telemetry. Everything runs in your browser.

<table>
  <tr>
    <th align="center">Before</th>
    <th align="center">After</th>
  </tr>
  <tr>
    <td><img src="photos/before.jpg" alt="Classic RuTracker"></td>
    <td><img src="photos/after.jpg" alt="Tracker Studio"></td>
  </tr>
</table>

## Install

<details open>
<summary><b>Chrome / Edge</b> (and any Chromium browser)</summary>

1. Download `tracker-studio-<version>-chrome.zip` from [Releases](https://github.com/CharlesSBL/tracker-studio/releases) and unpack it to a permanent location.
2. Open `chrome://extensions` (or `edge://extensions`) and enable **Developer mode**.
3. Click **Load unpacked** and pick the folder. Reload RuTracker.

</details>

<details>
<summary><b>Firefox</b></summary>

1. Download `tracker-studio-<version>-firefox.zip` from Releases and unpack it.
2. Open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…** and pick `manifest.json`.

> [!WARNING]
> Temporary add-ons are removed when Firefox restarts. Permanent publication on AMO is planned.

</details>

<details>
<summary><b>Safari</b> (macOS + Xcode only)</summary>

Apple does not allow building Safari extensions on Windows or Linux. Download `tracker-studio-<version>-safari.zip` and follow `SAFARI-BUILD.md` inside (one `xcrun safari-web-extension-converter` command).

</details>

## Features

| | |
|---|---|
| 🎬 **A shelf instead of a table** | Posters, grid, infinite scroll. The table stays one click away. |
| ⚡ **Quick view** | A drawer with cover, YouTube trailer, screenshots, files and comments. No page reloads. |
| 🖼️ **Screenshot viewer** | Full-screen mode with paging. |
| 🏆 **Top across several sections** | Polite polling of sections one by one, with pauses and exponential backoff on 429/503; the top 500 is merged locally (up to 40 sections at once). |
| ⌨️ **Ctrl+K** | Jump to a section, search, switch theme and language, saved filters. |
| 🩹 **Dead covers** | Replaces ad placeholders from dead image hosts with the real covers. |
| 🎨 **Settings** | Theme, card size, grid width, animations, Russian or English. Everything is stored locally. |

<details>
<summary><b>More screenshots</b></summary>

**Table mode**

![Table mode](photos/table.jpg)

**Quick view of a release**

![Quick view of a release](photos/item-preview.jpg)

**Screenshot viewer**

![Screenshot viewer](photos/item-photo.jpg)

**Multi-section sorting (light theme)**

![Multi-section sorting](photos/light-theme.jpg)

**Category tree with search**

![Category tree](photos/menu.png)

</details>

## Safety

- **One click back.** Classic RuTracker is always available (the ✨ Studio button). Pages like posting and private messages keep the original interface.
- **Everything stays in the browser.** Settings and the cover cache are stored locally (localStorage / IndexedDB), with no analytics and no backend. Details: [`PRIVACY.md`](PRIVACY.md).
- **Gentle on the server.** Requests go in pairs with pauses; HTTP 429/503 triggers exponential backoff.
- **Minimal permissions.** No service permissions (permissions: []); google.com, bing.com and youtube.com are needed only to fetch covers and trailers that a release lacks.
- **No keys or sign-ups.** The .org, .net and .nl mirrors are supported.

<details>
<summary><b>For the curious: how it works</b></summary>

RuTracker has no public API, only server-side HTML in `windows-1251`. Studio parses the live DOM with pure functions (`Document → Object`), decodes pages via `TextDecoder`, encodes search POSTs with its own windows-1251 encoder and routes through `history.pushState`. The old page is only hidden by a CSS class, never destroyed.

- **Architecture:** IIFE modules in a single `window.RT` namespace, load order declared in `manifest.json`, styles split into 12 cascade layers. No build step: the repository files are the extension.
- **Covers:** `IntersectionObserver` loads posters only for visible cards; the cache lives in `IndexedDB` (with a RAM fallback).
- **Security:** imported HTML passes `RT.sanitizeImported()`: `on*` attributes, `<script>`, foreign `<iframe>` and `javascript:` links are stripped.
- **Quality:** an AST check (`tools/check.ts`) and 32 regression tests on Bun + happy-dom. Run: `bun run verify`.
- **Limits:** the parser depends on RuTracker markup (`#tor-tbl`, `tr.hl-tr`, …). If templates change, some functions fall back to the classic view.

</details>

## License

[GPL-3.0-or-later](LICENSE). An unofficial project, not affiliated with RuTracker.org; "RuTracker" is a trademark of its owners. The code only processes publicly available page HTML and does not distribute the service's resources. Use in accordance with the service rules and applicable law.

---

<div align="center">

If the project is useful, give it a ⭐: it helps others find it.

[![Star History Chart](https://api.star-history.com/svg?repos=CharlesSBL/tracker-studio&type=Date)](https://star-history.com/#CharlesSBL/tracker-studio&Date)

</div>