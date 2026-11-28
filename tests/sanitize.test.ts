import { describe, expect, test } from "bun:test";
import { loadModules, parseDoc } from "./dom";

const { RT, win } = loadModules({ skip: ["src/main.js"] });

const clean = (markup: string) => {
  const doc = parseDoc(win, `<div id="host">${markup}</div>`);
  const host = doc.querySelector("#host");
  RT.sanitizeImported(host);
  return host;
};

describe("RT.sanitizeImported — post content reaches the DOM only after cleaning", () => {
  test("strips on* attributes", () => {
    const host = clean(`<img src="https://example.test/a.jpg" onerror="alert(1)"><a href="x" onclick="evil()">link</a>`);
    const img = host.querySelector("img");
    expect(img.getAttribute("onerror")).toBeNull();
    expect(host.querySelector("a").getAttribute("onclick")).toBeNull();
    expect(img.getAttribute("src")).toBe("https://example.test/a.jpg");
  });

  test("strips <script>, <style> and embedded objects", () => {
    const host = clean(`<script>alert(1)</script><style>body{display:none}</style><object data="x.swf"></object><embed src="y"></embed><p>stays</p>`);
    expect(host.querySelector("script")).toBeNull();
    expect(host.querySelector("style")).toBeNull();
    expect(host.querySelector("object")).toBeNull();
    expect(host.querySelector("embed")).toBeNull();
    expect(host.textContent).toContain("stays");
  });

  test("keeps only allowed frames (YouTube/Vimeo), removes the rest", () => {
    const host = clean(`<iframe src="https://www.youtube.com/embed/abc"></iframe><iframe src="https://evil.test/x"></iframe><iframe srcdoc="<script>alert(1)</script>"></iframe>`);
    const frames = Array.from(host.querySelectorAll("iframe"));
    expect(frames.length).toBe(1);
    expect(frames[0].getAttribute("src")).toBe("https://www.youtube.com/embed/abc");
    expect(frames[0].getAttribute("srcdoc")).toBeNull();
  });

  test("blocked schemes in href/src do not pass through", () => {
    const host = clean(`<a href="javascript:alert(1)">click</a><img src="JaVaScRiPt:alert(1)"><video poster="javascript:alert(1)"></video>`);
    expect(host.querySelector("a").getAttribute("href")).toBeNull();
    expect(host.querySelector("img").getAttribute("src")).toBeNull();
    expect(host.querySelector("video").getAttribute("poster")).toBeNull();
  });

  test("SVG brings in neither xlink:href nor handlers", () => {
    const host = clean(`<svg onload="alert(1)"><a xlink:href="javascript:alert(1)"><text>x</text></a></svg>`);
    const svg = host.querySelector("svg");
    expect(svg?.getAttribute("onload") ?? null).toBeNull();
    expect(svg?.querySelector("a")?.getAttribute("xlink:href") ?? null).toBeNull();
  });

  test("is idempotent and does not corrupt valid text", () => {
    const host = clean(`<p>release description <b>Deluxe</b> <a href="https://example.test/wiki">source</a></p>`);
    const before = host.innerHTML;
    RT.sanitizeImported(host);
    expect(host.innerHTML).toBe(before);
    expect(host.textContent).toContain("release description Deluxe");
  });
});
