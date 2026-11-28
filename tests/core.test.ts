import { describe, expect, test } from "bun:test";
import { loadModules } from "./dom";

describe("core.js — state, i18n, helper utilities", () => {
  test("modules load without errors in manifest order", () => {
    const { RT, errors } = loadModules({ skip: ["src/main.js"] });
    expect(errors).toEqual([]);
    expect(RT).toBeObject();
  });

  test("initial settings are validated (not taken out of thin air)", () => {
    const { RT } = loadModules({ skip: ["src/main.js"] });
    expect(RT.state.theme).toBe("dark");
    expect(RT.state.lang).toBe("ru");
    expect(RT.state.viewMode).toBe("grid");
    expect(RT.state.classicMode).toBe(false);
    expect(RT.state.debug).toBe(false); // diagnostics off by default
    expect(RT.state.gridCols).toBe(4);
  });

  test("RT.t translates and switches language", () => {
    const { RT } = loadModules({ skip: ["src/main.js"] });
    expect(RT.t("tracker")).toBe("Трекер");
    RT.state.lang = "en";
    expect(RT.t("tracker")).toBe("Tracker");
    expect(RT.t("savedFilters")).toBe("Saved filters");
    RT.state.lang = "ru";
    expect(RT.t("nonExistentKey")).toBe("nonExistentKey");
  });

  test("every dictionary key exists in ru and en (i18n contract)", () => {
    const { RT } = loadModules({ skip: ["src/main.js"] });
    const dicts = RT.I18N;
    const keys = Object.keys(dicts.ru).sort();
    expect(keys.length).toBeGreaterThan(40);
    expect(Object.keys(dicts.en).sort()).toEqual(keys);
    // empty values break the UI (text disappears without a trace)
    for (const lang of ["ru", "en"]) {
      for (const key of keys) expect([lang, key, typeof dicts[lang][key]]).toEqual([lang, key, "string"]);
    }
  });

  test("RT.t substitutes positional arguments {0}", () => {
    const { RT } = loadModules({ skip: ["src/main.js"] });
    RT.state.lang = "ru";
    expect(RT.t("skippedForums", 3)).toContain("3");
    expect(RT.t("skippedForums", 12)).not.toContain("{0}");
  });

  test("encodeWin1251 encodes Russian characters for tracker POSTs", () => {
    const { RT } = loadModules({ skip: ["src/main.js"] });
    expect(RT.encodeWin1251("Ждём")).toBe("%C6%E4%B8%EC");
    expect(RT.encodeWin1251("Ёла")).toBe("%A8%EB%E0");
    expect(RT.encodeWin1251("ёлка")).toBe("%B8%EB%EA%E0");
    expect(RT.encodeWin1251("GTA V 2025")).toBe("GTA+V+2025");
    expect(RT.encodeWin1251("a-b.c")).toBe("a-b.c");
  });

  test("RT.el never creates handlers from text and is not fed HTML", () => {
    const { RT, win } = loadModules({ skip: ["src/main.js"] });
    const button = RT.el("button", { onclick: "alert(1)", text: "ok" });
    expect(button.getAttribute("onclick")).toBeNull();
    expect((button as any).onclick).toBeNull();
    expect(button.textContent).toBe("ok");

    let clicks = 0;
    const live = RT.el("button", { onclick: () => { clicks += 1; } }, RT.el("span", { text: "×" }));
    live.dispatchEvent(new win.Event("click", { bubbles: true }));
    expect(clicks).toBe(1);
  });

  test("RT.el supports dataset, boolean attributes and child text", () => {
    const { RT } = loadModules({ skip: ["src/main.js"] });
    const node = RT.el("input", { type: "checkbox", checked: true, dataset: { forumId: "2500" }, disabled: false });
    expect(node.dataset.forumId).toBe("2500");
    expect(node.checked).toBe(true);
    expect(node.hasAttribute("disabled")).toBe(false);
    expect(RT.el("p", {}, "a", null, false, "b").textContent).toBe("ab");
  });

  test("RT.db keeps a RAM copy when IndexedDB is unavailable", async () => {
    const { RT } = loadModules({ skip: ["src/main.js"] });
    await RT.db.set("covers", "t1", { img: "https://example.test/a.jpg" });
    expect(await RT.db.get("covers", "t1")).toEqual({ img: "https://example.test/a.jpg" });
    expect(await RT.db.get("covers", "missing")).toBeUndefined();
  });

  test("RT.visited reflects visit order and persists in localStorage", () => {
    const { RT, win } = loadModules({ skip: ["src/main.js"] });
    RT.visited.mark("10");
    RT.visited.mark("20");
    expect(RT.visited.has(10)).toBe(true);
    expect(RT.visited.values()).toEqual(["10", "20"]);
    expect(JSON.parse(win.localStorage.getItem("rt_visited_topics") || "[]")).toEqual(["10", "20"]);
    expect(RT.visited.mark("")).toBe(false);
  });

  test("RT.cleanTitle strips [RL] badges and (2024) from the title", () => {
    const { RT } = loadModules({ skip: ["src/main.js"] });
    expect(RT.cleanTitle("[Action]   Grand Theft V (PC) [Rus/Eng]")).toBe("Grand Theft V");
  });
});
