(() => {
  "use strict";

  const RT = (window.RT = window.RT || {});
  const el = RT.el;
  const LAST_TRACKER_CACHE_KEY = "rt_last_tracker";
  const TRACKER_CACHE_MAX_AGE = 30 * 60 * 1000;

  const hasActiveTrackerFilters = (tf) => Boolean(
    tf && (
      tf.forumIds?.length > 0 || tf.nm || tf.pn || tf.onlyOpen || tf.onlyNew ||
      (tf.sort && tf.sort !== "1") || (tf.tm && tf.tm !== "-1")
    )
  );

  const getCategoryIcon = (label, isGroup = false) => {
    const clean = (label || "").trim();
    const leadingEmoji = clean.match(/^([\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]+)\s+(.+)$/u);
    if (leadingEmoji) return { icon: leadingEmoji[1], text: leadingEmoji[2] };

    const s = clean.toLowerCase();
    let icon = "";
    if (isGroup) {
      if (/новости/.test(s)) icon = "📰";
      else if (/кино,\s*видео\s*и\s*тв/.test(s)) icon = "🎬";
      else if (/сериалы/.test(s)) icon = "📺";
      else if (/документалистика\s*и\s*юмор/.test(s)) icon = "📽️";
      else if (/спорт/.test(s)) icon = "🏆";
      else if (/книги\s*и\s*журналы/.test(s)) icon = "📚";
      else if (/иностранным\s*языкам/.test(s)) icon = "🗣️";
      else if (/обучающие\s*видео/.test(s)) icon = "🎓";
      else if (/аудиокниги/.test(s)) icon = "🎧";
      else if (/авто\s*и\s*мото/.test(s)) icon = "🚗";
      else if (/популярная\s*музыка/.test(s)) icon = "🎤";
      else if (/джазовая\s*и\s*блюзовая/.test(s)) icon = "🎷";
      else if (/рок-музыка/.test(s)) icon = "🎸";
      else if (/электронная\s*музыка/.test(s)) icon = "🎛️";
      else if (/hi-res|оцифровки/.test(s)) icon = "💿";
      else if (/музыкальное\s*видео/.test(s)) icon = "📹";
      else if (/музыка/.test(s)) icon = "🎵";
      else if (/игры/.test(s)) icon = "🎮";
      else if (/программы\s*и\s*дизайн/.test(s)) icon = "💻";
      else if (/мобильные\s*устройства/.test(s)) icon = "📱";
      else if (/apple/.test(s)) icon = "🍎";
      else if (/обсуждения,\s*встречи/.test(s)) icon = "💬";
      else if (/приватные\s*форумы/.test(s)) icon = "🔒";
      else if (/разное/.test(s)) icon = "📦";
      return { icon: icon || "📁", text: clean };
    }

    if (/экшен/.test(s)) icon = "⚔️";
    else if (/хоррор|ужасы/.test(s)) icon = "👻";
    else if (/ролевые|rpg/.test(s)) icon = "🛡️";
    else if (/симулятор/.test(s)) icon = "🕹️";
    else if (/стратеги/.test(s)) icon = "♟️";
    else if (/приключени|квест/.test(s)) icon = "🧭";
    else if (/логические/.test(s)) icon = "🧩";
    else if (/аркады/.test(s)) icon = "👾";
    else if (/файтинг|бокс|единобор/.test(s)) icon = "🥊";
    else if (/футбол/.test(s)) icon = "⚽";
    else if (/баскетбол/.test(s)) icon = "🏀";
    else if (/хоккей/.test(s)) icon = "🏒";
    else if (/android/.test(s)) icon = "🤖";
    else if (/linux|unix/.test(s)) icon = "🐧";
    else if (/windows|microsoft/.test(s)) icon = "🪟";
    else if (/ios|apple|mac/.test(s)) icon = "🍎";
    else if (/аниме|манга|ранобэ/.test(s)) icon = "⛩️";
    else if (/мульт/.test(s)) icon = "🧸";
    else if (/сериал/.test(s)) icon = "📺";
    else if (/uhd|4k/.test(s)) icon = "✨";
    else if (/hd|dvd|кино|фильм/.test(s)) icon = "🎬";
    else if (/документал/.test(s)) icon = "🎥";
    else if (/юмор|квн/.test(s)) icon = "😂";
    else if (/рок|metal|punk/.test(s)) icon = "🎸";
    else if (/джаз|блюз/.test(s)) icon = "🎷";
    else if (/электрон|trance|house|techno/.test(s)) icon = "🎛️";
    else if (/музык|аудио|flac/.test(s)) icon = "🎵";
    else if (/книг|литератур|журнал/.test(s)) icon = "📖";
    else if (/программ|системн|разработ/.test(s)) icon = "💻";
    else if (/игр/.test(s)) icon = "🎮";
    else icon = "📂";
    return { icon, text: clean };
  };
  RT.getCategoryIcon = getCategoryIcon;

  const openItem = (item) => {
    RT.visited.mark(item.id);
    RT.shell.addRecentTopic(item);
    document.querySelectorAll(`[data-rt-topic-id="${item.id}"]`).forEach((n) => n.classList.add("is-visited"));
    if (RT.drawer?.open) {
      RT.drawer.open(item);
    } else {
      RT.navigate(item.url);
    }
  };

  // =========================================================
  // 2. Card & Table Rendering Helpers (Catalog)
  // =========================================================
  const getTitleMonogram = (title = "") => {
    const clean = RT.cleanTitle(title).replace(/\[[^\]]*\]|\([^)]*\)/g, " ").trim();
    const words = clean.match(/[\p{L}\p{N}]+/gu) || [];
    if (!words.length) return "RT";
    const number = words.find((word) => /^\d{1,2}$/.test(word));
    let mark = words.length > 1
      ? words.filter((word) => !/^\d+$/.test(word)).slice(0, 3).map((word) => word[0]).join("")
      : words[0].slice(0, 3);
    if (number && mark.length <= 3) mark += number;
    return mark.toUpperCase().slice(0, 5);
  };

  const applyCoverToCard = (thumbWrap, placeholder, phText, cardEl, item) => {
    let currentImg = null;

    const setNoCover = () => {
      thumbWrap.classList.remove("is-loading");
      if (!placeholder.isConnected) thumbWrap.prepend(placeholder);
      placeholder.classList.remove("is-covered");
    };

    const showSrc = (src, { fromWeb = false, fullSrc = "", fallbackSrc = "" } = {}) => {
      if (!src) { setNoCover(); return; }
      if (currentImg) { currentImg.remove(); currentImg = null; }

      const img = el("img", {
        className: "rt-card-img",
        loading: "lazy",
        decoding: "async",
        alt: item.title,
        referrerPolicy: "no-referrer"
      });

      const handleFail = () => {
        img.remove();
        currentImg = null;
        if (fromWeb && fullSrc && fullSrc !== src) return showSrc(fullSrc, { fromWeb: true, fallbackSrc });
        if (fromWeb && fallbackSrc) return showSrc(fallbackSrc);
        if (!fromWeb && fallbackSrc) return showSrc(fallbackSrc, { fromWeb: true, fullSrc });
        if (!fromWeb) {
          const w = thumbWrap.clientWidth || 280;
          const size = { width: Math.min(640, Math.round(w * 1.5)), height: Math.round(w * 1.5 * 9 / 16) };
          RT.covers.requestWebCover(cardEl, item, size, (webData) => {
            if (webData?.webImg) showSrc(webData.webImg, { fromWeb: true, fullSrc: webData.webFull });
            else setNoCover();
          });
          return;
        }
        setNoCover();
      };

      img.addEventListener("load", () => {
        if (currentImg !== img) return;
        if (img.naturalWidth < 20) { handleFail(); return; }
        img.classList.add("is-loaded");
        thumbWrap.classList.remove("is-loading");
        placeholder.classList.add("is-covered");
      });
      img.addEventListener("error", () => {
        if (currentImg !== img) return;
        handleFail();
      });

      currentImg = img;
      img.src = src;
      thumbWrap.prepend(img);
    };

    return (data) => {
      const topicImg = !data?.imgError && data?.img ? data.img : "";
      const webImg = data?.webImg || "";
      if (topicImg) return showSrc(topicImg, { fallbackSrc: webImg, fullSrc: data?.webFull || "" });
      if (webImg) return showSrc(webImg, { fromWeb: true, fullSrc: data?.webFull || "" });
      const w = thumbWrap.clientWidth || 280;
      const size = { width: Math.min(640, Math.round(w * 1.5)), height: Math.round(w * 1.5 * 9 / 16) };
      RT.covers.requestWebCover(cardEl, item, size, (webData) => {
        if (webData?.webImg) showSrc(webData.webImg, { fromWeb: true, fullSrc: webData.webFull });
        else setNoCover();
      });
    };
  };

  const createTopicCard = (item) => {
    const phText = el("span", { text: getTitleMonogram(item.title || item.rawTitle) });
    const titleHash = Array.from(item.title || item.rawTitle || "").reduce((hash, char) => ((hash * 31) + char.charCodeAt(0)) >>> 0, 7);
    const placeholder = el("div", {
      className: "rt-card-ph",
      style: `--rt-cover-hue:${titleHash % 360};`
    }, phText);
    const badgeLabel = item.isPinned ? `📌 ${RT.t("pinned")}` : (item.forumName || item.year);

    const thumbWrap = el(
      "div",
      { className: "rt-card-thumb is-loading" },
      placeholder,
      badgeLabel && el("span", { className: "rt-card-badge", text: badgeLabel }),
      item.isNew && el("span", { className: "rt-card-new", text: RT.t("new") }),
      item.dlUrl &&
        el("a", {
          href: item.dlUrl,
          className: "rt-card-dl",
          text: "⬇ .torrent",
          onClick: (e) => e.stopPropagation()
        })
    );

    const totalPeers = Math.max(1, Number(item.seeds || 0) + Number(item.leechers || 0));
    const healthPct = Math.round((Number(item.seeds || 0) / totalPeers) * 100);
    const card = el(
      "article",
      {
        className: `rt-card${RT.visited.has(item.id) ? " is-visited" : ""}`,
        dataset: { rtTopicId: item.id },
        title: item.rawTitle,
        onClick: (e) => {
          if (e.ctrlKey || e.metaKey || e.shiftKey) {
            window.open(item.url, "_blank", "noopener,noreferrer");
            return;
          }
          openItem(item);
        }
      },
      thumbWrap,
      el(
        "div",
        { className: "rt-card-body" },
        el("div", { className: "rt-card-title", text: item.title || item.rawTitle }),
        el(
          "div",
          { className: "rt-card-meta" },
          el("span", { text: item.author || "—" }),
          el("span", { text: item.dateText || "—" })
        ),
        el("div", { className: "rt-card-health", title: `Seeds / leechers: ${healthPct}%` },
          el("span", { style: `width:${healthPct}%;` })
        ),
        el(
          "div",
          { className: "rt-card-stats" },
          el("div", { className: "rt-card-stat is-seed" }, el("small", { text: "СИДЫ" }), el("strong", { text: String(item.seeds) })),
          el("div", { className: "rt-card-stat is-leech" }, el("small", { text: "ЛИЧИ" }), el("strong", { text: String(item.leechers) })),
          el("div", { className: "rt-card-stat is-size" }, el("small", { text: "РАЗМЕР" }), el("strong", { text: item.sizeText || "—" })),
          el("div", { className: "rt-card-stat" }, el("small", { text: "СКАЧАНО" }), el("strong", { text: String(item.downloads) }))
        )
      )
    );

    const applyCover = applyCoverToCard(thumbWrap, placeholder, phText, card, item);
    RT.covers.observe(card, item, applyCover);
    return card;
  };

  const createTopicRow = (item) => {
    return el(
      "tr",
      {
        className: RT.visited.has(item.id) ? "is-visited" : "",
        dataset: { rtTopicId: item.id },
        onClick: (e) => {
          if (e.ctrlKey || e.metaKey || e.shiftKey) {
            window.open(item.url, "_blank", "noopener,noreferrer");
            return;
          }
          openItem(item);
        }
      },
      el(
        "td",
        {},
        el("div", { className: "rt-row-title", style: "font-weight:700;", text: (item.isPinned ? "📌 " : "") + (item.title || item.rawTitle) }),
        el("div", { style: "font-size:11px;color:var(--rt-text-muted);", text: `${item.forumName ? item.forumName + " · " : ""}${item.author}` })
      ),
      el(
        "td",
        { style: "white-space:nowrap;" },
        item.dlUrl
          ? el("a", { href: item.dlUrl, className: "rt-btn rt-btn-sm", text: `⬇ ${item.sizeText || ".torrent"}`, onClick: (e) => e.stopPropagation() })
          : el("span", { text: item.sizeText || "—" })
      ),
      el("td", { style: "color:var(--rt-green);font-weight:700;white-space:nowrap;", text: `▲ ${item.seeds}` }),
      el("td", { style: "color:var(--rt-red);font-weight:700;white-space:nowrap;", text: `▼ ${item.leechers}` }),
      el("td", { style: "white-space:nowrap;", text: `⬇ ${item.downloads}` }),
      el("td", { style: "white-space:nowrap;color:var(--rt-text-muted);font-size:11.5px;", text: item.dateText || "—" })
    );
  };

  RT.viewKit = {
    LAST_TRACKER_CACHE_KEY, TRACKER_CACHE_MAX_AGE, hasActiveTrackerFilters, getCategoryIcon, openItem,
    getTitleMonogram, applyCoverToCard, createTopicCard, createTopicRow
  };

})();
