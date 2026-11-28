(() => {
  "use strict";

  const RT = (window.RT = window.RT || {});
  const el = RT.el;
  const { getCategoryIcon, openItem } = RT.viewKit;

  // =========================================================
  // 1. Home / Discovery View
  // =========================================================
  const renderHome = (doc) => {
    const main = RT.shell.getMainEl();
    if (!main) return;
    main.innerHTML = "";

    const data = RT.parser.parseHome(doc);
    RT.cache.homeCategories = data.categories;
    RT.shell.setBreadcrumbs([{ text: RT.t("home") }]);

    const filterInput = el("input", {
      type: "text",
      className: "rt-input rt-flex-1",
      placeholder: `${RT.t("search")}... (Linux, FLAC, 4K, Windows, Action)`
    });

    main.appendChild(
      el(
        "div",
        { className: "rt-toolbar" },
        el("h1", { className: "rt-page-title", style: "margin:0;", text: RT.t("home") }),
        filterInput
      )
    );

    // News bar
    if (data.news.length > 0) {
      const strip = el(
        "div",
        { className: "rt-news-strip" },
        data.news.slice(0, 8).map((n) =>
          el(
            "a",
            { href: n.url, className: "rt-news-pill" },
            el("span", { className: "rt-news-date", text: n.date }),
            el("span", { text: n.title })
          )
        )
      );
      main.appendChild(strip);
    }

    // Recently viewed (quick access)
    const recents = (RT.state.recentTopics || []).slice(0, 4);
    if (recents.length > 0) {
      main.appendChild(
        el(
          "div",
          { className: "rt-filter-panel" },
          el("div", { style: "font-weight:700;font-size:12px;color:var(--rt-text-muted);", text: `🕒 ${RT.t("recentTopics")}` }),
          el(
            "div",
            { className: "rt-filter-row" },
            recents.map((item) =>
              el("button", {
                type: "button",
                className: "rt-btn rt-btn-sm",
                text: item.title,
                onClick: () => openItem(item)
              })
            )
          )
        )
      );
    }

    const hubGrid = el("div", { className: "rt-hub-grid" });
    const hubEntries = [];

    data.categories.forEach((cat) => {
      const { icon, text: catTitle } = getCategoryIcon(cat.name, true);
      const forumNodes = [];

      const forumsContainer = el(
        "div",
        { className: "rt-hub-forums" },
        cat.forums.map((f) => {
          const { icon: fIcon, text: fName } = getCategoryIcon(f.name, false);
          const subLinks = f.subforums.map((sf) =>
            el("a", { href: sf.url, className: "rt-sub-chip", text: sf.name })
          );
          const block = el(
            "div",
            {},
            el("a", { href: f.url, className: "rt-hub-forum-link", text: `${fIcon} ${fName}` }),
            subLinks.length > 0 && el("div", { className: "rt-hub-subforums" }, subLinks)
          );
          forumNodes.push({
            el: block,
            text: `${f.name} ${f.subforums.map((s) => s.name).join(" ")}`.toLowerCase()
          });
          return block;
        })
      );

      const card = el(
        "section",
        { className: "rt-hub-card" },
        el("div", { className: "rt-hub-head" }, el("span", { text: `${icon} ${catTitle}` })),
        forumsContainer
      );
      hubGrid.appendChild(card);
      hubEntries.push({ card, catTitle: cat.name.toLowerCase(), forumNodes });
    });

    filterInput.addEventListener("input", () => {
      const q = filterInput.value.trim().toLowerCase();
      hubEntries.forEach((entry) => {
        const catMatch = Boolean(q) && entry.catTitle.includes(q);
        let anyForum = false;
        entry.forumNodes.forEach((fn) => {
          const ok = !q || catMatch || fn.text.includes(q);
          fn.el.style.display = ok ? "" : "none";
          if (ok) anyForum = true;
        });
        entry.card.style.display = !q || anyForum || catMatch ? "" : "none";
      });
    });

    main.appendChild(hubGrid);
  };

  RT.viewKit.renderHome = renderHome;

})();
