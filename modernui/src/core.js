(() => {
  "use strict";

  const RT = (window.RT = window.RT || {});
  const DEAD_IMAGE_HOSTS_RE =
    /^https?:\/\/(?:[a-z0-9-]+\.)*(?:radikal\.(?:ru|cc|ua|kz|su)|ipicture\.ru|keep4u\.ru|savepic\.(?:ru|org|net|su)|pic4you\.ru|smages\.com|piccy\.info)(?:[/:?#]|$)/i;
  const BAD_IMAGE_PATH_RE = /tr_oops\.gif|broken_image|\/smiles\//i;
  RT.isBlockedImageUrl = (url) => {
    const value = String(url || "").trim();
    const normalized = value.startsWith("//") ? `https:${value}` : value;
    return !value || BAD_IMAGE_PATH_RE.test(value) || DEAD_IMAGE_HOSTS_RE.test(normalized);
  };
  const STATE_KEY = "rt_state";
  // Official RuTracker support/donations thread; the topic view gives it a clean presentation.
  RT.SUPPORT_TOPIC_ID = "6452965";
  const VISITED_KEY = "rt_visited_topics";
  const LANGS = ["ru", "en"];

  RT.I18N = {
    ru: {
      appName: "Tracker Studio", home: "Главная", tracker: "Трекер", bookmarks: "Закладки",
      future: "Будущее", groups: "Группы", savedFilters: "Сохранённые фильтры", recentTopics: "Недавно просмотренные",
      classicView: "Классический вид", search: "Поиск", searchPlaceholder: "Поиск на трекере…",
      animationsOn: "Анимации: включены", animationsOff: "Анимации: выключены",
      animationsOsBlocked: "Анимации: выключены системой · нажмите для включения",
      commandPalette: "Палитра команд", theme: "Тема", language: "Язык", lightTheme: "Светлая тема",
      darkTheme: "Тёмная тема", grid: "Сетка", list: "Список", saveFilter: "Сохранить фильтр",
      openFullPage: "Открыть полную страницу", downloadTorrent: "Скачать .torrent", magnet: "Magnet",
      overview: "Обзор и медиа", files: "Список файлов", comments: "Комментарии", expandAll: "Развернуть все",
      close: "Закрыть", loading: "Загрузка…", loadMore: "Загрузить ещё", noResults: "Ничего не найдено",
      error: "Не удалось загрузить данные", rateLimited: "Слишком много запросов. Попробуйте позже.",
      special: "Спец.", new: "Новое", author: "Автор", size: "Размер", seeds: "Сиды", leechers: "Личи",
      downloads: "Скачивания", date: "Дата", year: "Год", genre: "Жанр", version: "Версия",
      requirements: "Системные требования", description: "Описание", searchTracker: "Искать на трекере",
      switchTheme: "Переключить тему", switchLanguage: "Переключить язык", openSavedFilters: "Открыть сохранённые фильтры",
      openRecentTopics: "Недавно просмотренные", thanks: "Спасибо", favorite: "В избранное", futureDownload: "В будущее",
      verified: "Статус проверки", pinned: "Закреплено", cancel: "Отмена",
      categoriesWord: "разделов", skippedForums: "пропущено разделов (лимиты сервера): {0}",
      support: "Поддержать RuTracker", supportTitle: "Тема поддержки проекта RuTracker",
      supportHowTitle: "Как поддержать RuTracker", supportHowNote: "Кошельки взяты из официального первого поста этой темы. Скопируйте адрес кнопкой и сверьте первые и последние символы перед переводом.",
      copy: "Скопировать", copied: "Скопировано"
    },
    en: {
      appName: "Tracker Studio", home: "Home", tracker: "Tracker", bookmarks: "Bookmarks",
      future: "Future downloads", groups: "Groups", savedFilters: "Saved filters", recentTopics: "Recently viewed",
      classicView: "Classic view", search: "Search", searchPlaceholder: "Search the tracker…",
      animationsOn: "Animations: on", animationsOff: "Animations: off",
      animationsOsBlocked: "Animations: blocked by system · click to enable",
      commandPalette: "Command palette", theme: "Theme", language: "Language", lightTheme: "Light theme",
      darkTheme: "Dark theme", grid: "Grid", list: "List", saveFilter: "Save filter",
      openFullPage: "Open full page", downloadTorrent: "Download .torrent", magnet: "Magnet",
      overview: "Overview & media", files: "File list", comments: "Comments", expandAll: "Expand all",
      close: "Close", loading: "Loading…", loadMore: "Load more", noResults: "No results found",
      error: "Could not load data", rateLimited: "Too many requests. Please try again later.",
      special: "Special", new: "New", author: "Author", size: "Size", seeds: "Seeds", leechers: "Leechers",
      downloads: "Downloads", date: "Date", year: "Year", genre: "Genre", version: "Version",
      requirements: "Requirements", description: "Description", searchTracker: "Search tracker",
      switchTheme: "Toggle theme", switchLanguage: "Switch language", openSavedFilters: "Open saved filters",
      openRecentTopics: "Recently viewed", thanks: "Thanks", favorite: "Add to bookmarks", futureDownload: "Add to future",
      verified: "Verification status", pinned: "Pinned", cancel: "Cancel",
      categoriesWord: "categories", skippedForums: "skipped sections (server limits): {0}",
      support: "Support RuTracker", supportTitle: "RuTracker project support thread",
      supportHowTitle: "How to support RuTracker", supportHowNote: "The wallets are taken from the official first post of this thread. Copy an address with the button and verify the first and last characters before sending.",
      copy: "Copy", copied: "Copied"
    }
  };

  const readJSON = (key, fallback) => {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return value == null ? fallback : value;
    } catch (_) { return fallback; }
  };
  const valid = (condition, value, fallback) => condition(value) ? value : fallback;
  const stored = readJSON(STATE_KEY, {});
  RT.state = {
    theme: valid((v) => v === "dark" || v === "light", stored.theme, "dark"),
    lang: valid((v) => LANGS.includes(v), stored.lang, "ru"),
    viewMode: valid((v) => v === "grid" || v === "list", stored.viewMode, "grid"),
    classicMode: typeof stored.classicMode === "boolean" ? stored.classicMode : false,
    animations: typeof stored.animations === "boolean" ? stored.animations : true,
    forceAnimations: typeof stored.forceAnimations === "boolean" ? stored.forceAnimations : false,
    gridCols: valid((v) => v === "auto" || (Number.isInteger(v) && v >= 2 && v <= 8), stored.gridCols, 4),
    cardScale: valid((v) => typeof v === "number" && v >= 75 && v <= 125, stored.cardScale, 100),
    scaleBase85: stored.scaleBase85 === true,
    savedFilters: Array.isArray(stored.savedFilters) ? stored.savedFilters : [],
    recentTopics: Array.isArray(stored.recentTopics) ? stored.recentTopics : [],
    trackerFilters: stored.trackerFilters && typeof stored.trackerFilters === "object" ? stored.trackerFilters : null,
    debug: typeof stored.debug === "boolean" ? stored.debug : false
  };
  if (typeof location !== "undefined" && /[?&]rt_debug=1/.test(location.search)) RT.state.debug = true;
  RT.saveState = () => {
    try { localStorage.setItem(STATE_KEY, JSON.stringify(RT.state)); } catch (_) { /* storage can be disabled */ }
  };
  // Diagnostics only behind a flag (?rt_debug=1 or rt_state.debug) — beta reports do not drown in logs.
  RT.log = (...args) => { if (RT.state.debug) console.info("[RT]", ...args); };
  RT.warn = (...args) => { if (RT.state.debug) console.warn("[RT]", ...args); };

  if (!stored.scaleBase85) {
    const previousScale = Number(stored.cardScale) || 85;
    RT.state.cardScale = Math.min(125, Math.max(75, Math.round(previousScale / 0.85)));
    RT.state.scaleBase85 = true;
    RT.saveState();
  }

  const languageListeners = new Set();
  RT.t = (key, ...args) => {
    const dictionary = RT.I18N[RT.state.lang] || RT.I18N.ru;
    let value = dictionary[key] ?? RT.I18N.en[key] ?? key;
    args.forEach((arg, index) => { value = value.replaceAll("{" + index + "}", String(arg)); });
    return value;
  };
  RT.onLangChange = (fn) => {
    if (typeof fn !== "function") return () => {};
    languageListeners.add(fn);
    return () => languageListeners.delete(fn);
  };
  RT.applyLanguage = () => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = RT.state.lang;
      document.documentElement.dataset.rtLang = RT.state.lang;
    }
    for (const fn of languageListeners) {
      try { fn(RT.state.lang); } catch (error) { console.error("[RT] language listener failed", error); }
    }
  };

  const UNSAFE_TAGS = ["script", "style", "meta", "link", "base", "object", "embed"];
  const FRAME_HOSTS_RE = /^https?:\/\/(?:www\.)?(?:youtube\.com|youtu\.be|player\.vimeo\.com)\/.*/i;
  const JS_URL_RE = /^\s*(?:javascript|vbscript|data)\s*:/i;

  // Post content reaches the live DOM from a document fetched via DOMParser.
  // cloneNode preserves on* attributes and embedded <script>/<iframe>, so once inserted
  // they would execute in the tracker page context (XSS via user-generated content).
  RT.sanitizeImported = (root) => {
    if (!root || typeof root.querySelectorAll !== "function") return root;
    for (const tag of UNSAFE_TAGS) {
      for (const node of Array.from(root.querySelectorAll(tag))) node.remove();
    }
    for (const frame of Array.from(root.querySelectorAll("iframe"))) {
      if (!FRAME_HOSTS_RE.test(frame.getAttribute("src") || "")) frame.remove();
    }
    for (const node of Array.from(root.querySelectorAll("*"))) {
      if (!(node instanceof Element)) continue;
      for (const attribute of Array.from(node.attributes)) {
        const name = attribute.name.toLowerCase();
        const keepFrameSrc = node.tagName === "IFRAME" && (name === "src" || name === "allow" || name === "allowfullscreen" || name === "title" || name === "loading" || name === "referrerpolicy");
        if (keepFrameSrc) continue;
        if (/^on[a-z]/.test(name) || name === "srcdoc" || name === "formaction" || name === "xlink:href" || name === "action") {
          node.removeAttribute(attribute.name);
          continue;
        }
        if ((name === "href" || name === "src" || name === "poster" || name === "data" || name === "background") && JS_URL_RE.test(attribute.value)) {
          node.removeAttribute(attribute.name);
        }
      }
    }
    return root;
  };

  RT.el = (tag, attrs, ...children) => {
    const node = document.createElement(tag);
    if (attrs && typeof attrs === "object" && !Array.isArray(attrs) && !(attrs instanceof Node)) {
      for (const [key, value] of Object.entries(attrs)) {
        if (value == null) continue;
        if (key === "className") { node.className = String(value); continue; }
        if (key === "text") { node.textContent = String(value); continue; }
        if (key === "dataset" && value && typeof value === "object") {
          for (const [dataKey, dataValue] of Object.entries(value)) {
            if (dataValue != null) node.dataset[dataKey] = String(dataValue);
          }
          continue;
        }
        if (/^on[a-z]/i.test(key)) {
          // An on* string would become a handler: accept functions only, never build an event handler from text.
          if (typeof value === "function") node.addEventListener(key.slice(2).toLowerCase(), value);
          continue;
        }
        if (["checked", "disabled", "selected", "multiple", "hidden", "readOnly", "required", "autofocus"].includes(key)) {
          node[key] = Boolean(value);
          if (value) node.setAttribute(key.toLowerCase(), "");
          else node.removeAttribute(key.toLowerCase());
          continue;
        }
        if (value === false) continue;
        if (key in node && !key.startsWith("aria-") && !key.startsWith("data-")) {
          try { node[key] = value; continue; } catch (_) { /* use attribute fallback */ }
        }
        node.setAttribute(key, value === true ? "" : String(value));
      }
    }
    const append = (child) => {
      if (child == null || child === false || child === true) return;
      if (Array.isArray(child)) { child.forEach(append); return; }
      node.appendChild(child instanceof Node ? child : document.createTextNode(String(child)));
    };
    children.forEach(append);
    return node;
  };

  RT.encodeWin1251 = (value) => {
    let encoded = "";
    for (const char of String(value)) {
      const code = char.charCodeAt(0);
      if (code === 0x0401) encoded += "%A8";
      else if (code === 0x0451) encoded += "%B8";
      else if (code >= 0x0410 && code <= 0x044f) encoded += "%" + (code - 0x0350).toString(16).toUpperCase();
      else if (code === 0x20) encoded += "+";
      else if (/[0-9A-Za-z._!*~-]/.test(char)) encoded += char;
      else encoded += encodeURIComponent(char);
    }
    return encoded;
  };
  RT.fetchDoc = async (url, options = {}) => {
    const response = await fetch(url, { credentials: "same-origin", ...options });
    if (response.status === 429 || response.status === 503) {
      const error = new Error("Rate limited (" + response.status + ")");
      error.rateLimited = true;
      error.status = response.status;
      throw error;
    }
    if (!response.ok) throw new Error("HTTP " + response.status);
    const buffer = await response.arrayBuffer();
    const html = new TextDecoder("windows-1251").decode(buffer);
    return new DOMParser().parseFromString(html, "text/html");
  };

  const ramStores = new Map([["covers", new Map()], ["meta", new Map()]]);
  const ensureRamStore = (store) => {
    if (!ramStores.has(store)) ramStores.set(store, new Map());
    return ramStores.get(store);
  };
  let dbPromise;
  const openDb = () => {
    if (!globalThis.indexedDB) return Promise.reject(new Error("IndexedDB unavailable"));
    if (!dbPromise) dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open("rt_db", 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains("covers")) db.createObjectStore("covers");
        if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta");
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("IndexedDB open failed"));
      request.onblocked = () => reject(new Error("IndexedDB open blocked"));
    }).catch((error) => { dbPromise = null; throw error; });
    return dbPromise;
  };
  RT.db = {
    async get(store, key) {
      try {
        const db = await openDb();
        const value = await new Promise((resolve, reject) => {
          const tx = db.transaction(store, "readonly");
          const request = tx.objectStore(store).get(key);
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error || new Error("IndexedDB read failed"));
          tx.onabort = () => reject(tx.error || new Error("IndexedDB read aborted"));
        });
        if (value !== undefined) ensureRamStore(store).set(key, value);
        return value === undefined ? ensureRamStore(store).get(key) : value;
      } catch (_) { return ensureRamStore(store).get(key); }
    },
    async set(store, key, val) {
      ensureRamStore(store).set(key, val);
      try {
        const db = await openDb();
        await new Promise((resolve, reject) => {
          const tx = db.transaction(store, "readwrite");
          tx.objectStore(store).put(val, key);
          tx.oncomplete = resolve;
          tx.onerror = () => reject(tx.error || new Error("IndexedDB write failed"));
          tx.onabort = () => reject(tx.error || new Error("IndexedDB write aborted"));
        });
      } catch (_) { /* RAM copy remains available */ }
      return val;
    }
  };

  const visitedValues = readJSON(VISITED_KEY, []);
  const visitedSet = new Set((Array.isArray(visitedValues) ? visitedValues : []).map(String).slice(-3000));
  const persistVisited = () => {
    try { localStorage.setItem(VISITED_KEY, JSON.stringify(Array.from(visitedSet).slice(-3000))); } catch (_) { /* storage can be disabled */ }
  };
  RT.visited = {
    has(id) { return visitedSet.has(String(id)); },
    mark(id) {
      const value = String(id ?? "").trim();
      if (!value) return false;
      visitedSet.delete(value);
      visitedSet.add(value);
      while (visitedSet.size > 3000) visitedSet.delete(visitedSet.values().next().value);
      persistVisited();
      return true;
    },
    values() { return Array.from(visitedSet); }
  };

  RT.cleanTitle = (raw) => String(raw ?? "")
    .replace(/\[[^\]]*\]|\([^)]*\)/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Shared in-memory store (forum tree, categories) — initialized in the foundation,
  // because palette.js and views/* write to it before the router starts.
  RT.cache = { forumGroups: [], homeCategories: [] };

  RT.applyLanguage();
})();
