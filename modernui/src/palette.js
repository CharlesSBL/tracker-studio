(() => {
  "use strict";

  const RT = (window.RT = window.RT || {});
  const el = RT.el;

  let backdropEl = null;
  let inputEl = null;
  let listEl = null;
  let currentEntries = [];
  let selectedIdx = 0;

  const collectAllCategories = () => {
    const out = [];
    const seen = new Set();

    // 1. From tracker.php (#fs-main)
    (RT.cache.forumGroups || []).forEach((grp) => {
      grp.options.forEach((opt) => {
        if (!opt.id || opt.id === "-1" || seen.has(opt.id)) return;
        seen.add(opt.id);
        const cleanName = opt.name.replace(/^\|-\s*/, "").trim();
        const { icon } = RT.getCategoryIcon ? RT.getCategoryIcon(cleanName, false) : { icon: "📁" };
        out.push({
          label: `${icon} ${cleanName}`,
          sub: grp.label,
          search: `${cleanName} ${grp.label}`.toLowerCase(),
          run: () => RT.navigate(`viewforum.php?f=${opt.id}`)
        });
      });
    });

    // 2. From index.php (#categories-wrap)
    (RT.cache.homeCategories || []).forEach((cat) => {
      cat.forums.forEach((f) => {
        if (f.id && !seen.has(f.id)) {
          seen.add(f.id);
          const { icon } = RT.getCategoryIcon ? RT.getCategoryIcon(f.name, false) : { icon: "📁" };
          out.push({
            label: `${icon} ${f.name}`,
            sub: cat.name,
            search: `${f.name} ${cat.name}`.toLowerCase(),
            run: () => RT.navigate(f.url)
          });
        }
        f.subforums.forEach((sf) => {
          if (sf.id && !seen.has(sf.id)) {
            seen.add(sf.id);
            const { icon } = RT.getCategoryIcon ? RT.getCategoryIcon(sf.name, false) : { icon: "📂" };
            out.push({
              label: `${icon} ${sf.name}`,
              sub: f.name,
              search: `${sf.name} ${f.name} ${cat.name}`.toLowerCase(),
              run: () => RT.navigate(sf.url)
            });
          }
        });
      });
    });

    return out;
  };

  const buildActions = () => [
    {
      label: `🏠 ${RT.t("home")}`,
      sub: "index.php",
      search: "home главная",
      run: () => RT.navigate("index.php")
    },
    {
      label: `🔍 ${RT.t("tracker")}`,
      sub: "tracker.php",
      search: "tracker трекер search",
      run: () => RT.navigate("tracker.php")
    },
    {
      label: `🎨 ${RT.t("switchTheme")}`,
      sub: RT.state.theme,
      search: "theme dark light тема",
      run: () => {
        RT.state.theme = RT.state.theme === "dark" ? "light" : "dark";
        RT.saveState();
        RT.shell.applyTheme();
      }
    },
    {
      label: `🌐 ${RT.t("switchLanguage")}`,
      sub: RT.state.lang.toUpperCase(),
      search: "language lang язык ru en",
      run: () => {
        const order = ["ru", "en"];
        RT.state.lang = order[(order.indexOf(RT.state.lang) + 1) % order.length];
        RT.saveState();
        RT.applyLanguage();
      }
    },
    {
      label: `📄 ${RT.t("classicView")}`,
      sub: "Classic RuTracker",
      search: "classic классический",
      run: () => RT.shell.setClassicMode(true)
    }
  ];

  const renderList = () => {
    if (!listEl) return;
    const q = inputEl.value.trim();
    const qLow = q.toLowerCase();
    const entries = [];

    if (q) {
      entries.push({
        label: `🔍 ${RT.t("searchTracker")}: "${q}"`,
        sub: "Enter",
        run: () => RT.navigate(`tracker.php?rt_q=${encodeURIComponent(q)}`, { searchQuery: q })
      });
    }

    const actions = buildActions().filter((a) => !qLow || a.label.toLowerCase().includes(qLow) || a.search.includes(qLow));
    const cats = collectAllCategories()
      .filter((c) => !qLow || c.search.includes(qLow))
      .slice(0, qLow ? 16 : 6);

    entries.push(...cats, ...actions);
    currentEntries = entries;
    if (selectedIdx >= currentEntries.length) selectedIdx = 0;

    listEl.replaceChildren(
      ...entries.map((entry, idx) =>
        el(
          "button",
          {
            type: "button",
            className: `rt-palette-item${idx === selectedIdx ? " is-selected" : ""}`,
            onMouseenter: () => {
              selectedIdx = idx;
              listEl.querySelectorAll(".rt-palette-item").forEach((n, i) => n.classList.toggle("is-selected", i === selectedIdx));
            },
            onClick: () => {
              close();
              entry.run();
            }
          },
          el("span", { text: entry.label }),
          el("span", { className: "rt-palette-type", text: entry.sub || "" })
        )
      )
    );
  };

  const ensureDom = () => {
    if (backdropEl) return;
    inputEl = el("input", {
      type: "text",
      className: "rt-palette-input",
      onInput: () => {
        selectedIdx = 0;
        renderList();
      },
      onKeydown: (e) => {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          if (currentEntries.length) selectedIdx = (selectedIdx + 1) % currentEntries.length;
          renderList();
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          if (currentEntries.length) selectedIdx = (selectedIdx - 1 + currentEntries.length) % currentEntries.length;
          renderList();
        } else if (e.key === "Enter") {
          e.preventDefault();
          const chosen = currentEntries[selectedIdx];
          if (chosen) {
            close();
            chosen.run();
          }
        } else if (e.key === "Escape") {
          e.preventDefault();
          close();
        }
      }
    });

    listEl = el("div", { className: "rt-palette-list" });
    backdropEl = el(
      "div",
      { className: "rt-palette-backdrop rt-hidden", onClick: (e) => { if (e.target === backdropEl) close(); } },
      el("div", { className: "rt-palette" }, inputEl, listEl)
    );
    document.body.appendChild(backdropEl);
  };

  const open = () => {
    ensureDom();
    selectedIdx = 0;
    inputEl.value = "";
    inputEl.placeholder = `${RT.t("commandPalette")}...`;
    backdropEl.classList.remove("rt-hidden");
    renderList();
    setTimeout(() => inputEl.focus(), 10);
  };

  const close = () => {
    backdropEl?.classList.add("rt-hidden");
  };

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      if (!document.documentElement.classList.contains("rt-active")) return;
      if (document.documentElement.classList.contains("rt-classic")) return;
      e.preventDefault();
      if (backdropEl && !backdropEl.classList.contains("rt-hidden")) close();
      else open();
    }
  });

  RT.palette = { open, close };
})();
