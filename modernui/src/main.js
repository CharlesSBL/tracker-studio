(() => {
  "use strict";

  const RT = (window.RT = window.RT || {});

  const renderFallbackView = (route, doc, url) => {
    const main = RT.shell.getMainEl();
    if (!main) return;
    main.innerHTML = "";

    let title = doc.title || route;
    let info = "";
    if (route === "home") {
      const data = RT.parser.parseHome(doc);
      RT.cache.homeCategories = data.categories;
      info = `Categories parsed: ${data.categories.length}, News: ${data.news.length}`;
    } else if (route === "tracker") {
      const data = RT.parser.parseTrackerPage(doc);
      if (data.forumGroups?.length) RT.cache.forumGroups = data.forumGroups;
      info = `Tracker items parsed: ${data.items.length}`;
    } else if (route === "forum") {
      const data = RT.parser.parseForumPage(doc);
      title = data.forumTitle || title;
      info = `Forum items parsed: ${data.items.length}`;
    } else if (route === "topic") {
      const data = RT.parser.parseTopicPage(doc);
      title = data.title || title;
      info = `Comments: ${data.comments.length}, Size: ${data.stats.size || "—"}`;
    }

    main.appendChild(
      RT.el(
        "div",
        { className: "rt-filter-panel" },
        RT.el("h2", { className: "rt-page-title", text: title }),
        RT.el("div", { text: `Route: ${route} | URL: ${url}` }),
        RT.el("div", { style: "color:var(--rt-text-muted);", text: info })
      )
    );
  };

  const renderRoute = (route, doc, url, opts = {}) => {
    document.documentElement.classList.toggle("rt-donate-route", route === "support");
    RT.shell.setActiveNav(route);
    RT.shell.setBreadcrumbs([{ text: RT.t("home"), url: "index.php" }]);

    // Update the global category cache used by the Ctrl+K palette
    if (route === "tracker") {
      const parsed = RT.parser.parseTrackerPage(doc);
      if (parsed.forumGroups?.length) RT.cache.forumGroups = parsed.forumGroups;
    } else if (route === "home") {
      const parsed = RT.parser.parseHome(doc);
      if (parsed.categories?.length) RT.cache.homeCategories = parsed.categories;
    }

    if (RT.views?.render) {
      RT.views.render(route, doc, url, opts);
    } else {
      renderFallbackView(route, doc, url);
    }
  };

  RT.navigate = async (targetUrl, opts = {}) => {
    const { push = true, searchQuery = null } = opts;
    let resolved;
    try {
      resolved = new URL(targetUrl, location.href);
    } catch (_) {
      location.href = targetUrl;
      return;
    }

    if (resolved.origin !== location.origin) {
      window.open(resolved.href, "_blank", "noopener,noreferrer");
      return;
    }

    const route = RT.parser.detectRoute(resolved.href);
    if (route === "classic") {
      location.href = resolved.href;
      return;
    }

    RT.covers.reset();
    RT.drawer?.close?.();
    RT.palette?.close?.();
    RT.shell.setLoading(true);

    let doc;
    try {
      const rtQuery = searchQuery ?? resolved.searchParams.get("rt_q");
      if (route === "tracker" && rtQuery) {
        const body = `max=1&nm=${RT.encodeWin1251(rtQuery)}`;
        doc = await RT.fetchDoc("tracker.php", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body
        });
      } else {
        doc = await RT.fetchDoc(route === "support" ? RT.SUPPORT_TOPIC_PATH : resolved.href);
      }
    } catch (err) {
      console.error("[RT] Navigation fetch failed:", err);
      if (route !== "support") {
        const main = RT.shell.getMainEl();
        main?.prepend(
          RT.el("div", {
            className: "rt-status-banner is-warn",
            text: `${err?.rateLimited ? RT.t("rateLimited") : RT.t("error")}: ${err?.message || "Unknown network error"}`
          })
        );
        RT.shell.setLoading(false);
        return;
      }
    }

    try {
      if (push) {
        window.history.pushState({ url: resolved.href }, "", resolved.href);
      }
      renderRoute(route, doc, resolved.href, opts);
      window.scrollTo({ top: 0, behavior: "instant" });
    } catch (err) {
      console.error("[RT] Navigation render failed:", err);
      const main = RT.shell.getMainEl();
      if (main) {
        main.prepend(
          RT.el("div", {
            className: "rt-status-banner is-warn",
            text: `${RT.t("error")}: ${err?.message || "Unknown render error"}`
          })
        );
      }
    } finally {
      RT.shell.setLoading(false);
    }
  };

  const handleLinkClick = (e) => {
    if (e.defaultPrevented) return;
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;

    const link = e.target.closest("a[href]");
    if (!link) return;
    if (link.target === "_blank" || link.hasAttribute("download")) return;

    const rawHref = link.getAttribute("href") || "";
    if (!rawHref || rawHref.startsWith("#") || /^javascript:/i.test(rawHref) || /^magnet:/i.test(rawHref)) return;
    if (/dl\.php/i.test(rawHref)) return;

    let url;
    try {
      url = new URL(link.href, location.href);
    } catch (_) {
      return;
    }
    if (url.origin !== location.origin) return;

    const route = RT.parser.detectRoute(url.href);
    if (route === "classic") return;

    e.preventDefault();
    RT.navigate(url.href);
  };

  const init = () => {
    const initialRoute = RT.parser.detectRoute(location.href);
    if (initialRoute === "classic") {
      // On pages like posting.php / privmsg.php we keep the classic view
      return;
    }

    document.documentElement.classList.add("rt-active");
    if (RT.state.classicMode) {
      document.documentElement.classList.add("rt-classic");
    }

    RT.shell.mount(document);
    RT.fx?.initAmbient?.();
    document.getElementById("rt-app")?.addEventListener("click", handleLinkClick);

    window.addEventListener("popstate", () => {
      RT.navigate(location.href, { push: false });
    });

    // Handle page refresh with the ?rt_q= parameter
    const initUrl = new URL(location.href);
    const rtQ = initUrl.searchParams.get("rt_q");
    if (initialRoute === "support" && (initUrl.searchParams.has("start") || initUrl.searchParams.has("p"))) {
      RT.navigate(initUrl.href, { push: false });
      return;
    }
    if (initialRoute === "tracker" && rtQ) {
      RT.navigate(initUrl.href, { push: false, searchQuery: rtQ });
      return;
    }

    renderRoute(initialRoute, document, location.href);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
