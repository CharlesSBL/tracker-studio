import { Window } from "happy-dom";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const EXT = join(import.meta.dir, "..", "modernui");
export const manifest = JSON.parse(readFileSync(join(EXT, "manifest.json"), "utf8"));
export const modulePaths: string[] = manifest.content_scripts[0].js;

const GLOBAL_KEYS = [
  "window", "document", "Element", "HTMLElement", "Node", "SVGElement", "Text", "Comment",
  "localStorage", "sessionStorage", "DOMParser", "XMLSerializer", "location", "navigator",
  "matchMedia", "Image", "Event", "CustomEvent", "MouseEvent", "KeyboardEvent",
  "requestAnimationFrame", "cancelAnimationFrame", "getComputedStyle", "MutationObserver",
  "IntersectionObserver", "URL", "URLSearchParams", "fetch",
];

/**
 * Loads the extension modules exactly in manifest.json order —
 * the same way the browser does. Returns the error list so tests can assert on it.
 */
export function loadModules({
  skip = [] as string[],
  url = "https://rutracker.org/forum/tracker.php",
  html = "<html><body><div id=\"body_container\"></div></body></html>",
} = {}) {
  const win = new Window({ url });
  win.document.write(html);
  const g = globalThis as any;
  for (const key of GLOBAL_KEYS) {
    if ((win as any)[key] !== undefined) g[key] = (win as any)[key];
  }
  g.self = win;
  g.indexedDB = undefined; // RT.db must then fall back to the RAM copy
  g.chrome = undefined;    // covers.js has a "typeof chrome !== undefined" guard

  const errors: string[] = [];
  for (const path of modulePaths) {
    if (skip.includes(path)) continue;
    try {
      new Function(readFileSync(join(EXT, path), "utf8"))();
    } catch (error) {
      errors.push(`${path}: ${(error as Error).message}`);
    }
  }
  return { win, RT: (win as any).RT, errors };
}

export const parseDoc = (win: any, markup: string, base = "https://rutracker.org/forum/tracker.php") => {
  const doc = new win.DOMParser().parseFromString(markup, "text/html");
  try { doc.baseURI = base; } catch (_) { /* not every implementation allows this */ }
  return doc;
};
