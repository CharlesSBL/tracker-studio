(() => {
  "use strict";

  const RT = (window.RT = window.RT || {});
  const el = RT.el;

  let backdropEl = null;
  let titleEl = null;
  let fullPageBtn = null;
  let scrollEl = null;
  let activeUrl = "";

  // Lightbox for enlarging screenshots and playing YouTube videos
  const openLightbox = (items, startIndex = 0) => {
    if (!items || items.length === 0) return;
    let idx = startIndex;

    const imgEl = el("img", { className: "rt-lb-img", referrerPolicy: "no-referrer" });
    const videoEl = el("iframe", {
      className: "rt-lb-video rt-hidden",
      allow: "autoplay; encrypted-media; picture-in-picture; fullscreen",
      allowFullscreen: true,
      referrerPolicy: "strict-origin-when-cross-origin"
    });
    const counterEl = el("span", { className: "rt-lb-counter" });
    const captionEl = el("span", { className: "rt-lb-title" });

    const closeLb = () => {
      document.removeEventListener("keydown", onKey);
      lbBackdrop.remove();
    };

    const show = (nextIdx) => {
      idx = (nextIdx + items.length) % items.length;
      const item = items[idx];
      counterEl.textContent = `${idx + 1} / ${items.length}`;
      captionEl.textContent = item.title || "";

      if (item.type === "video" && item.videoId) {
        imgEl.classList.add("rt-hidden");
        imgEl.removeAttribute("src");
        videoEl.classList.remove("rt-hidden");
        videoEl.src = `https://www.youtube.com/embed/${item.videoId}?autoplay=1&rel=0`;
      } else {
        videoEl.classList.add("rt-hidden");
        videoEl.removeAttribute("src");
        imgEl.classList.remove("rt-hidden");
        imgEl.src = item.full || item.thumb || "";
      }
    };

    const onKey = (e) => {
      if (e.key === "Escape") { e.stopPropagation(); closeLb(); }
      else if (e.key === "ArrowLeft") show(idx - 1);
      else if (e.key === "ArrowRight") show(idx + 1);
    };

    const lbBackdrop = el(
      "div",
      { className: "rt-lb-backdrop", onClick: closeLb },
      el(
        "div",
        { className: "rt-lb-box", onClick: (e) => e.stopPropagation() },
        el("button", { type: "button", className: "rt-lb-close", text: "×", onClick: closeLb }),
        items.length > 1 && el("button", { type: "button", className: "rt-lb-nav is-prev", text: "‹", onClick: () => show(idx - 1) }),
        el("div", { className: "rt-lb-stage" }, imgEl, videoEl),
        items.length > 1 && el("button", { type: "button", className: "rt-lb-nav is-next", text: "›", onClick: () => show(idx + 1) }),
        el("div", { className: "rt-lb-foot" }, counterEl, captionEl)
      )
    );

    document.addEventListener("keydown", onKey, true);
    document.body.appendChild(lbBackdrop);
    show(idx);
  };

  // Clean up BBCode styles for the dark/light theme + wire up spoilers
  const preparePostDom = (root, coverUrl = "") => {
    if (!root) return el("div", { text: "—" });
    RT.sanitizeImported(root);
    root.querySelectorAll("img").forEach((img) => {
      const src = img.getAttribute("src") || img.src || "";
      if (RT.isBlockedImageUrl(src)) {
        img.remove();
        return;
      }
      const finishImage = () => {
        img.classList.remove("rt-post-img-loading");
        img.classList.add("is-loaded");
      };
      if (img.complete) {
        img.classList.add("is-loaded");
        return;
      }
      img.classList.add("rt-post-img-loading");
      img.addEventListener("load", finishImage, { once: true });
      img.addEventListener("error", finishImage, { once: true });
    });
    const alignedCover = root.querySelector("img.postImgAligned");
    if (alignedCover) {
      alignedCover.remove();
    } else if (coverUrl) {
      const duplicate = Array.from(root.querySelectorAll("img.postImg")).find((image) => image.getAttribute("src") === coverUrl);
      if (duplicate && !duplicate.closest(".sp-wrap")) duplicate.remove();
    }
    root.querySelectorAll("a").forEach((link) => {
      const href = link.getAttribute("href") || "";
      const hasImage = Boolean(link.querySelector("img, var.postImg, var.postImgAligned"));
      const linkText = (link.textContent || "").trim();
      if (href && RT.isBlockedImageUrl(href)) {
        if (linkText) link.replaceWith(document.createTextNode(linkText));
        else link.remove();
      } else if (!linkText && !hasImage && !link.querySelector("video, iframe, object, embed")) {
        link.remove();
      }
    });
    root.querySelectorAll("[style]").forEach((node) => {
      node.style.removeProperty("color");
      node.style.removeProperty("background");
      node.style.removeProperty("background-color");
      node.style.removeProperty("background-image");
      node.style.removeProperty("font-family");
      node.style.removeProperty("font-size");
      if (!node.getAttribute("style")?.trim()) node.removeAttribute("style");
    });
    root.querySelectorAll("font").forEach((f) => {
      while (f.firstChild) f.parentNode.insertBefore(f.firstChild, f);
      f.remove();
    });
    root.querySelectorAll(".sp-foot, .clear").forEach((n) => {
      if (n.classList.contains("sp-foot") || !n.textContent.trim()) n.remove();
    });
    root.querySelectorAll(".post-align").forEach((node) => {
      if (!node.textContent.trim() && !node.querySelector("img, video, iframe, object, embed")) node.remove();
    });
    root.querySelectorAll(".sp-wrap").forEach((spoiler) => {
      const body = spoiler.querySelector(".sp-body") || spoiler;
      if (!body.textContent.trim() && !body.querySelector("img, video, iframe, object, embed")) spoiler.remove();
    });
    root.querySelectorAll(".sp-wrap").forEach((sp) => {
      let head = sp.querySelector(".sp-head");
      const body = sp.querySelector(".sp-body");
      if (!body) return;
      if (!head) {
        head = el("div", { className: "sp-head folded" }, el("span", { text: body.getAttribute("title") || "Spoiler" }));
        sp.insertBefore(head, body);
      }
      body.classList.toggle("rt-hidden", head.classList.contains("folded"));
      head.addEventListener("click", () => {
        const willOpen = head.classList.contains("folded");
        head.classList.toggle("folded", !willOpen);
        body.classList.toggle("rt-hidden", !willOpen);
      });
    });
    return root;
  };

  const formatBytes = (bytes) => {
    const n = Number(bytes);
    if (!Number.isFinite(n) || n < 0) return "";
    if (n < 1024) return `${n} B`;
    if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
    if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(2)} MB`;
    return `${(n / 1024 ** 3).toFixed(2)} GB`;
  };

  const parseFileTreeNodes = (ulEl) => {
    if (!ulEl) return [];
    const nodes = [];
    Array.from(ulEl.children).forEach((li) => {
      if (li.tagName !== "LI") return;
      const subUl = li.querySelector(":scope > ul");
      if (subUl) {
        const nameEl = li.querySelector(":scope > div b, :scope > b, :scope > div");
        const name = (nameEl?.textContent || "Folder").replace(/\s+/g, " ").trim();
        const children = parseFileTreeNodes(subUl);
        const sizeBytes = children.reduce((sum, child) => sum + (child.sizeBytes || 0), 0);
        const fileCount = children.reduce((sum, child) => sum + (child.type === "dir" ? child.fileCount : 1), 0);
        nodes.push({ type: "dir", name, children, sizeBytes, fileCount });
      } else {
        const rowEl = li.querySelector(":scope > div") || li;
        const clone = rowEl.cloneNode(true);
        const sizeEl = clone.querySelector("i, s, u");
        const rawSize = (sizeEl?.textContent || "").trim();
        clone.querySelectorAll("i, s, u").forEach((node) => node.remove());
        const name = (clone.textContent || "").replace(/\s+/g, " ").trim();
        const sizeBytes = /^\d+$/.test(rawSize) ? Number(rawSize) : 0;
        const sizeLabel = sizeBytes > 0 ? formatBytes(sizeBytes) : rawSize;
        if (name) nodes.push({ type: "file", name, sizeBytes, sizeLabel });
      }
    });
    return nodes;
  };

  const buildInteractiveFileTree = (flDoc) => {
    const rootUl = flDoc.querySelector("ul.ftree, .tor-filelist ul, ul");
    const tree = parseFileTreeNodes(rootUl);
    if (tree.length === 0) {
      const fallback = el("div", { className: "rt-post-content" });
      fallback.textContent = flDoc.body?.textContent?.trim() || RT.t("noResults");
      return fallback;
    }

    const filterInp = el("input", {
      type: "text", className: "rt-input rt-flex-1", placeholder: `${RT.t("search")}...`
    });
    const dirEls = [];
    const toggleAllBtn = el("button", {
      type: "button", className: "rt-btn rt-btn-sm", text: RT.t("expandAll"),
      onClick: () => {
        const anyClosed = dirEls.some((dir) => dir.classList.contains("is-collapsed"));
        dirEls.forEach((dir) => dir.classList.toggle("is-collapsed", !anyClosed));
      }
    });
    const listHost = el("div", { className: "rt-ftree-list" });

    const renderBranch = (nodes, query) => {
      const frag = document.createDocumentFragment();
      nodes.forEach((node) => {
        if (node.type === "dir") {
          const childFrag = renderBranch(node.children, query);
          const dirMatch = !query || node.name.toLowerCase().includes(query);
          if (query && !dirMatch && childFrag.childNodes.length === 0) return;
          const dirEl = el("div", { className: `rt-ftree-dir${query ? "" : " is-collapsed"}` });
          const head = el(
            "div",
            { className: "rt-ftree-dir-head", onClick: () => dirEl.classList.toggle("is-collapsed") },
            el("span", { className: "rt-ftree-arrow", text: "▸" }),
            el("span", { text: `📁 ${node.name}` }),
            el("span", { className: "rt-ftree-size", style: "margin-left:auto;", text: `${node.fileCount} · ${formatBytes(node.sizeBytes)}` })
          );
          const childrenWrap = el("div", { className: "rt-ftree-children" }, childFrag);
          dirEl.append(head, childrenWrap);
          dirEls.push(dirEl);
          frag.appendChild(dirEl);
        } else {
          if (query && !node.name.toLowerCase().includes(query)) return;
          frag.appendChild(el(
            "div",
            { className: "rt-ftree-file" },
            el("span", { className: "rt-ftree-name", title: node.name, text: `📄 ${node.name}` }),
            node.sizeLabel && el("span", { className: "rt-ftree-size", text: node.sizeLabel })
          ));
        }
      });
      return frag;
    };

    const refresh = () => {
      dirEls.length = 0;
      const query = filterInp.value.trim().toLowerCase();
      listHost.replaceChildren(renderBranch(tree, query));
    };
    filterInp.addEventListener("input", refresh);
    refresh();
    return el(
      "div",
      { className: "rt-ftree-wrap" },
      el("div", { className: "rt-ftree-toolbar" }, filterInp, toggleAllBtn),
      listHost
    );
  };

  const fetchFileListHtml = async (topicId) => {
    const res = await fetch("viewtorrent.php", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `t=${encodeURIComponent(topicId)}`
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = await res.arrayBuffer();
    const html = new TextDecoder("windows-1251").decode(buf);
    return new DOMParser().parseFromString(html, "text/html");
  };

  const WALLET_LINE_RE = /^(BTC|ETH|USDT\s*\(\s*(?:TRC20|ERC20|BEP20)\s*\)|BNB\s*\(\s*BEP20\s*\)|TRX|TRON|TON|LTC|BCH|DOGE|SOL|XMR|ADA|XRP|DOT|ATOM|AVAX|MATIC)(?:\s+|\s*[:：]\s*)((?:bitcoincash:)?[A-Za-z0-9][A-Za-z0-9_-]{20,129})$/i;

  const COIN_META = {
    BTC: { name: "Bitcoin", network: "Bitcoin" },
    ETH: { name: "Ethereum", network: "Ethereum" },
    "USDT(TRC20)": { name: "Tether", network: "TRC20 · Tron" },
    "USDT(ERC20)": { name: "Tether", network: "ERC20 · Ethereum" },
    "USDT(BEP20)": { name: "Tether", network: "BEP20 · BSC" },
    "BNB(BEP20)": { name: "BNB", network: "BEP20 · BSC" },
    TRX: { name: "Tron", network: "Tron" },
    TRON: { name: "Tron", network: "Tron" },
    TON: { name: "Toncoin", network: "TON" },
    LTC: { name: "Litecoin", network: "Litecoin" },
    BCH: { name: "Bitcoin Cash", network: "Bitcoin Cash" },
    DOGE: { name: "Dogecoin", network: "Dogecoin" },
    SOL: { name: "Solana", network: "Solana" },
    XMR: { name: "Monero", network: "Monero" },
    ADA: { name: "Cardano", network: "Cardano" },
    XRP: { name: "Ripple", network: "Ripple" },
    DOT: { name: "Polkadot", network: "Polkadot" },
    ATOM: { name: "Atom", network: "Cosmos" },
    AVAX: { name: "Avalanche", network: "Avalanche" },
    MATIC: { name: "Polygon", network: "Polygon" }
  };

  const fallbackCopy = (text) => {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    try {
      return document.execCommand("copy");
    } catch (_) {
      return false;
    } finally {
      area.remove();
    }
  };

  const parseWallets = (postNode) => {
    const raw = (postNode?.innerHTML || "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|tr)\s*>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&");
    return raw
      .split(/\r?\n/)
      .map((line) => line.replace(/\u00a0/g, " ").trim().match(WALLET_LINE_RE))
      .filter(Boolean)
      .map((m) => {
        const coin = m[1].replace(/\s+/g, "").toUpperCase();
        const base = coin.replace(/\([^)]*\)/, "");
        const meta = COIN_META[coin] || COIN_META[base] || { name: base, network: base };
        return { coin, base, address: m[2], name: meta.name, network: meta.network };
      });
  };

  const makeCopyButton = (className, idleKey, getAddress) => {
    const btn = el("button", { type: "button", className, text: RT.t(idleKey) });
    btn.setAttribute("aria-live", "polite");
    let resetTimer;
    btn.addEventListener("click", async () => {
      const address = getAddress();
      let copied = false;
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(address);
          copied = true;
        }
      } catch (_) {
        // Try the legacy clipboard API when the browser denies clipboard access.
      }
      if (!copied) copied = fallbackCopy(address);
      btn.textContent = RT.t(copied ? "copied" : "copyFailed");
      btn.classList.toggle("is-done", copied);
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        btn.textContent = RT.t(idleKey);
        btn.classList.remove("is-done");
      }, 1800);
    });
    return btn;
  };

  const buildDonatePage = (postBody) => {
    const wallets = parseWallets(postBody);
    const originLink = el("a", {
      className: "rt-donate-origin",
      href: `${RT.SUPPORT_TOPIC_PATH}&rt_original=1`,
      target: "_blank",
      rel: "noopener noreferrer",
      text: RT.t("donateOrigin")
    });
    const h1Title = RT.t("donateH1");
    const h1Accent = RT.t("donateH1Accent");
    const h1 = el("h1", { className: "rt-donate-h1" });
    // The accent travels in i18n as a suffix of the headline; highlight it only when it matches.
    if (h1Title.endsWith(h1Accent)) {
      h1.append(h1Title.slice(0, -h1Accent.length), el("span", { className: "rt-donate-h1-accent", text: h1Accent }));
    } else {
      h1.textContent = h1Title;
    }
    const page = el(
      "div",
      { className: "rt-donate-page" },
      el("div", { className: "rt-donate-crumbs", text: RT.t("donateCrumbs") }),
      h1,
      el("p", { className: "rt-donate-lead", text: RT.t("donateLead") }),
      el(
        "div",
        { className: "rt-donate-tags" },
        el("span", { className: "rt-donate-tag", text: RT.t("donateTag1") }),
        el("span", { className: "rt-donate-tag", text: RT.t("donateTag2") }),
        el("span", { className: "rt-donate-tag", text: RT.t("donateTag3") })
      )
    );
    if (wallets.length === 0) {
      page.appendChild(
        el("div", { className: "rt-donate-warn" },
          el("b", { text: RT.t("donateWarnTitle") }),
          el("span", { text: ` ${RT.t("donateEmpty")}` }))
      );
      page.appendChild(originLink);
      return page;
    }
    let selected = wallets[0];
    const nameEl = el("b", { className: "rt-donate-selname" });
    const netEl = el("span", { className: "rt-donate-selnet" });
    const addrEl = el("code", { className: "rt-donate-address" });
    const qr = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    qr.setAttribute("class", "rt-donate-qr");
    qr.setAttribute("role", "img");
    const qrPath = document.createElementNS(qr.namespaceURI, "path");
    qrPath.setAttribute("fill", "#000");
    qr.appendChild(qrPath);
    const selectWallet = (w) => {
      selected = w;
      nameEl.textContent = w.name;
      netEl.textContent = `${w.base} · ${RT.t("networkWord")} ${w.network}`;
      addrEl.textContent = w.address;
      chipBtns.forEach((chip, index) => {
        const active = wallets[index] === w;
        chip.classList.toggle("is-on", active);
        chip.setAttribute("aria-pressed", String(active));
      });
      const code = RT.qrcode(0, "M");
      code.addData(w.address);
      code.make();
      const size = code.getModuleCount();
      qr.setAttribute("viewBox", `-4 -4 ${size + 8} ${size + 8}`);
      qr.setAttribute("aria-label", `${RT.t("donateQr")} · ${w.base} · ${w.network}`);
      const modules = [];
      for (let row = 0; row < size; row++) {
        for (let col = 0; col < size; col++) {
          if (code.isDark(row, col)) modules.push(`M${col} ${row}h1v1h-1z`);
        }
      }
      qrPath.setAttribute("d", modules.join(""));
    };
    const chips = el("div", { className: "rt-donate-chips" });
    const chipBtns = wallets.map((wallet) => {
      const label = wallet.coin.replace(/\(([^)]*)\)/, " · $1");
      return el("button", { type: "button", className: "rt-donate-chip", text: label,
        onClick: () => selectWallet(wallet) });
    });
    chips.append(...chipBtns);
    const card = el(
      "div",
      { className: "rt-donate-card" },
      el("div", { className: "rt-donate-step", text: RT.t("donateStep1") }),
      chips,
      el("div", { className: "rt-donate-step", text: RT.t("donateStep2") }),
      el(
        "div",
        { className: "rt-donate-addrrow" },
        el(
          "div",
          { className: "rt-donate-addrcol" },
          el("div", { className: "rt-donate-selrow" }, nameEl, netEl),
          addrEl,
          makeCopyButton("rt-donate-copybig", "copyAddress", () => selected.address)
        ),
        qr
      ),
      el("div", { className: "rt-donate-warn" },
        el("b", { text: RT.t("donateWarnTitle") }),
        el("span", { text: ` ${RT.t("donateWarnBody")}` }))
    );
    const walletGrid = el("div", { className: "rt-donate-wallets" });
    wallets.forEach((w) => {
      walletGrid.appendChild(
        el(
          "div",
          { className: "rt-donate-row" },
          el("div", { className: "rt-donate-rowhead" },
            el("b", { className: "rt-donate-coin", text: w.base }),
            el("span", { className: "rt-donate-net", text: w.network })),
          el("code", { className: "rt-donate-addr", text: w.address }),
          makeCopyButton("rt-donate-copy", "copy", () => w.address)
        )
      );
    });
    const left = el(
      "div",
      { className: "rt-donate-left" },
      card,
      el("div", {},
        el("h2", { className: "rt-donate-all-h", text: RT.t("donateAll") }),
        el("p", { className: "rt-donate-all-p", text: RT.t("donateAllSub") })),
      walletGrid
    );
    const side = el(
      "div",
      { className: "rt-donate-side" },
      el("div", { className: "rt-donate-sidecard" },
        el("h3", { text: RT.t("donateWhyT") }),
        el("p", { text: RT.t("donateWhyB") })),
      el("div", { className: "rt-donate-sidecard" },
        el("h3", { text: RT.t("donateCardT") }),
        el("p", { text: RT.t("donateCardB") })),
      el("div", { className: "rt-donate-sidecard is-warn" },
        el("h3", { text: RT.t("donateImportantT") }),
        el("p", { text: RT.t("donateImportantB") })),
      originLink
    );
    page.appendChild(el("div", { className: "rt-donate-grid" }, left, side));
    selectWallet(wallets[0]);
    return page;
  };

  const renderSupportPage = (doc) => {
    const postBody = doc?.querySelector("#topic_main > tbody[id^='post_'] .post_body");
    RT.shell.getMainEl()?.replaceChildren(buildDonatePage(postBody));
  };

  const renderTopicInto = (container, topic, doc, fallbackItem = null) => {
    container.innerHTML = "";
    const cleanTitle = RT.cleanTitle(topic.title) || topic.title || fallbackItem?.title || "Topic";
    const coverImg = el("img", { className: "rt-topic-cover is-loading", alt: cleanTitle, referrerPolicy: "no-referrer" });
    coverImg.addEventListener("load", () => {
      coverImg.classList.remove("is-loading");
      coverImg.classList.add("is-loaded");
    });
    coverImg.addEventListener("error", () => {
      coverImg.classList.remove("is-loading");
      coverImg.classList.add("is-loaded");
    });
    const setCoverSrc = (src) => {
      if (src) coverImg.src = src;
      else coverImg.classList.remove("is-loading");
    };
    const authorNick = topic.author?.nick || fallbackItem?.author || "";
    const authorAvatar = topic.author?.avatarUrl || "";
    const authorMeta = [topic.author?.joined, topic.author?.posts].filter(Boolean).join(" · ");
    const makeAvatarNode = () => {
      const fallback = el("span", {
        className: "rt-hero-avatar-fallback",
        text: (authorNick[0] || "?").toUpperCase()
      });
      if (!authorAvatar) return fallback;
      const img = el("img", {
        className: "rt-hero-avatar",
        src: authorAvatar,
        alt: authorNick,
        referrerPolicy: "no-referrer"
      });
      img.addEventListener("error", () => img.replaceWith(fallback));
      return img;
    };
    const authorBar = authorNick
      ? el(
          "div",
          { className: "rt-hero-author" },
          makeAvatarNode(),
          el(
            "div",
            { className: "rt-hero-author-info" },
            el(
              "div",
              { className: "rt-hero-author-row" },
              topic.author?.profileUrl
                ? el("a", {
                    href: topic.author.profileUrl,
                    target: "_blank",
                    rel: "noopener noreferrer",
                    className: "rt-hero-author-name",
                    text: authorNick
                  })
                : el("span", { className: "rt-hero-author-name", text: authorNick }),
              el("span", { className: "rt-comment-badge", text: RT.t("author") }),
              topic.author?.rankUrl && el("img", {
                src: topic.author.rankUrl,
                title: topic.author.rankTitle || "",
                className: "rt-hero-author-rank",
                alt: topic.author.rankTitle || ""
              })
            ),
            authorMeta && el("div", { className: "rt-hero-author-meta", text: authorMeta })
          )
        )
      : null;

    if (topic.coverUrl && !RT.isBlockedImageUrl(topic.coverUrl)) {
      setCoverSrc(topic.coverUrl);
    } else if (topic.topicId) {
      RT.db.get("covers", topic.topicId).then((cached) => {
        const clean = cached ? { ...cached } : {};
        if (clean.img && RT.isBlockedImageUrl(clean.img)) { clean.img = ""; clean.imgError = true; }
        if (clean.webImg && RT.isBlockedImageUrl(clean.webImg)) { clean.webImg = ""; clean.webTriedAt = 0; }
        if (clean.webFull && RT.isBlockedImageUrl(clean.webFull)) clean.webFull = "";
        if (cached && (clean.img !== cached.img || clean.imgError !== cached.imgError || clean.webImg !== cached.webImg || clean.webFull !== cached.webFull)) {
          RT.db.set("covers", topic.topicId, clean);
        }
        const src = (!clean.imgError && clean.img) || clean.webImg || "";
        setCoverSrc(src);
        if (!src && RT.covers?.requestWebCover) {
          const item = {
            id: topic.topicId,
            title: topic.title || cleanTitle,
            rawTitle: topic.title || cleanTitle,
            forumName: fallbackItem?.forumName || topic.breadcrumbs?.[topic.breadcrumbs.length - 1]?.text || "",
            year: (cleanTitle.match(/\b(19\d{2}|20\d{2})\b/) || [])[1] || ""
          };
          RT.covers.requestWebCover(coverImg, item, { width: 420, height: 600 }, (webData) => {
            setCoverSrc(webData?.webFull || webData?.webImg || "");
          });
        }
      }).catch(() => setCoverSrc(""));
    } else setCoverSrc("");

    const stats = topic.stats || {};
    const pills = el(
      "div",
      { className: "rt-topic-pills" },
      stats.status && el("span", { className: "rt-pill", text: `${stats.isApproved ? "✓" : "!"} ${stats.status}` }),
      (stats.size || fallbackItem?.sizeText) && el("span", { className: "rt-pill", text: `${RT.t("size")}: ${stats.size || fallbackItem.sizeText}` }),
      el("span", { className: "rt-pill is-seed", text: `▲ ${stats.seeds || fallbackItem?.seeds || 0}` }),
      el("span", { className: "rt-pill is-leech", text: `▼ ${stats.leechers || fallbackItem?.leechers || 0}` }),
      (stats.downloads || fallbackItem?.downloads) && el("span", { className: "rt-pill", text: `⬇ ${stats.downloads || fallbackItem.downloads}` }),
      stats.date && el("span", { className: "rt-pill", text: stats.date })
    );

    const actions = el("div", { className: "rt-topic-actions" });
    if (topic.actions.dlUrl) {
      actions.appendChild(
        el("a", { href: topic.actions.dlUrl, className: "rt-btn rt-btn-primary", text: `⬇ ${RT.t("downloadTorrent")}` })
      );
    }
    if (topic.actions.magnetUrl) {
      actions.appendChild(
        el("a", { href: topic.actions.magnetUrl, className: "rt-btn", text: `🧲 ${RT.t("magnet")}` })
      );
    }

    // Interactive actions on the live document, or redirect to the action on the full page
    const addLiveOrFullAction = (selector, label, active = false) => {
      const btn = el("button", {
        type: "button",
        className: `rt-btn${active ? " is-active" : ""}`,
        text: label,
        onClick: () => {
          const liveTarget = doc === document ? document.querySelector(selector) : null;
          if (liveTarget) {
            liveTarget.click();
            btn.classList.toggle("is-active");
          } else if (topic.topicId) {
            RT.drawer.close();
            RT.navigate(`viewtopic.php?t=${topic.topicId}`);
          }
        }
      });
      actions.appendChild(btn);
    };

    if (topic.actions.hasThanks) addLiveOrFullAction("#thx-btn", `👍 ${RT.t("thanks")}`);
    if (topic.actions.hasBookmark) addLiveOrFullAction(".action-bookmark", `⭐ ${RT.t("favorite")}`);
    if (topic.actions.hasFutureAdd || topic.actions.hasFutureRemove) {
      addLiveOrFullAction("#add_future_dl, #del_future_dl", `🔖 ${RT.t("futureDownload")}`, topic.actions.hasFutureRemove);
    }

    container.appendChild(
      el(
        "section",
        { className: "rt-topic-hero" },
        coverImg,
        el("div", {}, authorBar, el("h1", { className: "rt-topic-title", text: topic.title || cleanTitle }), pills, actions)
      )
    );

    // Tabs: Overview & media | File list | Comments
    const tabOverviewBtn = el("button", { type: "button", className: "rt-btn is-active", text: `🖼️ ${RT.t("overview")}` });
    const tabFilesBtn = el("button", { type: "button", className: "rt-btn", text: `📂 ${RT.t("files")}` });
    const tabCommentsBtn = el("button", { type: "button", className: "rt-btn", text: `💬 ${RT.t("comments")} (${topic.comments.length})` });

    const tabOverviewPane = el("div");
    const tabFilesPane = el("div", { className: "rt-hidden" });
    const tabCommentsPane = el("div", { className: "rt-hidden" });

    const setTab = (which) => {
      tabOverviewBtn.classList.toggle("is-active", which === "overview");
      tabFilesBtn.classList.toggle("is-active", which === "files");
      tabCommentsBtn.classList.toggle("is-active", which === "comments");
      tabOverviewPane.classList.toggle("rt-hidden", which !== "overview");
      tabFilesPane.classList.toggle("rt-hidden", which !== "files");
      tabCommentsPane.classList.toggle("rt-hidden", which !== "comments");
    };

    // 1. Overview & media tab
    const mediaGrid = el("div", { className: "rt-media-grid" });
    for (let i = 0; i < 5; i += 1) {
      mediaGrid.appendChild(el("div", { className: "rt-media-card rt-skeleton", "aria-hidden": "true" }));
    }
    tabOverviewPane.appendChild(mediaGrid);

    const forumName = fallbackItem?.forumName || topic.breadcrumbs?.[topic.breadcrumbs.length - 1]?.text || "";
    RT.covers.fetchMediaForTopic(cleanTitle, forumName).then(({ video, images }) => {
      if (!mediaGrid.isConnected) return;
      const gallery = [];
      if (video) gallery.push(video);
      images.slice(0, video ? 4 : 5).forEach((im) => gallery.push({ type: "image", ...im }));
      for (let i = gallery.length - 1; i >= 0; i -= 1) {
        const item = gallery[i];
        if ((item?.thumb && RT.isBlockedImageUrl(item.thumb)) || (item?.full && RT.isBlockedImageUrl(item.full))) gallery.splice(i, 1);
      }
      if (gallery.length === 0) {
        mediaGrid.remove();
        return;
      }
      mediaGrid.innerHTML = "";
      gallery.forEach((item, idx) => {
        const isVid = item.type === "video";
        const thumbSrc = item.thumb || item.full;
        const thumbImg = el("img", {
          alt: item.title || "",
          loading: "lazy",
          referrerPolicy: "no-referrer"
        });
        const card = el(
          "div",
          {
            className: "rt-media-card is-loading",
            title: item.title || cleanTitle,
            onClick: () => openLightbox(gallery, idx)
          },
          thumbImg,
          isVid && el("span", { className: "rt-media-play", text: "▶ YouTube" })
        );
        let triedFull = false;
        thumbImg.addEventListener("load", () => {
          if (thumbImg.naturalWidth < 20) card.remove();
          else {
            card.classList.remove("is-loading");
            thumbImg.classList.add("is-loaded");
          }
        });
        thumbImg.addEventListener("error", () => {
          let differentFull = false;
          try { differentFull = Boolean(item.full) && new URL(item.full, document.baseURI).href !== new URL(thumbSrc, document.baseURI).href; }
          catch (_) { differentFull = Boolean(item.full && item.full !== thumbSrc); }
          if (!isVid && !triedFull && differentFull) {
            triedFull = true;
            thumbImg.src = item.full;
          } else card.remove();
        });
        mediaGrid.appendChild(card);
        thumbImg.src = thumbSrc;
      });
    }).catch(() => mediaGrid.remove());

    tabOverviewPane.appendChild(el("div", { className: "rt-post-content" }, preparePostDom(topic.postBodyNode, topic.coverUrl)));

    // 2. File list tab (lazy loading)
    let filesLoaded = false;
    tabFilesBtn.addEventListener("click", async () => {
      setTab("files");
      if (filesLoaded || !topic.topicId) return;
      filesLoaded = true;
      tabFilesPane.innerHTML = "";
      tabFilesPane.appendChild(el("div", { className: "rt-status-banner", text: RT.t("loading") }));
      try {
        const flDoc = await fetchFileListHtml(topic.topicId);
        tabFilesPane.replaceChildren(buildInteractiveFileTree(flDoc));
      } catch (_) {
        tabFilesPane.replaceChildren(el("div", { className: "rt-status-banner is-warn", text: RT.t("error") }));
      }
    });

    // 3. Comments tab (author and special posts expanded by default!)
    const commentCards = [];
    const expandAllBtn = el("button", {
      type: "button",
      className: "rt-btn rt-btn-sm",
      text: RT.t("expandAll"),
      onClick: () => {
        const anyClosed = commentCards.some((c) => c.classList.contains("is-collapsed"));
        commentCards.forEach((c) => c.classList.toggle("is-collapsed", !anyClosed));
      }
    });

    if (topic.comments.length === 0) {
      tabCommentsPane.appendChild(el("div", { className: "rt-filter-panel", text: RT.t("noResults") }));
    } else {
      tabCommentsPane.appendChild(el("div", { className: "rt-toolbar" }, expandAllBtn));
      const list = el("div", { className: "rt-comments-list" });
      topic.comments.forEach((c) => {
        const openByDefault = Boolean(c.isOp || c.isSpecial);
        const card = el("article", {
          className: `rt-comment${c.isOp ? " is-op" : c.isSpecial ? " is-special" : ""}${openByDefault ? "" : " is-collapsed"}`
        });

        const badge = c.isOp
          ? el("span", { className: "rt-comment-badge", text: RT.t("author") })
          : c.isSpecial
          ? el("span", { className: "rt-comment-badge", text: c.rankLabel || RT.t("special") })
          : null;

        const head = el(
          "div",
          {
            className: "rt-comment-head",
            onClick: () => card.classList.toggle("is-collapsed")
          },
          el("strong", { text: c.nick }),
          badge,
          el("span", { style: "margin-left:auto;font-size:11px;color:var(--rt-text-muted);", text: c.timeText || "" })
        );

        const body = el("div", { className: "rt-comment-body" }, preparePostDom(c.bodyNode));
        card.append(head, body);
        list.appendChild(card);
        commentCards.push(card);
      });
      tabCommentsPane.appendChild(list);
    }

    tabOverviewBtn.addEventListener("click", () => setTab("overview"));
    tabCommentsBtn.addEventListener("click", () => setTab("comments"));

    container.append(
      el("div", { className: "rt-tabs" }, tabOverviewBtn, tabFilesBtn, tabCommentsBtn),
      tabOverviewPane,
      tabFilesPane,
      tabCommentsPane
    );
  };

  const ensureDrawerDom = () => {
    if (backdropEl) return;

    titleEl = el("div", { style: "font-weight:700;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" });
    fullPageBtn = el("button", {
      type: "button",
      className: "rt-btn rt-btn-sm",
      text: `↗ ${RT.t("openFullPage")}`,
      onClick: () => {
        const url = activeUrl;
        close();
        if (url) RT.navigate(url);
      }
    });
    const closeBtn = el("button", {
      type: "button",
      className: "rt-btn rt-btn-sm",
      text: `× ${RT.t("close")}`,
      onClick: () => close()
    });

    scrollEl = el("div", { className: "rt-drawer-scroll" });

    backdropEl = el(
      "div",
      {
        className: "rt-drawer-backdrop rt-hidden",
        onClick: (e) => { if (e.target === backdropEl) close(); }
      },
      el(
        "aside",
        { className: "rt-drawer" },
        el("div", { className: "rt-drawer-head" }, titleEl, el("div", { style: "display:flex;gap:6px;flex-shrink:0;" }, fullPageBtn, closeBtn)),
        scrollEl
      )
    );

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && backdropEl && !backdropEl.classList.contains("rt-hidden")) {
        if (!document.querySelector(".rt-lb-backdrop")) close();
      }
    });

    document.body.appendChild(backdropEl);
  };

  const open = async (item) => {
    if (!item?.url) return;
    if (RT.parser.detectRoute(item.url) === "support") {
      return RT.navigate(item.url);
    }
    ensureDrawerDom();
    activeUrl = item.url;
    titleEl.textContent = item.title || item.rawTitle || "";
    scrollEl.replaceChildren(el("div", { className: "rt-status-banner", text: RT.t("loading") }));
    backdropEl.classList.remove("rt-hidden");
    document.body.style.overflow = "hidden";

    try {
      const doc = await RT.fetchDoc(item.url);
      if (activeUrl !== item.url || backdropEl.classList.contains("rt-hidden")) return;
      const topic = RT.parser.parseTopicPage(doc);
      if (topic.topicId) RT.covers.saveTopicCover(topic.topicId, topic.coverUrl);
      renderTopicInto(scrollEl, topic, doc, item);
    } catch (err) {
      if (activeUrl !== item.url) return;
      scrollEl.replaceChildren(
        el("div", { className: "rt-status-banner is-warn", text: err?.rateLimited ? RT.t("rateLimited") : RT.t("error") })
      );
    }
  };

  const close = () => {
    if (!backdropEl) return;
    activeUrl = "";
    backdropEl.classList.add("rt-hidden");
    document.body.style.overflow = "";
  };

  RT.drawer = { open, close, renderTopicInto, renderSupportPage };
})();
