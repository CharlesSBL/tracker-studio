(() => {
  "use strict";

  const RT = (window.RT = window.RT || {});
  const el = RT.el;
  const { LAST_TRACKER_CACHE_KEY, TRACKER_CACHE_MAX_AGE, hasActiveTrackerFilters, getCategoryIcon, createTopicCard, createTopicRow } = RT.viewKit;

  // =========================================================
  // 3. Catalog View (tracker.php & viewforum.php)
  // =========================================================
  const renderCatalog = (route, doc, currentUrl, opts = {}) => {
    const main = RT.shell.getMainEl();
    if (!main) return;
    main.innerHTML = "";

    const isTracker = route === "tracker";
    const parsePage = (pageDoc) => isTracker
      ? RT.parser.parseTrackerPage(pageDoc)
      : route === "bookmarks"
      ? RT.parser.parseBookmarksPage(pageDoc)
      : route === "future"
      ? RT.parser.parseFuturePage(pageDoc)
      : RT.parser.parseForumPage(pageDoc);
    const parsed = parsePage(doc);
    if (isTracker && parsed.forumGroups?.length) {
      RT.cache.forumGroups = parsed.forumGroups;
    }

    if (isTracker) {
      RT.shell.setBreadcrumbs([{ text: RT.t("home"), url: "index.php" }, { text: RT.t("tracker") }]);
    } else {
      RT.shell.setBreadcrumbs([
        { text: RT.t("home"), url: "index.php" },
        ...(parsed.breadcrumbs || []),
        { text: parsed.forumTitle || parsed.title || "Forum" }
      ]);
    }

    let items = parsed.items.map((it, idx) => ({ ...it, _origIdx: idx }));
    let nextPageUrl = parsed.nextPageUrl || "";
    let hidePinned = false;
    let statusBannerEl = el("div", { className: "rt-status-banner rt-hidden" });

    if (parsed.warnMsg && !/один подраздел/i.test(parsed.warnMsg)) {
      statusBannerEl.textContent = parsed.warnMsg;
      statusBannerEl.classList.remove("rt-hidden");
      statusBannerEl.classList.add("is-warn");
    }

    // Search filter panel (for tracker.php)
    const selectedForumIds = new Set();
    let trackerFiltersSnapshot = null;
    let saveTrackerResults = () => {};
    let filterItemsByTrackerTime = (rawItems) => rawItems;
    let trackerSearchBtn = null;
    let trackerSortSel = null;
    let trackerChips = null;
    if (isTracker) {
      const formGroups = parsed.forumGroups?.length ? parsed.forumGroups : (RT.cache.forumGroups || []);
      const urlObj = new URL(currentUrl || location.href, location.href);
      const hasUrlPreset = urlObj.searchParams.has("f") || urlObj.searchParams.has("rt_q") || urlObj.searchParams.has("nm");
      const savedTf = !hasUrlPreset ? RT.state.trackerFilters : null;
      let trackerCacheRestored = false;
      const initialNm = urlObj.searchParams.get("rt_q") || urlObj.searchParams.get("nm") || savedTf?.nm || doc.querySelector("#title-search")?.value || "";
      RT.shell.setSearchValue?.(initialNm);
      if (savedTf?.forumIds?.length) {
        savedTf.forumIds.forEach((id) => selectedForumIds.add(String(id)));
      } else {
        formGroups.forEach((g) => g.options.forEach((o) => { if (o.selected && o.id !== "-1") selectedForumIds.add(o.id); }));
      }

      const authorInp = el("input", {
        type: "text",
        className: "rt-input",
        style: "width:140px;",
        value: savedTf?.pn ?? (doc.querySelector('#tr-form input[name="pn"]')?.value || ""),
        placeholder: RT.state.lang === "en" ? "Author nickname..." : "Ник автора..."
      });

      const sortOpts = Array.from(doc.querySelectorAll("#o option"));
      const sortSel = el(
        "select",
        { className: "rt-select" },
        (sortOpts.length
          ? sortOpts.map((o) => ({ value: o.value, text: o.textContent.trim(), selected: o.selected }))
          : [
              { value: "1", text: RT.t("date"), selected: true },
              { value: "2", text: "Title" },
              { value: "4", text: RT.t("downloads") },
              { value: "10", text: RT.t("seeds") },
              { value: "11", text: RT.t("leechers") },
              { value: "7", text: RT.t("size") }
            ]
        ).map((o) => el("option", { value: o.value, selected: savedTf?.sort ? o.value === savedTf.sort : o.selected, text: o.text }))
      );
      trackerSortSel = sortSel;

      const timeOpts = Array.from(doc.querySelectorAll("#tm option"));
      const timeSel = el(
        "select",
        { className: "rt-select", title: "Time period" },
        (timeOpts.length
          ? timeOpts.map((o) => ({ value: o.value, text: o.textContent.replace(/\u00a0/g, "").trim(), selected: o.selected }))
          : [
              { value: "-1", text: "За все время", selected: true },
              { value: "1", text: "За последний день" },
              { value: "3", text: "За последние 3 дня" },
              { value: "7", text: "За последнюю неделю" },
              { value: "14", text: "За последние 2 недели" },
              { value: "30", text: "За последний месяц" }
            ]
        ).map((o) => el("option", { value: o.value, selected: savedTf?.tm != null ? o.value === String(savedTf.tm) : o.selected, text: o.text }))
      );

      const periodButtons = el("div", { className: "rt-period-segments" });
      const availableTimes = new Set(Array.from(timeSel.options, (option) => option.value));
      const periodChoices = [
        availableTimes.has("-1") && { value: "-1", text: "Всё время" },
        availableTimes.has("1") && { value: "1", text: "День" },
        availableTimes.has("7") && { value: "7", text: "Неделя" },
        (availableTimes.has("30") || availableTimes.has("14")) && { value: availableTimes.has("30") ? "30" : "14", text: "Месяц" }
      ].filter(Boolean);
      if (periodChoices.length < 3) {
        Array.from(timeSel.options)
          .filter((option) => option.value !== "-1")
          .slice(-2)
          .forEach((option, index) => {
            if (!periodChoices.some((choice) => choice.value === option.value)) {
              periodChoices.push({ value: option.value, text: index === 0 ? "Неделя" : "Месяц" });
            }
          });
      }
      periodButtons.style.gridTemplateColumns = `repeat(${Math.max(1, periodChoices.length)}, minmax(0, 1fr))`;
      const syncPeriod = () => periodButtons.querySelectorAll("button").forEach((button) => button.classList.toggle("is-active", button.dataset.value === timeSel.value));
      periodChoices.forEach((choice) => periodButtons.appendChild(el("button", {
        type: "button", className: "rt-period-option", dataset: { value: choice.value }, text: choice.text,
        onClick: () => { timeSel.value = choice.value; syncPeriod(); }
      })));
      syncPeriod();

      let onlyOpen = savedTf?.onlyOpen ?? Boolean(doc.querySelector('#tr-form input[name="oop"]')?.checked);
      const oopBtn = el("button", {
        type: "button",
        className: `rt-ios-switch${onlyOpen ? " is-active" : ""}`,
        text: "Только открытые",
        onClick: () => { onlyOpen = !onlyOpen; oopBtn.classList.toggle("is-active", onlyOpen); }
      });

      let onlyNew = savedTf?.onlyNew ?? Boolean(doc.querySelector('#tr-form input[name="new"]')?.checked);
      const newBtn = el("button", {
        type: "button",
        className: `rt-ios-switch${onlyNew ? " is-active" : ""}`,
        text: "Только новое",
        onClick: () => { onlyNew = !onlyNew; newBtn.classList.toggle("is-active", onlyNew); }
      });

      // Forum tree (category picker)
      const catBtn = el("button", { type: "button", className: "rt-btn rt-btn-sm" });
      const catSearch = el("input", { type: "text", className: "rt-input rt-flex-1", placeholder: `${RT.t("search")}...` });
      const catClear = el("button", { type: "button", className: "rt-btn rt-btn-sm", text: "Reset" });
      const catDone = el("button", {
        type: "button",
        className: "rt-btn rt-btn-sm rt-btn-primary",
        text: "✓ Готово",
        onClick: () => setCatPopoverOpen(false)
      });
      const catList = el("div", { className: "rt-cat-list" });
      const catPopover = el("div", { className: "rt-cat-popover rt-hidden" }, el("div", { className: "rt-cat-popover-head" }, catSearch, catClear, catDone), catList);
      const catWrap = el("div", { className: "rt-cat-wrap" }, catBtn, catPopover);
      const catChipsWrap = el("div", { className: "rt-cat-chips rt-hidden" });
      trackerChips = catChipsWrap;
      // Declared before syncCatBtn: saved filters can invoke it before quickCats is built.
      let quickCats = null;
      let activeSidebarGroup = null;
      let renderQuickCats = () => {};

      const syncCatBtn = () => {
        catBtn.textContent = selectedForumIds.size > 0 ? `📁 (${selectedForumIds.size}) ▾` : "📁 All ▾";
        catChipsWrap.innerHTML = "";
        if (selectedForumIds.size === 0) {
          catChipsWrap.classList.add("rt-hidden");
          return;
        }
        catChipsWrap.classList.remove("rt-hidden");

        const entries = Array.from(selectedForumIds);
        entries.slice(0, 8).forEach((fid) => {
          const match = catCheckboxes.find((c) => c.opt.id === fid);
          const rawName = match ? match.opt.name.replace(/^\|-\s*/, "").trim() : `#${fid}`;
          const { icon, text: cleanName } = getCategoryIcon(rawName, false);
          const removeBtn = el("button", {
            type: "button",
            text: "×",
            onClick: () => {
              selectedForumIds.delete(fid);
              if (match) match.cb.checked = false;
              const quickCheckbox = quickCats?.querySelector(`input[data-forum-id="${fid}"]`);
              if (quickCheckbox) quickCheckbox.checked = false;
              syncCatBtn();
              renderQuickCats();
            }
          });
          catChipsWrap.appendChild(
            el("span", { className: "rt-chip rt-chip-removable", title: cleanName }, el("span", { text: `${icon} ${cleanName}` }), removeBtn)
          );
        });

        if (entries.length > 8) {
          catChipsWrap.appendChild(el("span", { className: "rt-chip", text: `+${entries.length - 8}` }));
        }
      };

      const catCheckboxes = [];
      formGroups.forEach((grp) => {
        const { icon: gIcon, text: gTitle } = getCategoryIcon(grp.label, true);
        const grpEl = el("div", { className: "rt-cat-group is-collapsed" });
        const grpBody = el("div", { className: "rt-cat-group-body" });
        const grpToggle = el(
          "button",
          { type: "button", className: "rt-cat-group-toggle", onClick: () => grpEl.classList.toggle("is-collapsed") },
          el("span", { text: `${gIcon} ${gTitle}` })
        );

        let curChildren = null;
        let hasChecked = false;
        grp.options.forEach((opt) => {
          if (opt.id === "-1") return;
          const isChecked = selectedForumIds.has(opt.id);
          if (isChecked) hasChecked = true;
          const { icon: oIcon, text: oTitle } = getCategoryIcon(opt.name.replace(/^\|-\s*/, ""), false);
          const cb = el("input", {
            type: "checkbox",
            checked: isChecked,
            onChange: () => {
              if (cb.checked) selectedForumIds.add(opt.id);
              else selectedForumIds.delete(opt.id);
              const quickCheckbox = quickCats?.querySelector(`input[data-forum-id="${opt.id}"]`);
              if (quickCheckbox) quickCheckbox.checked = cb.checked;
              syncCatBtn();
              renderQuickCats();
            }
          });
          const itemEl = el(
            "label",
            { className: `rt-cat-item${opt.isRoot || !opt.name.startsWith("|-") ? " rt-cat-root" : ""}`, title: oTitle },
            cb,
            el("span", { className: "rt-cat-icon", text: oIcon }),
            el("span", { text: oTitle })
          );
          catCheckboxes.push({ cb, opt, itemEl, grpEl, text: oTitle.toLowerCase() });

          if (opt.isRoot || !opt.name.startsWith("|-")) {
            const nodeEl = el("div", { className: "rt-cat-node is-collapsed" });
            const toggleBtn = el("button", {
              type: "button",
              className: "rt-cat-node-toggle",
              text: "▸",
              onClick: (e) => {
                e.stopPropagation();
                nodeEl.classList.toggle("is-collapsed");
              }
            });
            curChildren = el("div", { className: "rt-cat-children" });
            nodeEl.append(el("div", { className: "rt-cat-node-row" }, toggleBtn, itemEl), curChildren);
            grpBody.appendChild(nodeEl);
            if (isChecked) nodeEl.classList.remove("is-collapsed");
            catCheckboxes[catCheckboxes.length - 1].nodeEl = nodeEl;
            catCheckboxes[catCheckboxes.length - 1].toggleBtn = toggleBtn;
          } else if (curChildren) {
            curChildren.appendChild(itemEl);
            if (isChecked) curChildren.closest(".rt-cat-node")?.classList.remove("is-collapsed");
          } else {
            grpBody.appendChild(itemEl);
          }
        });

        if (hasChecked) grpEl.classList.remove("is-collapsed");
        grpEl.append(grpToggle, grpBody);
        catList.appendChild(grpEl);
      });

      catSearch.addEventListener("input", () => {
        const q = catSearch.value.trim().toLowerCase();
        catCheckboxes.forEach((c) => {
          const match = !q || c.text.includes(q);
          c.itemEl.style.display = match ? "" : "none";
          if (q && match) {
            c.grpEl.classList.remove("is-collapsed");
            c.nodeEl?.classList.remove("is-collapsed");
            c.itemEl.closest(".rt-cat-node")?.classList.remove("is-collapsed");
          }
        });
      });
      catClear.addEventListener("click", () => {
        selectedForumIds.clear();
        activeSidebarGroup = null;
        catCheckboxes.forEach((c) => (c.cb.checked = false));
        quickCats?.querySelectorAll('input[type="checkbox"]').forEach((cb) => { cb.checked = false; });
        syncCatBtn();
        renderQuickCats();
      });
      const setCatPopoverOpen = (isOpen) => {
        catPopover.classList.toggle("rt-hidden", !isOpen);
        document.getElementById("rt-app")?.classList.toggle("rt-cat-open", isOpen);
        if (isOpen) {
          catPopover.classList.add("is-portaled");
          if (catPopover.parentElement !== document.body) document.body.appendChild(catPopover);
        } else {
          catPopover.classList.remove("is-portaled");
          if (catPopover.parentElement !== catWrap) catWrap.appendChild(catPopover);
        }
        if (isOpen) catSearch.focus();
      };
      catBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        setCatPopoverOpen(catPopover.classList.contains("rt-hidden"));
      });
      document.addEventListener("click", (e) => {
        if (!catWrap.contains(e.target) && !catPopover.contains(e.target)) setCatPopoverOpen(false);
      });
      const sidebarGroups = formGroups.map((group) => {
        const nodes = [];
        let currentNode = null;
        group.options.forEach((option) => {
          if (option.id === "-1") return;
          const entry = catCheckboxes.find((candidate) => candidate.opt === option);
          if (!entry) return;
          if (option.isRoot || !option.name.startsWith("|-")) {
            currentNode = { rootOpt: option, rootEntry: entry, children: [] };
            nodes.push(currentNode);
          } else if (currentNode) {
            currentNode.children.push({ opt: option, entry });
          }
        });
        return { label: group.label, nodes };
      }).filter((group) => group.nodes.length);

      const makeSidebarCatItem = (entry) => {
        const { icon, text: label } = getCategoryIcon(entry.opt.name.replace(/^\|-\s*/, "").trim(), false);
        const checkbox = el("input", {
          type: "checkbox",
          dataset: { forumId: entry.opt.id },
          checked: selectedForumIds.has(entry.opt.id),
          onChange: () => {
            if (checkbox.checked) selectedForumIds.add(entry.opt.id);
            else selectedForumIds.delete(entry.opt.id);
            entry.cb.checked = checkbox.checked;
            syncCatBtn();
            renderQuickCats();
          }
        });
        return el("label", {
          className: `rt-sidebar-cat-item${checkbox.checked ? " is-checked" : ""}`,
          title: label
        }, checkbox, el("span", { text: `${icon} ${label}` }));
      };

      const renderSidebarNode = (node) => {
        const children = el("div", { className: "rt-sidebar-cat-children" },
          node.children.map(({ entry }) => makeSidebarCatItem(entry))
        );
        const toggle = el("button", {
          type: "button",
          className: "rt-sidebar-cat-node-toggle",
          text: "⌄",
          title: "Показать/скрыть подразделы",
          onClick: (event) => {
            event.stopPropagation();
            children.classList.toggle("is-collapsed");
            toggle.textContent = children.classList.contains("is-collapsed") ? "›" : "⌄";
          }
        });
        return el("div", { className: "rt-sidebar-cat-node" },
          el("div", { className: "rt-sidebar-cat-root-row" }, makeSidebarCatItem(node.rootEntry), toggle),
          children
        );
      };

      renderQuickCats = () => {
        if (!quickCats) return;
        quickCats.replaceChildren();
        if (selectedForumIds.size > 0) {
          sidebarGroups.forEach((group) => {
            const activeNodes = group.nodes.filter((node) =>
              selectedForumIds.has(node.rootOpt.id) || node.children.some(({ opt }) => selectedForumIds.has(opt.id))
            );
            activeNodes.forEach((node) => quickCats.appendChild(renderSidebarNode(node)));
          });
          return;
        }

        if (activeSidebarGroup === null) {
          sidebarGroups.forEach((group) => {
            const { icon, text: label } = getCategoryIcon(group.label, true);
            quickCats.appendChild(el("button", {
              type: "button",
              className: "rt-sidebar-cat-group-btn",
              onClick: () => { activeSidebarGroup = group.label; renderQuickCats(); }
            }, el("span", { text: `${icon} ${label}` }), el("span", { text: "›" })));
          });
          return;
        }

        const group = sidebarGroups.find((candidate) => candidate.label === activeSidebarGroup);
        quickCats.appendChild(el("button", {
          type: "button",
          className: "rt-sidebar-cat-group-btn rt-sidebar-cat-back",
          text: "← Все категории",
          onClick: () => { activeSidebarGroup = null; renderQuickCats(); }
        }));
        group?.nodes.forEach((node) => quickCats.appendChild(renderSidebarNode(node)));
      };

      quickCats = el("div", { className: "rt-sidebar-cat-tree" });
      renderQuickCats();
      syncCatBtn();
      const allCategoriesBtn = el("button", {
        type: "button", className: "rt-all-categories", text: "Все разделы…",
        onClick: (event) => { event.stopPropagation(); setCatPopoverOpen(true); }
      });

      // Expand root categories (root_forum) into subforums for multi-forum sort
      const expandIds = () => {
        const out = [];
        const seen = new Set();
        formGroups.forEach((grp) => {
          grp.options.forEach((opt, idx) => {
            if (!selectedForumIds.has(opt.id)) return;
            if (opt.isRoot) {
              const kids = [];
              for (let j = idx + 1; j < grp.options.length; j++) {
                const sub = grp.options[j];
                if (sub.isRoot) break;
                if (sub.id !== "-1") kids.push(sub.id);
              }
              if (kids.length > 0) {
                kids.forEach((k) => { if (!seen.has(k)) { seen.add(k); out.push(k); } });
                return;
              }
            }
            if (!seen.has(opt.id)) { seen.add(opt.id); out.push(opt.id); }
          });
        });
        return out;
      };

      const saveCurrentFilters = () => {
        trackerFiltersSnapshot();
      };

      saveTrackerResults = () => {
        try {
          const filters = RT.state.trackerFilters;
          sessionStorage.setItem(LAST_TRACKER_CACHE_KEY, JSON.stringify({
            signature: JSON.stringify(filters),
            items,
            nextPageUrl,
            statusText: statusBannerEl.classList.contains("rt-hidden") ? "" : statusBannerEl.textContent,
            statusClass: statusBannerEl.classList.contains("is-warn") ? "is-warn" : "",
            savedAt: Date.now()
          }));
        } catch (_) { /* sessionStorage may be unavailable or full */ }
      };

      trackerFiltersSnapshot = () => {
        const snapshot = {
          nm: RT.shell.getSearchValue?.() || "",
          pn: authorInp.value.trim(),
          forumIds: Array.from(selectedForumIds),
          sort: sortSel.value,
          dirAsc: false,
          tm: timeSel.value,
          onlyOpen,
          onlyNew
        };
        RT.state.trackerFilters = snapshot;
        RT.saveState();
        return snapshot;
      };

      filterItemsByTrackerTime = (rawItems) => {
        const tmDays = Number(timeSel.value);
        if (!(RT.shell.getSearchValue?.() || "") || !(tmDays > 0)) return rawItems;
        const cutoffTs = Date.now() - tmDays * 86400000;
        return rawItems.filter((it) => !cutoffTs || !it.dateTs || it.dateTs >= cutoffTs);
      };

      const submitSearch = async () => {
        saveCurrentFilters();
        setCatPopoverOpen(false);
        const expanded = expandIds();
        const sortVal = sortSel.value;
        const sortTxt = sortSel.selectedOptions[0]?.textContent || "";
        const isRestricted = sortVal === "4" || /скачиван|download/i.test(sortTxt) || sortVal === "2" || /назван|title/i.test(sortTxt);

        const basePairs = [
          ["max", "1"],
          ["nm", RT.shell.getSearchValue?.() || ""],
          ["pn", authorInp.value.trim()],
          ["o", sortVal],
          ["s", "2"]
        ];
        if (timeSel.value !== "-1" && !(RT.shell.getSearchValue?.() || "")) basePairs.push(["tm", timeSel.value]);
        if (onlyOpen) basePairs.push(["oop", "1"]);
        if (onlyNew) basePairs.push(["new", "1"]);

        // Multi-forum sort in the background (2..40 forums)
        if (expanded.length > 1 && isRestricted) {
          if (expanded.length > 40) {
            statusBannerEl.textContent = "⚠️ Max 40 categories for merged downloads/title sort";
            statusBannerEl.className = "rt-status-banner is-warn";
            return;
          }

          RT.shell.setLoading(true);
          statusBannerEl.className = "rt-status-banner";
          let done = 0;
          let skipped = 0;
          const attempts = new Map();
          const byId = new Map();
          const queue = [...expanded];

          const worker = async () => {
            while (queue.length > 0) {
              const fid = queue.shift();
              const body = [...basePairs, ["f[]", fid]].map(([k, v]) => `${RT.encodeWin1251(k)}=${RT.encodeWin1251(v)}`).join("&");
              try {
                const d = await RT.fetchDoc(`tracker.php?f=${encodeURIComponent(fid)}`, {
                  method: "POST",
                  headers: { "Content-Type": "application/x-www-form-urlencoded" },
                  body
                });
                RT.parser.parseTrackerPage(d).items.forEach((it) => {
                  if (it.id && !byId.has(it.id)) byId.set(it.id, it);
                });
              } catch (err) {
                // 429/503 means the server signals we are requesting too fast: retry with growing delay.
                const tries = attempts.get(fid) || 0;
                if (err?.rateLimited && tries < 2) {
                  attempts.set(fid, tries + 1);
                  queue.unshift(fid);
                  await new Promise((r) => setTimeout(r, 4000 * (tries + 1)));
                  continue;
                }
                skipped++;
              }
              done++;
              statusBannerEl.textContent = `${RT.t("loading")} (${done}/${expanded.length})`;
              if (queue.length > 0) await new Promise((r) => setTimeout(r, 180));
            }
          };

          await Promise.all([worker(), worker()]);
          RT.shell.setLoading(false);

          const isTitleSort = sortVal === "2" || /назван|title/i.test(sortTxt);
          items = filterItemsByTrackerTime(Array.from(byId.values()))
            .sort((a, b) => {
              if (isTitleSort) return b.title.localeCompare(a.title);
              return b.downloads - a.downloads;
            })
            .slice(0, 500)
            .map((it, idx) => ({ ...it, _origIdx: idx }));

          nextPageUrl = "";
          statusBannerEl.textContent = skipped
            ? `✓ ${items.length} (${expanded.length} ${RT.t("categoriesWord")}) · ${RT.t("skippedForums", skipped)}`
            : `✓ ${items.length} (${expanded.length} ${RT.t("categoriesWord")})`;
          statusBannerEl.classList.toggle("is-warn", skipped > 0);
          renderResults();
          saveTrackerResults();
          return;
        }

        // Standard single or general POST to tracker.php
        RT.shell.setLoading(true);
        try {
          const allPairs = [...basePairs];
          if (expanded.length === 0) allPairs.push(["f[]", "-1"]);
          else expanded.forEach((fid) => allPairs.push(["f[]", fid]));
          const body = allPairs.map(([k, v]) => `${RT.encodeWin1251(k)}=${RT.encodeWin1251(v)}`).join("&");
          const nextDoc = await RT.fetchDoc("tracker.php", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body
          });
          const nextParsed = RT.parser.parseTrackerPage(nextDoc);
          RT.covers.reset();
          items = filterItemsByTrackerTime(nextParsed.items).map((it, idx) => ({ ...it, _origIdx: idx }));
          nextPageUrl = nextParsed.nextPageUrl || "";
          if (nextParsed.warnMsg && !/один подраздел/i.test(nextParsed.warnMsg)) {
            statusBannerEl.textContent = nextParsed.warnMsg;
            statusBannerEl.className = "rt-status-banner is-warn";
          } else {
            statusBannerEl.className = "rt-status-banner rt-hidden";
          }
          renderResults();
          saveTrackerResults();
        } finally {
          RT.shell.setLoading(false);
        }
      };

      RT.views.triggerTrackerSearch = (q) => {
        RT.shell.setSearchValue?.(q);
        submitSearch();
      };

      trackerSearchBtn = el("button", { type: "button", className: "rt-btn rt-btn-primary", text: "Найти", onClick: submitSearch });
      const resetBtn = el("button", {
        type: "button",
        className: "rt-reset-facets",
        text: "↺ Сбросить",
        onClick: () => {
          RT.shell.setSearchValue?.("");
          authorInp.value = "";
          selectedForumIds.clear();
          activeSidebarGroup = null;
          catCheckboxes.forEach(({ cb }) => { cb.checked = false; });
          quickCats.querySelectorAll('input[type="checkbox"]').forEach((cb) => { cb.checked = false; });
          timeSel.value = "-1";
          syncPeriod();
          onlyOpen = false;
          onlyNew = false;
          oopBtn.classList.remove("is-active");
          newBtn.classList.remove("is-active");
          RT.state.trackerFilters = null;
          RT.saveState();
          try { sessionStorage.removeItem(LAST_TRACKER_CACHE_KEY); } catch (_) { /* sessionStorage may be unavailable */ }
          syncCatBtn();
          renderQuickCats();
        }
      });
      authorInp.addEventListener("keydown", (e) => { if (e.key === "Enter") submitSearch(); });

      const facets = RT.shell.getFacetsEl?.();
      if (facets) facets.replaceChildren(
        el("div", { className: "rt-facet-section" },
          el("div", { className: "rt-facet-heading", text: "АВТОР" }),
          authorInp
        ),
        el("div", { className: "rt-facet-section" },
          el("div", { className: "rt-facet-heading", text: "КАТЕГОРИИ" }),
          quickCats,
          allCategoriesBtn,
          catWrap
        ),
        el("div", { className: "rt-facet-section" },
          el("div", { className: "rt-facet-heading", text: "ПЕРИОД" }),
          periodButtons,
          timeSel
        ),
        el("div", { className: "rt-facet-section" },
          el("div", { className: "rt-facet-heading", text: "ПОКАЗЫВАТЬ" }),
          oopBtn,
          newBtn
        ),
        resetBtn
      );
      if (hasActiveTrackerFilters(savedTf)) {
        if (!opts?.autoSubmitTracker) {
          try {
            const cached = JSON.parse(sessionStorage.getItem(LAST_TRACKER_CACHE_KEY) || "null");
            const signature = JSON.stringify(savedTf);
            const cacheAge = Date.now() - Number(cached?.savedAt || 0);
            if (
              cached?.signature === signature &&
              Array.isArray(cached.items) &&
              cacheAge >= 0 && cacheAge < TRACKER_CACHE_MAX_AGE
            ) {
              items = cached.items.map((it, idx) => ({ ...it, _origIdx: Number.isInteger(it._origIdx) ? it._origIdx : idx }));
              nextPageUrl = cached.nextPageUrl || "";
              statusBannerEl.textContent = cached.statusText || "";
              statusBannerEl.className = `rt-status-banner${cached.statusClass === "is-warn" ? " is-warn" : ""}${cached.statusText ? "" : " rt-hidden"}`;
              trackerCacheRestored = true;
            }
          } catch (_) { /* ignore malformed or unavailable session cache */ }
        }
        if (!trackerCacheRestored) setTimeout(submitSearch, 0);
      }
    } else {
      // Header of a forum or a saved topic list.
      main.appendChild(
        el(
          "div",
          { className: "rt-toolbar", style: "justify-content:space-between;" },
          el("h1", { className: "rt-page-title", style: "margin:0;", text: parsed.forumTitle || parsed.title || "Forum" }),
          parsed.newTopicUrl && el("a", { href: parsed.newTopicUrl, className: "rt-btn rt-btn-primary", text: "+ New Topic" })
        )
      );
    }

    // Toolbar above the results (live filter, local sorting, grid/list, save filter)
    const liveFilterPlaceholder = RT.state.lang === "en"
      ? "⚡ Filter loaded results (e.g. GOG, 1080p, Portable)..."
      : "⚡ Фильтр в результатах (напр. GOG, 1080p, Portable)...";
    const liveInp = el("input", { type: "text", className: "rt-input", placeholder: isTracker ? liveFilterPlaceholder : `${RT.t("search")}...` });
    let liveSortAsc = false;
    const liveSort = el(
      "select",
      { className: "rt-select" },
      el("option", { value: "default", text: "↕ Default" }),
      el("option", { value: "title", text: "🔤 Title" }),
      el("option", { value: "downloads", text: `⬇ ${RT.t("downloads")}` }),
      el("option", { value: "seeds", text: `▲ ${RT.t("seeds")}` }),
      el("option", { value: "leechers", text: `▼ ${RT.t("leechers")}` }),
      el("option", { value: "size", text: `💾 ${RT.t("size")}` }),
      el("option", { value: "date", text: `🕒 ${RT.t("date")}` })
    );

    const hasPinned = items.some((i) => i.isPinned);
    const pinnedBtn = hasPinned
      ? el("button", {
          type: "button",
          className: "rt-btn rt-btn-sm",
          text: `📌 ${RT.t("pinned")}`,
          onClick: () => {
            hidePinned = !hidePinned;
            pinnedBtn.classList.toggle("is-active", hidePinned);
            renderResults();
          }
        })
      : null;

    const gridBtn = el("button", { type: "button", className: `rt-btn rt-btn-sm${RT.state.viewMode === "grid" ? " is-active" : ""}`, text: `⊞ ${RT.t("grid")}` });
    const listBtn = el("button", { type: "button", className: `rt-btn rt-btn-sm${RT.state.viewMode === "list" ? " is-active" : ""}`, text: `☰ ${RT.t("list")}` });
    const colsSel = el(
      "select",
      {
        className: "rt-select",
        title: "Cards per row",
        onChange: () => {
          RT.state.gridCols = colsSel.value === "auto" ? "auto" : (Number(colsSel.value) || 4);
          RT.saveState();
          applyGridStyle();
        }
      },
      el("option", { value: "auto", selected: RT.state.gridCols === "auto", text: "Auto / row" }),
      [3, 4, 5, 6, 7].map((n) => el("option", { value: String(n), selected: RT.state.gridCols === n, text: `${n} / row` }))
    );
    const scaleLabel = el("span", { className: "rt-scale-label", text: `${RT.state.cardScale}%` });
    const changeScale = (delta) => {
      RT.state.cardScale = Math.min(125, Math.max(80, (RT.state.cardScale || 100) + delta));
      RT.saveState();
      scaleLabel.textContent = `${RT.state.cardScale}%`;
      applyGridStyle();
    };
    const scaleDecBtn = el("button", { type: "button", className: "rt-btn rt-btn-sm", text: "−", title: "Smaller cards", onClick: () => changeScale(-5) });
    const scaleIncBtn = el("button", { type: "button", className: "rt-btn rt-btn-sm", text: "+", title: "Larger cards", onClick: () => changeScale(5) });
    const gridControls = el(
      "div",
      { className: `rt-grid-controls${RT.state.viewMode === "grid" ? "" : " rt-hidden"}` },
      colsSel,
      scaleDecBtn,
      scaleLabel,
      scaleIncBtn
    );
    const saveBtn = el("button", {
      type: "button",
      className: "rt-btn rt-btn-sm",
      text: `💾 ${RT.t("saveFilter")}`,
      onClick: () => {
        const defaultName = parsed.forumTitle || parsed.title || doc.querySelector("#title-search")?.value?.trim() || "Saved Filter";
        const name = prompt(RT.t("saveFilter"), defaultName);
        if (name) {
          if (isTracker) trackerFiltersSnapshot?.();
          RT.shell.addSavedFilter(name.trim(), currentUrl, isTracker ? RT.state.trackerFilters : null);
        }
      }
    });
    const countEl = el("span", { style: "font-size:12px;color:var(--rt-text-muted);font-weight:600;" });

    if (isTracker) {
      liveInp.style.minWidth = "240px";
      main.appendChild(el("div", { className: "rt-catalog-heading" },
        el("div", { className: "rt-catalog-heading-main" },
          el("div", { className: "rt-catalog-title" }, el("h1", { className: "rt-page-title", text: "Трекер" }), countEl),
          trackerSortSel,
          el("div", { className: "rt-view-switch" }, gridBtn, listBtn),
          gridControls,
          saveBtn,
          trackerSearchBtn
        )
      ));
      if (trackerChips) main.appendChild(trackerChips);
      main.appendChild(el("div", { className: "rt-catalog-local-tools" }, liveInp, liveSort, pinnedBtn));
      main.appendChild(statusBannerEl);
    } else {
      main.appendChild(el("div", { className: "rt-toolbar" }, liveInp, liveSort, pinnedBtn,
        el("div", { className: "rt-view-switch" }, gridBtn, listBtn), gridControls, saveBtn, countEl));
    }

    const resultsHost = el("div");
    const loadMoreWrap = el("div", { className: "rt-load-more-wrap" });
    main.append(resultsHost, loadMoreWrap);

    const applyGridStyle = () => {
      const grid = resultsHost.querySelector(".rt-grid");
      if (!grid) return;
      const isAuto = RT.state.gridCols === "auto";
      grid.classList.toggle("is-auto", isAuto);
      if (!isAuto) grid.style.setProperty("--rt-grid-cols", String(RT.state.gridCols || 4));
      const cssZoom = ((RT.state.cardScale || 100) / 100) * 0.85;
      grid.style.setProperty("--rt-card-scale", String(Number(cssZoom.toFixed(4))));
    };

    const getVisibleItems = () => {
      const q = liveInp.value.trim().toLowerCase();
      const sortKey = liveSort.value;
      const filtered = items.filter((it) => {
        if (hidePinned && it.isPinned) return false;
        if (!q) return true;
        return `${it.rawTitle} ${it.author} ${it.forumName} ${it.year}`.toLowerCase().includes(q);
      });

      if (sortKey !== "default") {
        filtered.sort((a, b) => {
          let cmp = 0;
          if (sortKey === "title") cmp = (a.title || a.rawTitle).localeCompare(b.title || b.rawTitle);
          else if (sortKey === "downloads") cmp = b.downloads - a.downloads;
          else if (sortKey === "seeds") cmp = b.seeds - a.seeds;
          else if (sortKey === "leechers") cmp = b.leechers - a.leechers;
          else if (sortKey === "size") cmp = b.sizeBytes - a.sizeBytes;
          else if (sortKey === "date") cmp = b.dateTs - a.dateTs;
          return liveSortAsc ? -cmp : cmp;
        });
      }
      return filtered;
    };

    const renderLoadMore = () => {
      loadMoreWrap.innerHTML = "";
      if (!nextPageUrl) return;
      const btn = el("button", {
        type: "button",
        className: "rt-btn rt-btn-primary",
        text: `${RT.t("loadMore")} (+50)`,
        onClick: async () => {
          btn.disabled = true;
          btn.textContent = RT.t("loading");
          try {
            const nextDoc = await RT.fetchDoc(nextPageUrl);
            const nextParsed = parsePage(nextDoc);
            const seen = new Set(items.map((x) => x.id));
            const added = [];
            filterItemsByTrackerTime(nextParsed.items).forEach((it) => {
              if (!seen.has(it.id)) {
                seen.add(it.id);
                const enriched = { ...it, _origIdx: items.length + added.length };
                items.push(enriched);
                added.push(enriched);
              }
            });
            nextPageUrl = nextParsed.nextPageUrl || "";
            renderResults();
            if (isTracker) saveTrackerResults();
          } catch (_) {
            btn.disabled = false;
            btn.textContent = RT.t("loadMore");
          }
        }
      });
      loadMoreWrap.appendChild(btn);
    };

    const renderResults = () => {
      const visible = getVisibleItems();
      countEl.textContent = `${visible.length} / ${items.length}`;
      resultsHost.innerHTML = "";

      if (visible.length === 0) {
        resultsHost.appendChild(el("div", { className: "rt-filter-panel", text: RT.t("noResults") }));
        renderLoadMore();
        return;
      }

      if (RT.state.viewMode === "grid") {
        resultsHost.appendChild(el("div", { className: "rt-grid" }, visible.map(createTopicCard)));
        applyGridStyle();
        RT.fx?.animateCards?.(resultsHost);
      } else {
        const makeSortTh = (key, label) => {
          const isActive = liveSort.value === key;
          const arrow = isActive ? (liveSortAsc ? " ↑" : " ↓") : "";
          return el("th", {
            className: `is-sortable${isActive ? " is-sorted" : ""}`,
            text: `${label}${arrow}`,
            onClick: () => {
              if (liveSort.value === key) liveSortAsc = !liveSortAsc;
              else {
                liveSort.value = key;
                liveSortAsc = key === "title";
              }
              renderResults();
            }
          });
        };
        resultsHost.appendChild(
          el(
            "div",
            { className: "rt-table-wrap" },
            el(
              "table",
              { className: "rt-table" },
              el(
                "thead",
                {},
                el(
                  "tr",
                  {},
                  makeSortTh("title", "Title"),
                  makeSortTh("size", RT.t("size")),
                  makeSortTh("seeds", RT.t("seeds")),
                  makeSortTh("leechers", RT.t("leechers")),
                  makeSortTh("downloads", RT.t("downloads")),
                  makeSortTh("date", RT.t("date"))
                )
              ),
              el("tbody", {}, visible.map(createTopicRow))
            )
          )
        );
      }
      renderLoadMore();
    };

    liveInp.addEventListener("input", renderResults);
    liveSort.addEventListener("change", () => {
      liveSortAsc = liveSort.value === "title";
      renderResults();
    });
    gridBtn.addEventListener("click", () => {
      RT.state.viewMode = "grid";
      RT.saveState();
      gridBtn.classList.add("is-active");
      listBtn.classList.remove("is-active");
      gridControls.classList.remove("rt-hidden");
      renderResults();
    });
    listBtn.addEventListener("click", () => {
      RT.state.viewMode = "list";
      RT.saveState();
      listBtn.classList.add("is-active");
      gridBtn.classList.remove("is-active");
      gridControls.classList.add("rt-hidden");
      renderResults();
    });

    renderResults();
  };

  RT.viewKit.renderCatalog = renderCatalog;

})();
