(() => {
  "use strict";

  const RT = (window.RT = window.RT || {});
  const el = RT.el;

  let appEl = null;
  let mainEl = null;
  let progressEl = null;
  let breadcrumbsEl = null;
  let savedListEl = null;
  let recentListEl = null;
  let facetsEl = null;
  let navLinks = [];
  let topSearchInput = null;
  let topSearchClear = null;

  const syncClearBtn = () => {
    if (topSearchClear) topSearchClear.classList.toggle("rt-hidden", !topSearchInput?.value?.trim());
  };

  const applyTheme = () => {
    document.documentElement.setAttribute("data-rt-theme", RT.state.theme);
  };

  const setClassicMode = (enabled, { persist = true } = {}) => {
    document.documentElement.classList.toggle("rt-classic", Boolean(enabled));
    if (enabled) RT.fx?.stopAmbient?.();
    else RT.fx?.initAmbient?.();
    if (persist) {
      RT.state.classicMode = Boolean(enabled);
      RT.saveState();
    }
  };

  const renderSavedFilters = () => {
    if (!savedListEl) return;
    savedListEl.innerHTML = "";
    const filters = RT.state.savedFilters || [];
    if (filters.length === 0) {
      savedListEl.appendChild(
        el("div", { className: "rt-sidebar-mini-item", style: "opacity:0.55;cursor:default;" }, el("span", { text: "—" }))
      );
      return;
    }

    filters.forEach((f) => {
      const delBtn = el("button", {
        type: "button",
        className: "rt-mini-del",
        text: "×",
        title: RT.t("close"),
        onClick: (e) => {
          e.stopPropagation();
          e.preventDefault();
          RT.state.savedFilters = RT.state.savedFilters.filter((x) => x.id !== f.id);
          RT.saveState();
          renderSavedFilters();
        }
      });

      const item = el(
        "button",
        {
          type: "button",
          className: "rt-sidebar-mini-item",
          title: f.name,
          onClick: () => {
            if (f.trackerFilters) {
              RT.state.trackerFilters = f.trackerFilters;
              RT.saveState();
              RT.navigate?.("tracker.php", { autoSubmitTracker: true });
            } else {
              RT.navigate?.(f.url);
            }
          }
        },
        el("span", { text: f.name }),
        delBtn
      );
      savedListEl.appendChild(item);
    });
  };

  const renderRecentTopics = () => {
    if (!recentListEl) return;
    recentListEl.innerHTML = "";
    const recents = (RT.state.recentTopics || []).slice(0, 6);
    if (recents.length === 0) {
      recentListEl.appendChild(
        el("div", { className: "rt-sidebar-mini-item", style: "opacity:0.55;cursor:default;" }, el("span", { text: "—" }))
      );
      return;
    }

    recents.forEach((item) => {
      const btn = el(
        "button",
        {
          type: "button",
          className: "rt-sidebar-mini-item",
          title: item.title,
          onClick: () => {
            if (RT.drawer?.open) RT.drawer.open(item);
            else RT.navigate?.(item.url);
          }
        },
        el("span", { text: item.title })
      );
      recentListEl.appendChild(btn);
    });
  };

  const addRecentTopic = (item) => {
    if (!item?.id || !item?.title) return;
    const list = (RT.state.recentTopics || []).filter((x) => String(x.id) !== String(item.id));
    list.unshift({
      id: String(item.id),
      title: item.title,
      url: item.url || `viewtopic.php?t=${item.id}`,
      forumName: item.forumName || "",
      author: item.author || "",
      sizeText: item.sizeText || "",
      seeds: item.seeds || 0,
      leechers: item.leechers || 0,
      downloads: item.downloads || 0,
      dlUrl: item.dlUrl || `dl.php?t=${item.id}`
    });
    RT.state.recentTopics = list.slice(0, 15);
    RT.saveState();
    renderRecentTopics();
  };

  const addSavedFilter = (name, url, trackerFilters = null) => {
    if (!name || !url) return;
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    RT.state.savedFilters = [{ id, name, url, trackerFilters }, ...(RT.state.savedFilters || [])].slice(0, 12);
    RT.saveState();
    renderSavedFilters();
  };

  const setBreadcrumbs = (items = []) => {
    if (!breadcrumbsEl) return;
    breadcrumbsEl.innerHTML = "";
    items.forEach((b, idx) => {
      if (idx > 0) breadcrumbsEl.appendChild(el("span", { text: "›" }));
      if (b.url) {
        breadcrumbsEl.appendChild(el("a", { href: b.url, text: b.text }));
      } else {
        breadcrumbsEl.appendChild(el("span", { text: b.text }));
      }
    });
  };

  const setActiveNav = (route) => {
    navLinks.forEach(({ node, match }) => {
      node.classList.toggle("is-active", match.includes(route));
    });
  };

  const setLoading = (isLoading) => {
    if (!progressEl) return;
    progressEl.classList.toggle("rt-hidden", !isLoading);
  };

  const mount = (doc) => {
    applyTheme();
    if (document.getElementById("rt-app")) return;

    const user = RT.parser.parseUser(doc);

    const menuItem = (onClick) => {
      const iconEl = el("span", { className: "rt-user-menu-icon" });
      const labelEl = el("span", { className: "rt-user-menu-label" });
      const stateEl = el("span", { className: "rt-user-menu-state" });
      const btn = el("button", { type: "button", className: "rt-user-menu-item", onClick }, iconEl, labelEl, stateEl);
      return { btn, iconEl, labelEl, stateEl };
    };
    const themeItem = menuItem(() => {
      RT.state.theme = RT.state.theme === "dark" ? "light" : "dark";
      RT.saveState();
      applyTheme();
      syncLabels();
    });
    const langItem = menuItem(() => {
      const order = ["ru", "en"];
      RT.state.lang = order[(order.indexOf(RT.state.lang) + 1) % order.length];
      RT.saveState();
      RT.applyLanguage();
    });
    const logoutItem = menuItem(() => {
      // The tracker logs out through a POST form (its own post2url helper), not a link.
      const form = el("form", { method: "POST", action: "login.php" },
        el("input", { type: "hidden", name: "logout", value: "1" }));
      document.body.appendChild(form);
      form.submit();
    });
    const classicItem = menuItem(() => setClassicMode(true));

    const navDefs = [
      { href: "index.php", icon: "🏠", key: "home", match: ["home"] },
      { href: "tracker.php", icon: "🔍", key: "tracker", match: ["tracker", "forum"] },
      { href: "bookmarks.php", icon: "⭐", key: "bookmarks", match: ["bookmarks"] },
      { href: "search.php?future_dls", icon: "🔖", key: "future", match: ["future"] },
      { href: "groupcp.php", icon: "👥", key: "groups", match: ["groups"] }
    ];

    navLinks = navDefs.map((def) => {
      const labelSpan = el("span");
      const node = el("a", { href: def.href, className: "rt-nav-item" }, labelSpan);
      return { node, labelSpan, key: def.key, match: def.match };
    });

    const savedTitleEl = el("div", { className: "rt-sidebar-title" });
    savedListEl = el("div", { className: "rt-sidebar-mini-list" });
    const recentTitleEl = el("div", { className: "rt-sidebar-title" });
    recentListEl = el("div", { className: "rt-sidebar-mini-list" });

    const pmBtn = user.pmUrl
      ? el("a", {
          href: user.pmUrl,
          className: "rt-btn rt-btn-sm",
          text: "✉"
        })
      : null;

    const displayNick = user.nick || "Guest";
    const initials = displayNick.trim().slice(0, 1).toUpperCase() || "?";
    let userMenu = null;
    let userButton;
    if (user.nick) {
      userMenu = el(
        "div",
        { className: "rt-user-menu rt-hidden" },
        el("div", { className: "rt-user-menu-head" },
          el("span", { className: "rt-user-avatar", text: initials }),
          el("div", { className: "rt-user-menu-id" },
            el("div", { className: "rt-user-menu-nick", text: displayNick }),
            user.profileUrl ? el("a", { className: "rt-user-menu-profile", href: user.profileUrl, text: RT.t("profileWord") }) : null
          )
        ),
        el("div", { className: "rt-user-menu-sep" }),
        themeItem.btn,
        langItem.btn,
        el("div", { className: "rt-user-menu-sep" }),
        classicItem.btn,
        user.canLogout ? logoutItem.btn : null
      );
      userButton = el(
        "button",
        { type: "button", className: "rt-user-trigger", title: displayNick, onClick: () => userMenu.classList.toggle("rt-hidden") },
        el("span", { className: "rt-user-avatar", text: initials }),
        el("span", { className: "rt-user-trigger-name", text: displayNick }),
        el("span", { className: "rt-user-caret", text: "▾" })
      );
    } else {
      userButton = el(
        "button",
        { type: "button", className: "rt-user-trigger is-guest", onClick: () => RT.navigate("index.php") },
        el("span", { className: "rt-user-trigger-name" })
      );
    }
    const userArea = el("div", { className: "rt-user-area" }, pmBtn, userButton, userMenu);
    document.addEventListener("click", (event) => {
      if (userMenu && !userArea.contains(event.target)) userMenu.classList.add("rt-hidden");
    });

    const sidebar = el(
      "aside",
      { className: "rt-sidebar" },
      (facetsEl = el("div", { id: "rt-sidebar-facets", className: "rt-sidebar-facets" })),
      el("div", { className: "rt-sidebar-section" }, savedTitleEl, savedListEl),
      el("div", { className: "rt-sidebar-section" }, recentTitleEl, recentListEl)
    );

    topSearchInput = el("input", {
      type: "text",
      onKeydown: (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          const q = topSearchInput.value.trim();
          if (typeof RT.views?.triggerTrackerSearch === "function") {
            RT.views.triggerTrackerSearch(q);
          } else {
            RT.navigate?.(q ? `tracker.php?rt_q=${encodeURIComponent(q)}` : "tracker.php", q ? { searchQuery: q } : {});
          }
        }
      }
    });
    topSearchInput.addEventListener("input", syncClearBtn);
    topSearchClear = el("button", {
      type: "button",
      className: "rt-topbar-clear rt-hidden",
      text: "×",
      onClick: () => {
        topSearchInput.value = "";
        syncClearBtn();
        if (typeof RT.views?.triggerTrackerSearch === "function") RT.views.triggerTrackerSearch("");
        topSearchInput.focus();
      }
    });

    const kbdBtn = el("button", {
      type: "button",
      className: "rt-kbd-btn",
      text: "Ctrl+K",
      onClick: () => RT.palette?.open?.()
    });

    breadcrumbsEl = el("div", { className: "rt-breadcrumbs" });

    const brand = el("a", { href: "index.php", className: "rt-top-brand" }, el("span", { text: "tracker." }), el("strong", { text: "studio" }));
    const topNav = el("nav", { className: "rt-top-nav" }, navLinks.map((n) => n.node));
    // Same-origin href on every mirror so the router opens the thread inside the SPA topic view.
    const supportLabel = el("span", { className: "rt-support-label" });
    const svgNS = "http://www.w3.org/2000/svg";
    const heartSvg = document.createElementNS(svgNS, "svg");
    heartSvg.setAttribute("viewBox", "0 0 24 24");
    heartSvg.setAttribute("class", "rt-support-heart");
    heartSvg.setAttribute("aria-hidden", "true");
    const heartPath = document.createElementNS(svgNS, "path");
    heartPath.setAttribute("d", "M12 21s-7.5-4.6-9.8-9.3C.7 8.5 2.4 5 5.8 5c2.1 0 3.4 1.1 4.2 2.4h4c.8-1.3 2.1-2.4 4.2-2.4 3.4 0 5.1 3.5 3.6 6.7C19.5 16.4 12 21 12 21z");
    heartSvg.appendChild(heartPath);
    const supportBtn = el(
      "a",
      {
        className: "rt-support-btn",
        href: `${location.origin}${RT.SUPPORT_TOPIC_PATH}`,
        title: RT.t("supportTitle"),
        "aria-label": RT.t("support")
      },
      el("span", { className: "rt-support-glow", "aria-hidden": "true" }),
      el(
        "span",
        { className: "rt-support-inner" },
        el(
          "span",
          { className: "rt-support-heartwrap", "aria-hidden": "true" },
          el("i", { className: "rt-support-float", text: "♥" }),
          el("i", { className: "rt-support-float", text: "♥" }),
          el("i", { className: "rt-support-float", text: "♥" }),
          heartSvg
        ),
        supportLabel,
        el("span", { className: "rt-support-shine", "aria-hidden": "true" })
      )
    );
    const topbar = el(
      "header",
      { className: "rt-topbar" },
      brand,
      topNav,
      supportBtn,
      el("div", { className: "rt-topbar-search" }, el("span", { text: "🔍" }), topSearchInput, topSearchClear, kbdBtn),
      userArea
    );

    progressEl = el("div", { className: "rt-progress-bar rt-hidden" });
    mainEl = el("main", { id: "rt-main", className: "rt-main" });

    appEl = el(
      "div",
      { id: "rt-app", className: "rt-app" },
      topbar,
      progressEl,
      el("div", { className: "rt-workspace" }, sidebar, el("div", { className: "rt-main-wrap" }, mainEl))
    );

    const returnBtn = el("button", {
      id: "rt-return-btn",
      type: "button",
      className: "rt-return-btn",
      text: "✨ Studio",
      onClick: () => setClassicMode(false)
    });

    document.body.prepend(appEl);
    document.body.appendChild(returnBtn);

    const syncLabels = () => {
      themeItem.iconEl.textContent = RT.state.theme === "dark" ? "🌙" : "☀️";
      themeItem.labelEl.textContent = RT.t("theme");
      themeItem.stateEl.textContent = RT.t(RT.state.theme === "dark" ? "themeDark" : "themeLight");
      langItem.iconEl.textContent = "🌐";
      langItem.labelEl.textContent = RT.t("language");
      langItem.stateEl.textContent = RT.state.lang.toUpperCase();
      classicItem.iconEl.textContent = "📄";
      classicItem.labelEl.textContent = RT.t("classicView");
      logoutItem.iconEl.textContent = "🚪";
      logoutItem.labelEl.textContent = RT.t("logoutWord");
      navLinks.forEach(({ labelSpan, key }) => {
        labelSpan.textContent = RT.t(key);
      });
      savedTitleEl.textContent = RT.t("savedFilters");
      recentTitleEl.textContent = RT.t("recentTopics");
      if (!user.nick) {
        userButton.title = RT.t("loginSubmit");
        userButton.querySelector(".rt-user-trigger-name").textContent = RT.t("loginSubmit");
      }
      topSearchInput.placeholder = RT.t("searchPlaceholder");
      topSearchClear.title = RT.state.lang === "en" ? "Clear search" : "Очистить поиск";
      topSearchClear.setAttribute("aria-label", topSearchClear.title);
      kbdBtn.title = RT.t("commandPalette");
      supportLabel.textContent = RT.t("support");
      supportBtn.title = RT.t("supportTitle");
      supportBtn.setAttribute("aria-label", RT.t("support"));
    };

    RT.onLangChange(syncLabels);
    syncLabels();
    renderSavedFilters();
    renderRecentTopics();
  };

  RT.shell = {
    mount,
    getSearchValue: () => topSearchInput?.value?.trim() || "",
    setSearchValue: (val) => {
      if (topSearchInput) {
        topSearchInput.value = val || "";
        syncClearBtn();
      }
    },
    getMainEl: () => mainEl,
    getFacetsEl: () => facetsEl,
    setLoading,
    setBreadcrumbs,
    setActiveNav,
    setClassicMode,
    renderSavedFilters,
    addSavedFilter,
    renderRecentTopics,
    addRecentTopic,
    applyTheme
  };
})();
