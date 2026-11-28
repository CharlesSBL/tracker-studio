(() => {
  "use strict";

  const RT = (window.RT = window.RT || {});
  const el = RT.el;

  // =========================================================
  // 4. Full Topic View (viewtopic.php)
  // =========================================================
  const renderTopic = (doc) => {
    const main = RT.shell.getMainEl();
    if (!main) return;
    main.innerHTML = "";

    const topic = RT.parser.parseTopicPage(doc);
    RT.shell.setBreadcrumbs([
      { text: RT.t("home"), url: "index.php" },
      ...(topic.breadcrumbs || []),
      { text: RT.cleanTitle(topic.title) || topic.title }
    ]);

    if (topic.topicId) {
      RT.visited.mark(topic.topicId);
      RT.shell.addRecentTopic({
        id: topic.topicId,
        title: RT.cleanTitle(topic.title) || topic.title,
        url: `viewtopic.php?t=${topic.topicId}`
      });
      RT.covers.saveTopicCover(topic.topicId, topic.coverUrl);
    }

    if (RT.drawer?.renderTopicInto) {
      RT.drawer.renderTopicInto(main, topic, doc);
      return;
    }

    // Fallback used before drawer.js was added in Step 6
    main.appendChild(
      el(
        "div",
        { className: "rt-topic-hero" },
        topic.coverUrl ? el("img", { src: topic.coverUrl, className: "rt-topic-cover", alt: topic.title }) : el("div", { className: "rt-topic-cover" }),
        el(
          "div",
          {},
          el("h1", { className: "rt-topic-title", text: topic.title }),
          el(
            "div",
            { className: "rt-topic-pills" },
            topic.stats.size && el("span", { className: "rt-pill", text: `${RT.t("size")}: ${topic.stats.size}` }),
            el("span", { className: "rt-pill is-seed", text: `▲ ${topic.stats.seeds || 0}` }),
            el("span", { className: "rt-pill is-leech", text: `▼ ${topic.stats.leechers || 0}` }),
            topic.stats.downloads && el("span", { className: "rt-pill", text: `⬇ ${topic.stats.downloads}` })
          ),
          el(
            "div",
            { className: "rt-topic-actions" },
            topic.actions.dlUrl && el("a", { href: topic.actions.dlUrl, className: "rt-btn rt-btn-primary", text: `⬇ ${RT.t("downloadTorrent")}` }),
            topic.actions.magnetUrl && el("a", { href: topic.actions.magnetUrl, className: "rt-btn", text: `🧲 ${RT.t("magnet")}` })
          )
        )
      )
    );
    if (topic.postBodyNode) {
      main.appendChild(el("div", { className: "rt-post-content" }, topic.postBodyNode));
    }
  };

  const renderGroups = (doc) => {
    const main = RT.shell.getMainEl();
    if (!main) return;
    main.innerHTML = "";
    const data = RT.parser.parseGroupsPage(doc);
    RT.shell.setBreadcrumbs([{ text: RT.t("home"), url: "index.php" }, { text: data.title }]);
    const filterInp = el("input", {
      type: "text", className: "rt-input rt-flex-1", placeholder: `${RT.t("search")}...`
    });
    const countEl = el("span", { style: "font-size:12px;color:var(--rt-text-muted);font-weight:600;" });
    const grid = el("div", { className: "rt-groups-grid" });
    const renderList = () => {
      const q = filterInp.value.trim().toLowerCase();
      const filtered = data.groups.filter((group) => !q || group.name.toLowerCase().includes(q));
      countEl.textContent = `${filtered.length} / ${data.groups.length}`;
      grid.replaceChildren(...filtered.map((group) => el(
        "a", { href: group.url, className: "rt-group-card" },
        el("span", { text: `👥 ${group.name}` }),
        el("span", { text: "→", style: "opacity:0.5;" })
      )));
    };
    filterInp.addEventListener("input", renderList);
    main.append(
      el("div", { className: "rt-toolbar" }, el("h1", { className: "rt-page-title", style: "margin:0;", text: data.title }), filterInp, countEl),
      grid
    );
    renderList();
  };

  RT.viewKit.renderTopic = renderTopic;
  RT.viewKit.renderGroups = renderGroups;

})();
