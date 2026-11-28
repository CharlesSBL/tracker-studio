// RuTracker Modern Redesign - Background Service Worker
// Handles cross-origin image search queries (Google / Bing) and YouTube videos

const cache = new Map();
const MAX_CACHE_SIZE = 200;

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const MAX_RESULTS = 8;
const DEFAULT_THUMB = { width: 480, height: 270 };
const MAX_THUMB_WIDTH = 1280;
const COVER_QUERY_FILTER = "+filterui:imagesize-large+filterui:aspect-wide";

// Search-engine / video hosts are never the image we want to display.
const SEARCH_ENGINE_HOST_RE =
  /(^|\.)(google\.[a-z.]+|gstatic\.com|youtube\.com|ytimg\.com|bing\.com|bing\.net|microsoft\.com|msn\.com|duckduckgo\.com)$/i;
const IMAGE_URL_RE = /\.(?:jpe?g|png|webp|gif|avif|bmp)(?:[?#].*)?$/i;

function getFromCache(key) {
  return cache.get(key) || null;
}

function setInCache(key, value) {
  if (cache.size >= MAX_CACHE_SIZE) {
    const firstKey = cache.keys().next().value;
    cache.delete(firstKey);
  }
  cache.set(key, value);
}

function clampInt(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

// Normalise the pixel size requested by the content script. A card thumb or a
// gallery tile is ~16:9, so we keep that ratio but never request absurd sizes.
function normalizeThumbSize(size = {}) {
  const width = clampInt(size.width, 160, MAX_THUMB_WIDTH, DEFAULT_THUMB.width);
  const height = clampInt(
    size.height,
    90,
    MAX_THUMB_WIDTH,
    Math.round((width * 9) / 16)
  );
  return { width, height };
}

function decodeEntities(value) {
  return String(value)
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#0*39;/g, "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function decodeJsEscapes(value) {
  return decodeEntities(value)
    .replace(/\\u([0-9a-f]{4})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\\//g, "/")
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, "\\");
}

function normalizeImageUrl(raw) {
  if (!raw) return "";
  let value = decodeJsEscapes(String(raw).trim());
  // Escaped JSON often leaves a trailing backslash/quote on regex captures.
  value = value.replace(/[\\"']+$/g, "").trim();
  if (value.startsWith("//")) value = `https:${value}`;
  if (!/^https?:\/\//i.test(value)) return "";
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    return url.href;
  } catch {
    return "";
  }
}

function isSearchEngineHost(url) {
  try {
    return SEARCH_ENGINE_HOST_RE.test(new URL(url).hostname);
  } catch {
    return true;
  }
}

function isGoogleWall(html) {
  return /enablejs|consent\.google\.com|before you continue to google|unusual traffic|update your browser|isn't supported/i.test(
    html
  );
}

// Google only serves fixed-size encrypted-tbn thumbnails. Extract both the
// thumbnail and, when present, the original image URL from the embedded data.
function extractGoogleThumbs(html) {
  const matches =
    html.match(/https:\/\/encrypted-tbn[0-9]\.gstatic\.com\/images\?q=[^"'\s&;,<>]+/g) || [];
  const thumbs = [];
  for (const match of matches) {
    const url = normalizeImageUrl(match);
    if (url && !thumbs.includes(url)) thumbs.push(url);
  }
  return thumbs;
}

function extractGoogleOriginals(html) {
  const found = [];
  const byUrl = new Map();
  let fromOu = false;

  const push = (raw, width, height, index = -1) => {
    const url = normalizeImageUrl(raw);
    if (!url || isSearchEngineHost(url) || !IMAGE_URL_RE.test(url)) return;

    const w = clampInt(width, 0, 20000, 0);
    const h = clampInt(height, 0, 20000, 0);
    const existing = byUrl.get(url);
    if (existing) {
      // "ou" entries have no dimensions; inline data entries do. Keep both.
      if (!existing.width && w) existing.width = w;
      if (!existing.height && h) existing.height = h;
      if (existing.index < 0 && index >= 0) existing.index = index;
      return;
    }

    const entry = { url, width: w, height: h, index };
    byUrl.set(url, entry);
    found.push(entry);
  };

  // 1. Google's "ou" (original URL) field. Its order matches the result order,
  //    so it is safe to pair with thumbnails by index — even if some entries
  //    are filtered out later, because the index is kept on the entry.
  let ouIndex = 0;
  for (const match of html.matchAll(/"ou":"((?:https?|\\\/\\\/)[^"]+)"/g)) {
    fromOu = true;
    push(match[1], undefined, undefined, ouIndex++);
  }

  // 2. Inline data entries carrying the original URL and its pixel dimensions.
  for (const match of html.matchAll(/\["(https?:[^"]+?)",\s*(\d{2,5}),\s*(\d{2,5})\]/g)) {
    push(match[1], match[2], match[3]);
  }

  // 3. Any remaining image URLs in the page (last resort, order not reliable).
  const generic =
    html.match(
      /https?:(?:\\\/\\\/|\/\/)[^\s"'<>]+?\.(?:jpe?g|png|webp|gif|avif|bmp)(?:\?[^\s"'<>]*)?/gi
    ) || [];
  for (const raw of generic) push(raw);

  return { originals: found, fromOu };
}

// 1. Google Images search attempt
async function tryGoogleImages(query, size, { wide = false } = {}) {
  try {
    const params = new URLSearchParams({ q: query, udm: "2", hl: "en", gl: "us" });
    // Only return large, landscape images when they are going to fill a card.
    if (wide) params.set("tbs", "isz:lt,islt:vga,iar:w");

    const res = await fetch(`https://www.google.com/search?${params.toString()}`, {
      headers: {
        "User-Agent": BROWSER_UA,
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });

    if (!res.ok) return null;
    const html = await res.text();
    if (isGoogleWall(html)) return null;

    const thumbs = extractGoogleThumbs(html);
    const { originals, fromOu } = extractGoogleOriginals(html);
    if (thumbs.length === 0 && originals.length === 0) return null;

    // Some Google variants expose only original URLs (no encrypted-tbn
    // thumbnails). Use those directly rather than returning an empty result.
    if (thumbs.length === 0) {
      return originals.slice(0, MAX_RESULTS).map((entry) => ({
        thumb: entry.url,
        full: entry.url,
        title: query,
        source: "Google Images",
        width: entry.width,
        height: entry.height,
      }));
    }

    // Pair originals with thumbs by result index only when the order is
    // trustworthy (Google's "ou" list, or exactly one original per thumb).
    const count = Math.min(MAX_RESULTS, Math.max(thumbs.length, originals.length));
    const images = [];

    for (let i = 0; i < count; i++) {
      const thumb = thumbs[i] || "";
      let originalEntry = null;
      if (fromOu) {
        originalEntry = originals.find((item) => item.index === i) || null;
      } else if (originals.length === thumbs.length) {
        originalEntry = originals[i] || null;
      }

      const original = originalEntry?.url || "";
      const src = thumb || original;
      if (!src) continue;

      images.push({
        thumb: src,
        full: original || src,
        title: query,
        source: "Google Images",
        width: originalEntry?.width || 0,
        height: originalEntry?.height || 0,
      });
    }

    return images.length > 0 ? images : null;
  } catch (err) {
    console.warn("[RuTracker Modern] Google Images fetch error:", err);
    return null;
  }
}

// Bing thumbnails can be resized server-side. Ask for exactly the pixels the
// card/gallery tile needs (smart-cropped to 16:9 by default) instead of
// stretching a fixed 200-300 px thumbnail in CSS.
function sizeBingThumb(url, width, height) {
  try {
    const parsed = new URL(url);
    if (!/(^|\.)bing\.(?:net|com)$/i.test(parsed.hostname)) return url;
    if (!/^\/th(?:\/|$)/i.test(parsed.pathname)) return url;

    const id = parsed.searchParams.get("id");
    const pid = parsed.searchParams.get("pid") || (id ? "Api" : "");
    const params = new URLSearchParams();
    if (id) params.set("id", id);
    if (pid) params.set("pid", pid);
    params.set("w", String(width));
    params.set("h", String(height));
    params.set("c", "7"); // smart crop around the region of interest
    params.set("p", "0"); // never pad/upscale: keep the source when it is smaller

    // Keep path-based ids (th.bing.com/th/id/OIP…) and drop unrelated params.
    return `${parsed.origin}${parsed.pathname}?${params.toString()}`;
  } catch {
    return url;
  }
}

// 2. Bing Images search (resizable thumbnails + direct full-size CDN URLs)
async function tryBingImages(query, size, { wide = false } = {}) {
  try {
    const params = new URLSearchParams({ q: query, form: "HDRSC2", first: "1" });
    if (wide) params.set("qft", COVER_QUERY_FILTER);

    const res = await fetch(`https://www.bing.com/images/search?${params.toString()}`, {
      headers: {
        "User-Agent": BROWSER_UA,
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });

    if (!res.ok) return null;
    const html = await res.text();

    const images = [];
    const seen = new Set();

    for (const match of html.matchAll(/\bm="([^"]+)"/g)) {
      if (images.length >= MAX_RESULTS) break;

      let json;
      try {
        json = JSON.parse(decodeEntities(match[1]));
      } catch {
        continue; // Skip malformed entries
      }

      const full = normalizeImageUrl(json.murl) || normalizeImageUrl(json.durl) || "";
      const rawThumb = normalizeImageUrl(json.turl) || full;
      if (!rawThumb) continue;

      const key = full || rawThumb;
      if (seen.has(key)) continue;
      seen.add(key);

      const thumb = sizeBingThumb(rawThumb, size.width, size.height);
      images.push({
        thumb,
        full: full || thumb,
        title: decodeEntities(json.desc || json.t || query),
        source: "Bing Images",
        width: clampInt(json.w, 0, 20000, 0),
        height: clampInt(json.h, 0, 20000, 0),
      });
    }

    return images.length > 0 ? images : null;
  } catch (err) {
    console.warn("[RuTracker Modern] Bing Images fetch error:", err);
    return null;
  }
}

async function tryYouTubeSearch(query) {
  try {
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=EgIQAQ%3D%3D`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "Cookie": "CONSENT=YES+cb.20210328-17-p0.en+FX+417; SOCS=CAESEwgDEgk0ODE3Nzk3MjQaAmVuIAEaBgiA_LyaBg",
      },
    });

    if (!res.ok) return null;
    const html = await res.text();
    if (html.includes("consent.youtube.com")) return null;

    const vidMatch = html.match(/"videoRenderer":\{"videoId":"([a-zA-Z0-9_-]{11})"/);
    if (!vidMatch) return null;

    const videoId = vidMatch[1];
    let title = query;
    const afterVid = html.slice(vidMatch.index, vidMatch.index + 2500);
    const titleMatch = afterVid.match(/"title":\{"runs":\[\{"text":"([^"]+)"\}/);
    if (titleMatch) {
      title = titleMatch[1].replace(/\\u0026/g, "&").replace(/\\"/g, '"');
    }

    return {
      type: "video",
      videoId,
      thumb: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      url: `https://www.youtube.com/watch?v=${videoId}`,
      title,
      source: "YouTube",
    };
  } catch (err) {
    console.warn("[RuTracker Modern] YouTube search error:", err);
    return null;
  }
}

async function tryBingYouTubeVideo(query) {
  try {
    const url = `https://www.bing.com/videos/search?q=${encodeURIComponent("site:youtube.com " + query)}&FORM=HDRSC4`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });

    if (!res.ok) return null;
    const html = await res.text();

    const ytMatch = html.match(/https?:\/\/(?:www\.)?youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})/);
    if (!ytMatch) return null;

    const videoId = ytMatch[1];
    return {
      type: "video",
      videoId,
      thumb: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      url: `https://www.youtube.com/watch?v=${videoId}`,
      title: query,
      source: "YouTube (Bing)",
    };
  } catch (err) {
    console.warn("[RuTracker Modern] Bing YouTube fallback error:", err);
    return null;
  }
}

async function searchYouTubeVideo(query) {
  if (!query) return null;
  const cacheKey = `yt:${query}`;
  const cached = getFromCache(cacheKey);
  if (cached) return cached;

  let video = await tryYouTubeSearch(query);
  if (!video) {
    video = await tryBingYouTubeVideo(query);
  }

  if (video) {
    setInCache(cacheKey, video);
  }
  return video;
}

async function searchImages(query, size, { wide = false, prefer = "google" } = {}) {
  const cacheKey = `img:${prefer}:${wide ? "wide" : "any"}:${size.width}x${size.height}:${query}`;
  const cached = getFromCache(cacheKey);
  if (cached) return cached;

  let results;

  if (prefer === "bing") {
    // Bing can return a thumbnail at the exact requested size, which is what
    // card covers need. Google is still used as a fallback.
    results = await tryBingImages(query, size, { wide });
    if (!results && wide) {
      // The size/aspect filters are helpful but too strict for niche titles.
      results = await tryBingImages(query, size, { wide: false });
    }
    if (!results) {
      results = await tryGoogleImages(query, size, { wide });
      if (!results && wide) results = await tryGoogleImages(query, size, { wide: false });
    }
  } else {
    // Gallery: Google first, then Bing (fast, full-size CDN URLs, no consent wall).
    results = await tryGoogleImages(query, size, { wide });
    if (!results || results.length === 0) {
      results = await tryBingImages(query, size, { wide });
    }
  }

  if (results && results.length > 0) {
    setInCache(cacheKey, results);
    return results;
  }

  return [];
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.action === "fetchScreenshots") {
    const query = (message.query || "").trim();
    const videoQuery = (message.videoQuery || "").trim();
    const size = normalizeThumbSize(message.size);
    if (!query) {
      sendResponse({ ok: false, error: "Empty query", images: [], video: null });
      return false;
    }

    Promise.all([
      searchImages(query, size, { wide: false }),
      videoQuery ? searchYouTubeVideo(videoQuery) : Promise.resolve(null),
    ])
      .then(([images, video]) => {
        sendResponse({ ok: true, images, video });
      })
      .catch((err) => {
        sendResponse({ ok: false, error: err.message, images: [], video: null });
      });

    return true; // Keep message channel open for async response
  }

  if (message?.action === "fetchCover") {
    const query = (message.query || "").trim();
    const size = normalizeThumbSize(message.size);
    if (!query) {
      sendResponse({ ok: false, error: "Empty query", images: [] });
      return false;
    }

    searchImages(query, size, { wide: true, prefer: "bing" })
      .then((images) => {
        sendResponse({ ok: true, images });
      })
      .catch((err) => {
        sendResponse({ ok: false, error: err.message, images: [] });
      });

    return true; // Keep message channel open for async response
  }

  return false;
});
