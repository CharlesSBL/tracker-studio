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
  RT.SUPPORT_TOPIC_ID = "6452965";
  RT.SUPPORT_TOPIC_PATH = `/forum/viewtopic.php?t=${RT.SUPPORT_TOPIC_ID}`;
  const VISITED_KEY = "rt_visited_topics";
  const LANGS = ["ru", "en"];

  RT.I18N = {
    ru: {
      appName: "Tracker Studio", home: "Главная", tracker: "Трекер", bookmarks: "Закладки",
      future: "Будущее", groups: "Группы", savedFilters: "Сохранённые фильтры", recentTopics: "Недавно просмотренные",
      classicView: "Классический вид", search: "Поиск", searchPlaceholder: "Поиск на трекере…",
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
      support: "Поддержать разработчиков RuTracker", supportTitle: "Тема поддержки проекта RuTracker",
      donateCrumbs: "Трекер / Помощь проекту", donateH1: "Помогите RuTracker остаться бесплатным!", donateH1Accent: "бесплатным!",
      donateLead: "Форум живёт без навязчивой рекламы, но доходы упали. Любая сумма в криптовалюте, разово или регулярно, помогает оплачивать хостинг и защиту от DDoS.",
      donateTag1: "Бессрочный сбор", donateTag2: "Анонимно", donateTag3: "Только криптовалюта",
      donateStep1: "ШАГ 1 · ВЫБЕРИТЕ МОНЕТУ", donateStep2: "ШАГ 2 · СКОПИРУЙТЕ АДРЕС",
      copyAddress: "Скопировать адрес", donateQr: "QR-код выбранного адреса",
      donateWarnTitle: "Проверьте сеть.", donateWarnBody: "Отправляйте монету только в её сети и только на кошельки, перечисленные на этой странице.",
      donateEmpty: "Кошельки не найдены в тексте поста. Откройте оригинальный пост и скопируйте адрес вручную.",
      donateAll: "Все кошельки", donateAllSub: "Каждая карточка — монета, сеть и адрес с кнопкой копирования.",
      donateWhyT: "Зачем нужна помощь", donateWhyB: "Из-за падения доходов пришлось закрыть побочные проекты и экономить на хостинге, поэтому форум иногда открывается с затруднениями. Сбор помогает вернуть стабильность.",
      donateCardT: "Можно ли картой?", donateCardB: "Платёж картой, особенно в рублях, не анонимен, поэтому пока не принимается. Создайте криптокошелёк (это пара кликов), пополните его картой через обменник и отправьте помощь криптовалютой.",
      donateImportantT: "Важно", donateImportantB: "Помощь засчитывается только при переводе на кошельки, перечисленные на этой странице.",
      donateOrigin: "Оригинальный пост темы со всеми деталями сбора", networkWord: "сеть",
      copy: "Скопировать", copied: "Скопировано", copyFailed: "Скопируйте адрес вручную", loginTitle: "Вход в аккаунт", loginUser: "имя", loginPass: "пароль", loginSubmit: "Войти", loginLoading: "Вход…", loginError: "Не удалось войти. Проверьте имя и пароль.", loginRegister: "Регистрация", loginForgot: "Забыли имя или пароль?", themeDark: "Тёмная", themeLight: "Светлая", profileWord: "Профиль", logoutWord: "Выход"
    },
    en: {
      appName: "Tracker Studio", home: "Home", tracker: "Tracker", bookmarks: "Bookmarks",
      future: "Future downloads", groups: "Groups", savedFilters: "Saved filters", recentTopics: "Recently viewed",
      classicView: "Classic view", search: "Search", searchPlaceholder: "Search the tracker…",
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
      donateCrumbs: "Tracker / Support the project", donateH1: "Help RuTracker stay free!", donateH1Accent: "free!",
      donateLead: "The forum lives without pushy ads, but income has dropped. Any crypto amount, once or regularly, helps pay for hosting and DDoS protection.",
      donateTag1: "Endless fundraiser", donateTag2: "Anonymous", donateTag3: "Crypto only",
      donateStep1: "STEP 1 · PICK A COIN", donateStep2: "STEP 2 · COPY THE ADDRESS",
      copyAddress: "Copy address", donateQr: "QR code of the selected address",
      donateWarnTitle: "Check the network.", donateWarnBody: "Send the coin only on its own network and only to the wallets listed on this page.",
      donateEmpty: "No wallets found in the post text. Open the original post and copy the address manually.",
      donateAll: "All wallets", donateAllSub: "Each card holds the coin, its network and the address with a copy button.",
      donateWhyT: "Why the help is needed", donateWhyB: "Falling income forced the team to close side projects and save on hosting, so the forum sometimes opens slowly. The fundraiser brings stability back.",
      donateCardT: "Can I pay by card?", donateCardB: "Card payments, especially in rubles, are not anonymous, so they are not accepted yet. Create a crypto wallet (a couple of clicks), top it up by card via an exchanger and send the help in crypto.",
      donateImportantT: "Important", donateImportantB: "Donations count only when sent to the wallets listed on this page.",
      donateOrigin: "Original thread post with all fundraiser details", networkWord: "network",
      copy: "Copy", copied: "Copied", copyFailed: "Copy the address manually", loginTitle: "Sign in", loginUser: "username", loginPass: "password", loginSubmit: "Log in", loginLoading: "Signing in…", loginError: "Could not sign in. Check the username and password.", loginRegister: "Register", loginForgot: "Forgot your name or password?", themeDark: "Dark", themeLight: "Light", profileWord: "Profile", logoutWord: "Sign out"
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
  // A successful login redirects away from login.php, so the returned quick-login form is the failure marker.
  RT.login = async (username, password) => {
    const body = `login_username=${RT.encodeWin1251(username)}&login_password=${RT.encodeWin1251(password)}&login=${RT.encodeWin1251("вход")}`;
    const doc = await RT.fetchDoc("login.php", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body
    });
    return doc.querySelector("#login-form-quick") ? "error" : "ok";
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
