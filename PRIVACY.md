# Privacy

SHORT VERSION: the extension has no backend, collects no telemetry and sends no data to the author.

---

## 1. What stays in your browser

| Location | Keys | Purpose |
|---|---|---|
| `localStorage` (RuTracker domain) | `rt_state` | theme, language, grid/list mode, saved filters, recently viewed, animations |
| `localStorage` | `rt_visited_topics` | the "✓ viewed" marker (max 3000 entries, oldest are dropped) |
| `sessionStorage` | `rt_last_tracker` | restores the last search for 30 minutes |
| `IndexedDB` → `rt_db` | stores `covers`, `meta` | cover cache (images are too large for `localStorage`) |

Data is not synchronized between devices or mirrors — `.org`, `.net` and `.nl` keep separate state.
Removal: clear site data in the browser, or `localStorage.clear()` plus deleting the `rt_db` database in DevTools.

## 2. What goes out

Only ordinary HTTP requests to services you visit anyway:

| Destination | When | What is sent |
|---|---|---|
| `rutracker.org` / `.net` / `.nl` | SPA navigation, topic preview, covers | the page address or the search query you typed yourself |
| `bing.com`, `google.com` | only when a topic has no own cover or screenshots are missing | the cleaned release title, forum name, year, developer/genre |
| `youtube.com` | looking for a trailer / gameplay video | the same query text |
| image hosts (FastPic, ImageBan, ImgBox, Imgur, FunkyImg, LostPic) | enlarging an image in a post | nothing — direct fetch with `referrerPolicy="no-referrer"`, so the topic address is not disclosed |

**No own server, no analytics, no cross-site identifiers.**
The `host_permissions` are needed **exclusively** to fetch covers and trailers when RuTracker does not provide them.

## 3. How the extension treats the server

- Cover requests go through a queue with **2 parallel requests** and a 180 ms gap (`src/covers.js`).
- **HTTP 429 / 503** responses pause the queue for 4 s and are retried with growing delay — exponential backoff *respecting server limits*, never circumventing them.
- Multi-forum sorting queries at most 40 forums in batches of 2, with pauses between batches, and caps the result at 500 cards locally.
- The code is 100% open: `modernui/src/` — every request can be inspected before installation.

## 4. Page content

Post HTML is imported into the interface only after passing through `RT.sanitizeImported()`
(`src/core.js`): `on*` attributes, `<script>`, `<style>`, `<object>`, `<embed>` are removed, frames
from hosts outside the allow-list (YouTube/Vimeo) are dropped, and `javascript:` addresses in
`href`/`src` are cut out. Images from dead hosts (radikal and friends) are rejected because they
return HTTP 200 with an advertisement.

---

*The extension is unofficial and not affiliated with RuTracker.org. "RuTracker" is a trademark of its owners.*
