(() => {
  "use strict";

  const RT = (window.RT = window.RT || {});
  const parser = {};

  const text = (node) => (node?.textContent || "").replace(/\s+/g, " ").trim();
  const attr = (node, name) => (node?.getAttribute(name) || "").trim();
  const usableBase = (base) => /^https?:\/\//i.test(base || "") ? base : location.href;
  const absoluteUrl = (url, base) => {
    if (!url) return "";
    try { return new URL(url, usableBase(base)).href; } catch (_) { return url; }
  };
  const routeUrl = (node, base) => {
    const href = attr(node, "href");
    if (!href) return "";
    try {
      const url = new URL(href, usableBase(base));
      return url.origin === location.origin ? url.pathname.replace(/^.*\//, "") + url.search + url.hash : url.href;
    } catch (_) { return href; }
  };
  const queryParam = (href, name, base) => {
    if (!href) return "";
    try { return new URL(href, usableBase(base)).searchParams.get(name) || ""; }
    catch (_) { return (href.match(new RegExp("[?&]" + name + "=([^&#]+)")) || [])[1] || ""; }
  };
  const number = (value) => {
    const parsed = parseInt(String(value || "").replace(/[^\d-]/g, ""), 10);
    return Number.isFinite(parsed) ? parsed : 0;
  };
  const byteSize = (row, sizeCell) => {
    const raw = text(sizeCell?.querySelector("u"));
    if (/^\d+$/.test(raw)) return Number(raw);
    const value = text(sizeCell).toUpperCase();
    const match = value.match(/([\d.,]+)\s*(TB|GB|MB|KB|B)/);
    if (!match) return 0;
    const amount = parseFloat(match[1].replace(",", ".")) || 0;
    return Math.round(amount * ({ TB: 1e12, GB: 1e9, MB: 1e6, KB: 1e3, B: 1 }[match[2]] || 1));
  };
  const topicIdFrom = (row, link) => {
    const dataId = attr(row, "data-topic_id") || attr(row, "data-topic-id");
    if (dataId) return dataId;
    const href = attr(link, "href");
    const match = href.match(/[?&]t=(\d+)/) || href.match(/(?:^|\/)topic(\d+)/i);
    return match ? match[1] : "";
  };
  const findNextPage = (doc) => Array.from(doc.querySelectorAll("a.pg")).find((link) => text(link) === "След.");
  const RU_MONTHS = {
    "янв": 0, "фев": 1, "мар": 2, "апр": 3, "май": 4, "мая": 4, "июн": 5,
    "июл": 6, "авг": 7, "сен": 8, "окт": 9, "ноя": 10, "дек": 11
  };
  const parseTimestamp = (node, fallbackText = "") => {
    const tsAttr = attr(node?.closest?.("td") || node, "data-ts_text");
    const raw = tsAttr || attr(node, "title") || text(node) || fallbackText;
    if (/^\d{9,13}$/.test(raw)) {
      const n = Number(raw);
      return raw.length <= 10 ? n * 1000 : n;
    }
    const candidate = (fallbackText || raw).trim();
    // RuTracker dates can look like "2-Май-24" or "25-Ноя-26".
    const ruMatch = candidate.match(/^(\d{1,2})[-.\s]([а-яё]{3})[-.\s](\d{2,4})(?:\s+(\d{1,2}):(\d{2}))?/i);
    if (ruMatch) {
      const day = parseInt(ruMatch[1], 10);
      const mon = RU_MONTHS[ruMatch[2].toLowerCase()];
      const yr = ruMatch[3].length === 2 ? 2000 + parseInt(ruMatch[3], 10) : parseInt(ruMatch[3], 10);
      if (mon !== undefined) {
        const hh = ruMatch[4] ? parseInt(ruMatch[4], 10) : 0;
        const mm = ruMatch[5] ? parseInt(ruMatch[5], 10) : 0;
        return new Date(yr, mon, day, hh, mm).getTime();
      }
    }
    const parsed = Date.parse(candidate.replace(" ", "T"));
    return Number.isFinite(parsed) ? parsed : 0;
  };

  parser.detectRoute = (input) => {
    let url;
    try { url = new URL(input || location.href, location.href); } catch (_) { return "classic"; }
    const path = url.pathname.replace(/\/+$/, "");
    const file = path.split("/").pop() || "";
    if (file === "" || file === "forum" || file === "index.php") return "home";
    if (file === "tracker.php") return "tracker";
    if (file === "viewforum.php") return "forum";
    if (file === "viewtopic.php") {
      if (url.searchParams.get("t") === RT.SUPPORT_TOPIC_ID) {
        return url.searchParams.get("rt_original") === "1" ? "classic" : "support";
      }
      return "topic";
    }
    if (file === "bookmarks.php") return "bookmarks";
    if (file === "search.php" && url.searchParams.has("future_dls")) return "future";
    if (file === "groupcp.php" && !url.searchParams.get("g")) return "groups";
    return "classic";
  };

  parser.parseUser = (doc) => {
    const user = doc.querySelector("#logged-in-username");
    const pm = doc.querySelector('a[href*="privmsg.php?folder=inbox"]');
    const logout = doc.querySelector(".log-out-icon, [onclick*='logout']");
    return {
      nick: text(user),
      profileUrl: routeUrl(user, doc.baseURI),
      pmUrl: routeUrl(pm, doc.baseURI),
      canLogout: Boolean(logout)
    };
  };

  parser.parseHome = (doc) => {
    const news = Array.from(doc.querySelectorAll("#latest-news-table tr")).map((row) => {
      const link = row.querySelector(".news_title a");
      return { date: text(row.querySelector(".news_date")), title: text(link), url: routeUrl(link, doc.baseURI) };
    }).filter((item) => item.title || item.date);
    const categories = Array.from(doc.querySelectorAll("#categories-wrap .category")).map((category) => {
      const groupLink = category.querySelector("h3.cat_title a");
      const forums = Array.from(category.querySelectorAll("table.forums tr")).map((row) => {
        const forumLink = row.querySelector("h4.forumlink a");
        const subforums = Array.from(row.querySelectorAll("p.subforums span.sf_title a")).map((link) => ({
          name: text(link), url: routeUrl(link, doc.baseURI), id: queryParam(attr(link, "href"), "f", doc.baseURI)
        }));
        if (!forumLink && !subforums.length) return null;
        const href = attr(forumLink, "href");
        const id = queryParam(href, "f", doc.baseURI);
        return { name: text(forumLink), url: routeUrl(forumLink, doc.baseURI), id, subforums };
      }).filter(Boolean);
      return { name: text(groupLink), url: routeUrl(groupLink, doc.baseURI), forums };
    }).filter((category) => category.name || category.forums.length);
    return { news, categories };
  };

  const forumGroups = (doc) => Array.from(doc.querySelectorAll("#fs-main optgroup")).map((group) => ({
    label: attr(group, "label"),
    options: Array.from(group.querySelectorAll("option")).map((option) => ({
      id: option.value,
      name: text(option),
      isRoot: option.classList.contains("root_forum"),
      selected: option.selected
    }))
  }));

  const parseTrackerItem = (row, base) => {
    const titleLink = row.querySelector("a.tLink");
    const forumLink = row.querySelector("td.f-name-col a.f");
    const authorLink = row.querySelector("td.u-name-col a");
    const sizeCell = row.querySelector("td.tor-size");
    const rawTitle = text(titleLink);
    const url = routeUrl(titleLink, base);
    const lastCell = row.querySelector("td:last-child");
    const dateNode = lastCell?.querySelector("u") || lastCell;
    const dateText = text(lastCell?.querySelector("p") || lastCell);
    const id = topicIdFrom(row, titleLink);
    const downloadLink = row.querySelector("td.tor-size a.tr-dl");
    return {
      id, title: RT.cleanTitle(rawTitle), rawTitle, url,
      forumName: text(forumLink), forumUrl: routeUrl(forumLink, base),
      author: text(authorLink), authorUrl: routeUrl(authorLink, base),
      sizeText: text(downloadLink || sizeCell).replace(/^↓\s*/, ""), sizeBytes: byteSize(row, sizeCell),
      downloads: number(text(row.querySelector("td.number-format"))),
      seeds: number(text(row.querySelector("b.seedmed"))),
      leechers: number(text(row.querySelector("td.leechmed"))),
      dlUrl: routeUrl(downloadLink, base), dateText, dateTs: parseTimestamp(dateNode, dateText),
      isNew: Boolean(row.querySelector('td:nth-child(1) img[alt="N"]')),
      isPinned: Boolean(row.querySelector('img.topic_icon[src*="sticky"], img[src*="sticky"]')),
      year: (rawTitle.match(/\b(19\d{2}|20\d{2})\b/) || [])[1] || ""
    };
  };

  parser.parseTrackerPage = (doc) => {
    const next = findNextPage(doc);
    const total = doc.querySelector(".pg b, .pg strong, #tor-tbl + .pg, .med");
    return {
      items: Array.from(doc.querySelectorAll("#tor-tbl tbody tr.hl-tr[data-topic_id]")).map((row) => parseTrackerItem(row, doc.baseURI)).filter((item) => item.id || item.url),
      forumGroups: forumGroups(doc),
      nextPageUrl: routeUrl(next, doc.baseURI),
      totalText: text(total),
      warnMsg: text(doc.querySelector(".info_msg_wrap .warn, .info_msg_wrap"))
    };
  };

  const parseForumItem = (row, base, forumName, forumUrl) => {
    const titleLink = row.querySelector("a.tt-text");
    const authorLink = row.querySelector("div.topicAuthor a.topicAuthor");
    const sizeLink = row.querySelector("td.vf-col-tor a.dl-stub");
    const replyCell = row.querySelector("td.vf-col-replies");
    const lastPost = row.querySelector("td.vf-col-last-post p:first-child");
    const rawTitle = text(titleLink);
    const lastPostCell = row.querySelector("td.vf-col-last-post");
    const dateNode = lastPostCell?.querySelector("u") || lastPostCell;
    return {
      id: topicIdFrom(row, titleLink), title: RT.cleanTitle(rawTitle), rawTitle,
      url: routeUrl(titleLink, base), forumName, forumUrl,
      author: text(authorLink), authorUrl: routeUrl(authorLink, base),
      sizeText: text(sizeLink).replace(/^↓\s*/, ""), sizeBytes: byteSize(row, sizeLink?.closest("td")),
      downloads: number(text(replyCell?.querySelector('p[title*="скачан"] b'))),
      seeds: number(text(row.querySelector("span.seedmed b"))),
      leechers: number(text(row.querySelector("span.leechmed b"))),
      dlUrl: routeUrl(sizeLink, base), dateText: text(lastPost), dateTs: parseTimestamp(dateNode || lastPost, text(lastPost)),
      isNew: Boolean(row.querySelector("a.t-is-unread")),
      isPinned: Boolean(row.querySelector('img.topic_icon[src*="sticky"]')),
      replies: number(text(replyCell?.querySelector('span[title="Ответов"]'))),
      year: (rawTitle.match(/\b(19\d{2}|20\d{2})\b/) || [])[1] || ""
    };
  };

  parser.parseForumPage = (doc) => {
    const titleLink = doc.querySelector("h1.maintitle a");
    const titleNode = doc.querySelector("h1.maintitle");
    const forumTitle = text(titleLink || titleNode);
    const forumUrl = routeUrl(titleLink, doc.baseURI);
    const newLink = doc.querySelector('a[href*="posting.php?mode=newtopic"], a.new-topic, a[href*="mode=newtopic"]');
    const next = findNextPage(doc);
    return {
      forumTitle,
      breadcrumbs: Array.from(doc.querySelectorAll("td.nav-top a, .t-breadcrumb-top a")).map((link) => ({ text: text(link), url: routeUrl(link, doc.baseURI) })),
      items: Array.from(doc.querySelectorAll("table.vf-table tbody tr.hl-tr[data-topic_id]")).map((row) => parseForumItem(row, doc.baseURI, forumTitle, forumUrl)).filter((item) => item.id || item.url),
      nextPageUrl: routeUrl(next, doc.baseURI),
      newTopicUrl: routeUrl(newLink, doc.baseURI)
    };
  };

  const parseTopicTableGeneric = (doc) => {
    const items = [];
    const seen = new Set();
    doc.querySelectorAll("table.forumline tbody tr, #tor-tbl tbody tr").forEach((row) => {
      const titleLink =
        row.querySelector("a.torTopic, a.tt-text, a.tLink") ||
        Array.from(row.querySelectorAll('a[href*="viewtopic.php?t="]')).find(
          (a) => !a.classList.contains("t-is-unread") && text(a).length > 0
        );
      if (!titleLink) return;
      const id = topicIdFrom(row, titleLink);
      if (!id || seen.has(id)) return;
      seen.add(id);

      const forumLink = row.querySelector('a[href*="viewforum.php?f="]');
      const dlLink = row.querySelector('a[href*="dl.php?t="]');
      const authorLink = row.querySelector('a[href*="profile.php"]');
      const rawTitle = text(titleLink);
      const seedNode = row.querySelector(".seedmed, .seed, b[style*='green']");
      const leechNode = row.querySelector(".leechmed, .leech, b[style*='red']");
      let seeds = number(text(seedNode));
      let leechers = number(text(leechNode));
      if (!seedNode && !leechNode) {
        const counts = Array.from(row.querySelectorAll("td b, td span")).filter((node) => /\d+/.test(node.textContent));
        if (counts.length >= 2) {
          const lastTwo = counts.slice(-2);
          seeds = number(text(lastTwo[0]));
          leechers = number(text(lastTwo[1]));
        }
      }
      const cells = Array.from(row.querySelectorAll("td"));
      const lastCellText = text(cells[cells.length - 1]);
      const dateMatch = lastCellText.match(/\d{4}-\d{2}-\d{2}(?:\s+\d{2}:\d{2})?/);
      items.push({
        id, title: RT.cleanTitle(rawTitle), rawTitle,
        url: routeUrl(titleLink, doc.baseURI),
        forumName: text(forumLink), forumUrl: routeUrl(forumLink, doc.baseURI),
        author: text(authorLink), authorUrl: routeUrl(authorLink, doc.baseURI),
        sizeText: text(dlLink).replace(/^↓\s*/, "").replace(/\s*↓$/, ""),
        sizeBytes: byteSize(row, dlLink?.closest("td")), downloads: 0, seeds, leechers,
        dlUrl: routeUrl(dlLink, doc.baseURI) || `dl.php?t=${id}`,
        dateText: dateMatch ? dateMatch[0] : "", dateTs: dateMatch ? Date.parse(dateMatch[0]) || 0 : 0,
        isNew: Boolean(row.querySelector("a.t-is-unread")), isPinned: false,
        year: (rawTitle.match(/\b(19\d{2}|20\d{2})\b/) || [])[1] || ""
      });
    });
    return { items, nextPageUrl: routeUrl(findNextPage(doc), doc.baseURI) };
  };

  parser.parseBookmarksPage = (doc) => ({
    title: text(doc.querySelector("h1.pagetitle, h1.maintitle")) || RT.t("bookmarks"),
    ...parseTopicTableGeneric(doc)
  });

  parser.parseFuturePage = (doc) => ({
    title: text(doc.querySelector("h1.pagetitle, h1.maintitle")) || RT.t("future"),
    ...parseTopicTableGeneric(doc)
  });

  parser.parseGroupsPage = (doc) => {
    const groups = [];
    const seen = new Set();
    doc.querySelectorAll('a[href*="groupcp.php?g="]').forEach((link) => {
      const url = routeUrl(link, doc.baseURI);
      const name = text(link);
      if (!name || !url || seen.has(url)) return;
      seen.add(url);
      groups.push({ name, url });
    });
    return { title: text(doc.querySelector("h1.pagetitle, h1.maintitle")) || RT.t("groups"), groups };
  };

  const badImage = (node, src) => Boolean(node?.classList?.contains("post-img-broken") || RT.isBlockedImageUrl(src));
  const sourceOfPostImage = (node) => {
    if (!node) return "";
    const src = (node.tagName === "VAR" ? attr(node, "title") : attr(node, "src")) || attr(node, "title");
    return badImage(node, src) ? "" : src;
  };
  const clonePostBody = (body) => {
    if (!body) return null;
    const clone = body.cloneNode(true);
    for (const placeholder of Array.from(clone.querySelectorAll("var.postImg[title], var.postImgAligned[title]"))) {
      const src = sourceOfPostImage(placeholder);
      if (!src) { placeholder.remove(); continue; }
      const image = document.createElement("img");
      image.className = placeholder.className;
      image.setAttribute("src", src);
      image.alt = attr(placeholder, "alt") || "";
      const title = attr(placeholder, "title");
      if (title && title !== src) image.title = title;
      placeholder.replaceWith(image);
    }
    clone.querySelectorAll("img").forEach((image) => {
      if (badImage(image, sourceOfPostImage(image))) image.remove();
    });
    clone.querySelectorAll("a").forEach((link) => {
      const href = attr(link, "href");
      const hasBlockedHref = Boolean(href && RT.isBlockedImageUrl(href));
      const hasImage = Boolean(link.querySelector("img, var.postImg, var.postImgAligned"));
      const linkText = text(link);
      if (hasBlockedHref) {
        if (linkText) link.replaceWith(document.createTextNode(linkText));
        else link.remove();
      } else if (!linkText && !hasImage && !link.querySelector("video, iframe, object, embed")) {
        link.remove();
      }
    });
    clone.querySelectorAll(".sp-wrap").forEach((spoiler) => {
      const spBody = spoiler.querySelector(".sp-body") || spoiler;
      if (!text(spBody) && !spBody.querySelector("img, video, iframe, object, embed")) spoiler.remove();
    });
    return RT.sanitizeImported(clone);
  };
  const topicCover = (body) => {
    if (!body) return "";
    const aligned = body.querySelector("var.postImgAligned[title], img.postImgAligned[src]");
    if (aligned) {
      const src = sourceOfPostImage(aligned);
      if (src) return absoluteUrl(src, body.ownerDocument?.baseURI);
    }
    for (const image of body.querySelectorAll("var.postImg[title], img.postImg[src]")) {
      if (image.closest(".sp-wrap, .signature")) continue;
      const src = sourceOfPostImage(image);
      if (src) return absoluteUrl(src, body.ownerDocument?.baseURI);
    }
    return "";
  };
  const parseComment = (tbody, opNick) => {
    const postBody = tbody.querySelector(".post_body");
    const nickEl = tbody.querySelector("td.poster_info p.nick");
    const nick = text(nickEl) || "Guest";
    const rankImg = tbody.querySelector("td.poster_info p.rank_img img");
    const rankLabel = attr(rankImg, "title") || attr(rankImg, "alt");
    const isOp = Boolean(nickEl?.classList.contains("nick-author") || (opNick && nick === opNick));
    const hasStaffStyle = Boolean(nickEl?.matches(".nick-mod, .nick-admin, .nick-keeper") || tbody.querySelector('td.poster_info p.nick [style*="color"]'));
    const isSpecial = !isOp && Boolean(rankImg || hasStaffStyle || postBody?.querySelector(".mod-msg, .warn"));
    const timeLink = tbody.querySelector(".post_head a.p-link");
    const avatar = tbody.querySelector("td.poster_info p.avatar img");
    return {
      postId: (tbody.id || "").replace(/^post_/, ""), nick, isOp, isSpecial, rankLabel,
      avatarUrl: absoluteUrl(attr(avatar, "src"), tbody.ownerDocument?.baseURI),
      timeText: text(timeLink), timeHref: routeUrl(timeLink, tbody.ownerDocument?.baseURI) || ("#" + (tbody.id || "")),
      postedSince: text(tbody.querySelector(".post_head .posted_since")),
      bodyNode: clonePostBody(postBody)
    };
  };

  parser.parseTopicPage = (doc) => {
    const titleNode = doc.querySelector("#topic-title") || doc.querySelector("h1.maintitle");
    const firstBody = doc.querySelector("#topic_main > tbody[id^='post_'] .post_body");
    const postBodies = Array.from(doc.querySelectorAll("#topic_main > tbody[id^='post_']"));
    const statsTable = doc.querySelector("#t-tor-stats");
    const statRow = statsTable?.querySelector("tr:nth-child(2)");
    const statValues = statRow ? Array.from(statRow.querySelectorAll("b")).map(text) : [];
    const statusNode = statsTable?.querySelector("#tor-status-resp");
    const downloadLink = doc.querySelector("a.dl-topic");
    const magnetLink = doc.querySelector("a.magnet-link");
    const futureAdd = doc.querySelector("#add_future_dl");
    const futureRemove = doc.querySelector("#del_future_dl");
    const topicIdLink = attr(downloadLink, "href") || attr(magnetLink, "href");
    let topicId = "";
    topicId = queryParam(topicIdLink, "t", doc.baseURI);
    if (!topicId) {
      const postMatch = (postBodies[0]?.id || "").match(/post_(\d+)/);
      topicId = postMatch ? postMatch[1] : "";
    }
    const breadcrumbs = Array.from(doc.querySelectorAll("td.nav-top a, .t-breadcrumb-top a")).map((link) => ({ text: text(link), url: routeUrl(link, doc.baseURI) }));
    const opNick = text(doc.querySelector("#topic_main > tbody[id^='post_'] td.poster_info p.nick.nick-author")) ||
      text(doc.querySelector("#topic_main > tbody[id^='post_'] td.poster_info p.nick"));
    const opPost = postBodies[0];
    const opNickEl = opPost?.querySelector("td.poster_info p.nick");
    const opAvatarEl = opPost?.querySelector("td.poster_info p.avatar img");
    const opRankEl = opPost?.querySelector("td.poster_info p.rank_img img");
    const opProfileLink = opPost?.querySelector('td.poster_btn .post_btn_2 a[href*="viewprofile"], td.poster_info a[href*="viewprofile"]');
    const opJoined = text(opPost?.querySelector("td.poster_info p.joined"));
    const opPosts = text(opPost?.querySelector("td.poster_info p.posts"));
    const commentsStart = statsTable ? 1 : 0;
    const comments = postBodies.slice(commentsStart).map((tbody) => parseComment(tbody, opNick)).filter((item) => item.bodyNode);
    const sizeNode = statsTable?.querySelector("#tor-size-humn") || statRow?.querySelector("b:nth-of-type(1)");
    const statusLink = statusNode?.querySelector("a");
    const postBodyNode = clonePostBody(firstBody);

    return {
      topicId,
      title: text(titleNode),
      author: {
        nick: text(opNickEl) || opNick,
        avatarUrl: absoluteUrl(attr(opAvatarEl, "src"), doc.baseURI),
        rankUrl: absoluteUrl(attr(opRankEl, "src"), doc.baseURI),
        rankTitle: attr(opRankEl, "title") || attr(opRankEl, "alt"),
        profileUrl: routeUrl(opProfileLink, doc.baseURI),
        joined: opJoined,
        posts: opPosts
      },
      breadcrumbs,
      stats: {
        size: text(sizeNode), date: text(statRow?.querySelector("b:nth-of-type(2)")) || statValues[1] || "",
        downloads: text(statRow?.querySelector("b:nth-of-type(3)")) || statValues[2] || "",
        seeds: text(statsTable?.querySelector(".seed b")), leechers: text(statsTable?.querySelector(".leech b")),
        status: text(statusLink), isApproved: Boolean(statusNode?.querySelector(".tor-approved")),
        text: text(statsTable)
      },
      actions: {
        dlUrl: routeUrl(downloadLink, doc.baseURI), magnetUrl: routeUrl(magnetLink, doc.baseURI),
        hasThanks: Boolean(doc.querySelector("#thx-btn")), hasBookmark: Boolean(doc.querySelector(".action-bookmark")),
        hasFutureAdd: Boolean(futureAdd), hasFutureRemove: Boolean(futureRemove),
        hasFileList: Boolean(doc.querySelector("#tor-filelist-btn"))
      },
      coverUrl: topicCover(firstBody),
      postBodyNode,
      comments
    };
  };

  RT.parser = parser;
})();
