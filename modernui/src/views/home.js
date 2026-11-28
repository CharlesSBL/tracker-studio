(() => {
  "use strict";

  const RT = (window.RT = window.RT || {});
  const el = RT.el;
  const { getCategoryIcon, openItem } = RT.viewKit;

  // =========================================================
  // 1. Home / Discovery View
  // =========================================================
  const buildLoginCard = () => {
    const userInput = el("input", {
      type: "text", className: "rt-login-input", name: "login_username",
      placeholder: RT.t("loginUser"), autocomplete: "username"
    });
    const passInput = el("input", {
      type: "password", className: "rt-login-input", name: "login_password",
      placeholder: RT.t("loginPass"), autocomplete: "current-password"
    });
    const submitBtn = el("button", { type: "submit", className: "rt-login-submit", text: RT.t("loginSubmit") });
    const errorEl = el("div", { className: "rt-login-error", hidden: true });
    const form = el("form", { className: "rt-login-form" }, userInput, passInput, submitBtn);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const username = userInput.value.trim();
      const password = passInput.value;
      if (!username || !password) return;
      submitBtn.disabled = true;
      submitBtn.textContent = RT.t("loginLoading");
      errorEl.hidden = true;
      const fail = () => {
        errorEl.textContent = RT.t("loginError");
        errorEl.hidden = false;
      };
      try {
        if (await RT.login(username, password) === "ok") {
          location.reload();
          return;
        }
        fail();
      } catch (_) {
        fail();
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = RT.t("loginSubmit");
      }
    });
    return el(
      "section",
      { className: "rt-login-card" },
      el("div", { className: "rt-login-head" },
        el("h2", { className: "rt-login-title", text: RT.t("loginTitle") }),
        el("div", { className: "rt-login-links" },
          el("a", { href: "profile.php?mode=register", rel: "nofollow", text: RT.t("loginRegister") }),
          el("span", { text: "·" }),
          el("a", { href: "otp.php", rel: "nofollow", text: RT.t("loginForgot") })
        )
      ),
      form,
      errorEl
    );
  };

  const renderHome = (doc) => {
    const main = RT.shell.getMainEl();
    if (!main) return;
    main.innerHTML = "";

    const data = RT.parser.parseHome(doc);
    RT.cache.homeCategories = data.categories;
    RT.shell.setBreadcrumbs([{ text: RT.t("home") }]);

    if (!RT.parser.parseUser(doc).nick) main.appendChild(buildLoginCard());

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
