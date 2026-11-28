(() => {
  "use strict";

  const RT = (window.RT = window.RT || {});
  const RETRY_MS = 6 * 60 * 60 * 1000;
  const TOPIC_CONCURRENCY = 2;
  const WEB_CONCURRENCY = 2;

  const isBadUrl = (url) => RT.isBlockedImageUrl(url);
  const sanitizeCachedCover = (cached) => {
    if (!cached || typeof cached !== "object") return cached;
    const next = { ...cached };
    if (next.img && isBadUrl(next.img)) {
      next.img = "";
      next.imgError = true;
    }
    if (next.webImg && isBadUrl(next.webImg)) {
      next.webImg = "";
      next.webTriedAt = 0;
    }
    if (next.webFull && isBadUrl(next.webFull)) next.webFull = "";
    return next;
  };
  const getCachedCover = async (key) => {
    const cached = await RT.db.get("covers", key);
    if (!cached) return cached;
    const clean = sanitizeCachedCover(cached);
    if (clean.img !== cached.img || clean.imgError !== cached.imgError || clean.webImg !== cached.webImg || clean.webFull !== cached.webFull) {
      await RT.db.set("covers", key, clean);
    }
    return clean;
  };

  const detectCoverKind = (forumName) => {
    const v = (forumName || "").toLowerCase();
    if (/игр|game|games|игров/.test(v)) return "game";
    if (/кино|фильм|сериал|мульт|movie|film|tv/.test(v)) return "movie";
    if (/музык|аудио|music|audio|lossless|flac|mp3/.test(v)) return "music";
    if (/программ|софт|software|linux|windows|android|mac/.test(v)) return "software";
    if (/книг|book|литератур|аудиокниг/.test(v)) return "book";
    return "generic";
  };

  const buildCoverQuery = (title, kind, year) => {
    const suffix = {
      game: "game cover art",
      movie: "movie poster",
      music: "album cover",
      software: "software box cover",
      book: "book cover",
      generic: "cover art"
    }[kind] || "cover art";
    const clean = (title || "").replace(/[|/]+/g, " ").replace(/\s+/g, " ").trim();
    const withYear = kind === "game" || kind === "movie" || kind === "book";
    return [clean, withYear ? year : "", suffix].filter(Boolean).join(" ");
  };

  const buildMediaQueries = (title, forumName) => {
    const kind = detectCoverKind(forumName);
    const clean = RT.cleanTitle(title) || title || "";
    if (kind === "game") return { query: `${clean} game screenshot`, videoQuery: `${clean} gameplay` };
    if (kind === "movie") return { query: `${clean} movie screenshot`, videoQuery: `${clean} trailer` };
    if (kind === "software") return { query: `${clean} software screenshot`, videoQuery: `${clean} overview` };
    return { query: `${clean} screenshot`, videoQuery: `${clean} trailer` };
  };

  const extractPreviewFromDoc = (doc) => {
    const postBody = doc.querySelector("#topic_main .post_body");
    if (!postBody) return { img: "", imgError: false, meta: [] };

    let img = "";
    let imgError = false;
    const isBroken = (node) => {
      if (!node) return false;
      if (node.classList?.contains("post-img-broken")) return true;
      const src = (node.getAttribute("src") || node.getAttribute("title") || "").trim();
      return isBadUrl(src) || Boolean(node.closest('a[href="/go/2"], a[href*="/go/2?"]'));
    };

    const aligned = postBody.querySelector("var.postImgAligned[title], img.postImgAligned[src]");
    if (aligned) {
      if (isBroken(aligned)) imgError = true;
      else {
        const u = (aligned.getAttribute("title") || aligned.getAttribute("src") || "").trim();
        if (u && !isBadUrl(u)) img = u;
      }
    }

    if (!img && !imgError) {
      for (const cand of postBody.querySelectorAll("var.postImg[title], img.postImg[src]")) {
        if (cand.closest(".sp-wrap, .signature")) continue;
        if (isBroken(cand)) { imgError = true; break; }
        const u = (cand.getAttribute("title") || cand.getAttribute("src") || "").trim();
        if (u && !isBadUrl(u)) { img = u; break; }
      }
    }

    const wanted = new Set(["Год выпуска", "Год выхода", "Жанр", "Страна", "Разработчик"]);
    const meta = [];
    for (const labelEl of postBody.querySelectorAll("span.post-b")) {
      if (meta.length >= 3) break;
      const label = labelEl.textContent.trim();
      if (!wanted.has(label)) continue;
      let val = "";
      let node = labelEl.nextSibling;
      while (node && node.nodeName !== "BR" && node.nodeName !== "HR") {
        val += node.textContent || "";
        node = node.nextSibling;
      }
      val = val.replace(/^[:\s]+/, "").replace(/\s+/g, " ").trim();
      if (val) meta.push({ label, val: val.slice(0, 80) });
    }

    return { img, imgError, meta };
  };

  const requestBackground = (payload, timeoutMs = 15000) => new Promise((resolve) => {
    const runtime = typeof chrome !== "undefined" ? chrome.runtime : null;
    if (!runtime?.sendMessage) { resolve(null); return; }
    let done = false;
    const timer = setTimeout(() => {
      if (!done) { done = true; resolve(null); }
    }, timeoutMs);
    try {
      runtime.sendMessage(payload, (res) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (runtime.lastError) { resolve(null); return; }
        resolve(res || null);
      });
    } catch (_) {
      if (!done) { done = true; clearTimeout(timer); resolve(null); }
    }
  });

  // Queues for cards (reset on SPA view change)
  let generation = 0;
  const topicQueue = [];
  const topicQueued = new Set();
  let topicActive = 0;
  let rateLimited = false;

  const webQueue = [];
  const webQueued = new Set();
  let webActive = 0;

  const pumpTopicQueue = async () => {
    if (rateLimited || topicActive >= TOPIC_CONCURRENCY || topicQueue.length === 0) return;
    const job = topicQueue.shift();
    if (!job || job.gen !== generation || !job.el.isConnected) {
      if (job) topicQueued.delete(job.item.id);
      pumpTopicQueue();
      return;
    }

    topicActive++;
    let requeued = false;
    try {
      const cached = await getCachedCover(job.item.id);
      if (cached && (cached.img || cached.webImg || cached.imgError)) {
        job.onData(cached);
        return;
      }
      const doc = await RT.fetchDoc(job.item.url);
      const parsed = extractPreviewFromDoc(doc);
      const merged = { ...(cached || {}), ...parsed };
      await RT.db.set("covers", job.item.id, merged);
      if (job.gen === generation && job.el.isConnected) job.onData(merged);
    } catch (err) {
      if (err?.rateLimited) {
        rateLimited = true;
        requeued = true;
        topicQueue.unshift(job);
        setTimeout(() => { rateLimited = false; pumpTopicQueue(); }, 4000);
      } else if (job.gen === generation && job.el.isConnected) {
        job.onData({ img: "", imgError: false, meta: [] });
      }
    } finally {
      topicActive--;
      if (!requeued) topicQueued.delete(job.item.id);
      setTimeout(pumpTopicQueue, 180);
    }
  };

  const pumpWebQueue = () => {
    if (webActive >= WEB_CONCURRENCY || webQueue.length === 0) return;
    const job = webQueue.shift();
    if (!job || job.gen !== generation || !job.el.isConnected) {
      if (job) webQueued.delete(job.id);
      pumpWebQueue();
      return;
    }
    webActive++;
    Promise.resolve()
      .then(job.run)
      .catch(() => {})
      .finally(() => {
        webActive--;
        webQueued.delete(job.id);
        setTimeout(pumpWebQueue, 160);
      });
  };

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const el = entry.target;
      observer.unobserve(el);
      const task = el._rtCoverTask;
      if (!task || task.gen !== generation) continue;
      RT.covers.resolveNow(el, task.item, task.apply);
    }
  }, { rootMargin: "260px" });

  RT.covers = {
    reset() {
      generation++;
      topicQueue.length = 0;
      topicQueued.clear();
      webQueue.length = 0;
      webQueued.clear();
    },

    observe(cardEl, item, apply) {
      if (!cardEl || !item?.id) return;
      const gen = generation;
      cardEl._rtCoverTask = { gen, item, apply };
      getCachedCover(item.id).then((cached) => {
        if (gen !== generation || !cardEl.isConnected) return;
        const hasTopic = Boolean(cached && !cached.imgError && cached.img);
        if (hasTopic || cached?.webImg) {
          apply(cached);
        } else {
          observer.observe(cardEl);
        }
      });
    },

    async resolveNow(cardEl, item, apply) {
      const gen = generation;
      const cached = await getCachedCover(item.id);
      if (gen !== generation || !cardEl.isConnected) return;
      if (cached && (!cached.imgError && cached.img || cached.webImg)) {
        apply(cached);
        return;
      }
      if (!topicQueued.has(item.id)) {
        topicQueued.add(item.id);
        topicQueue.push({
          gen,
          el: cardEl,
          item,
          onData: (data) => apply(data)
        });
        pumpTopicQueue();
      }
    },

    requestWebCover(cardEl, item, size, onResult) {
      const gen = generation;
      if (!cardEl.isConnected || webQueued.has(item.id)) { onResult(null); return; }

      getCachedCover(item.id).then((cached) => {
        if (gen !== generation || !cardEl.isConnected) return;
        if (cached?.webImg) { onResult(cached); return; }
        const triedAt = cached?.webTriedAt || 0;
        if (triedAt && Date.now() - triedAt < RETRY_MS) { onResult(null); return; }

        webQueued.add(item.id);
        webQueue.push({
          id: item.id,
          gen,
          el: cardEl,
          run: async () => {
            const kind = detectCoverKind(item.forumName);
            const query = buildCoverQuery(item.title || item.rawTitle, kind, item.year);
            const res = await requestBackground({ action: "fetchCover", query, size });
            const best = res?.ok && Array.isArray(res.images)
              ? res.images.find((i) => (i?.thumb || i?.full) && !(i.thumb && isBadUrl(i.thumb)) && !(i.full && isBadUrl(i.full)))
              : null;
            const prev = (await getCachedCover(item.id)) || {};
            if (!best) {
              await RT.db.set("covers", item.id, { ...prev, webTriedAt: Date.now() });
              if (gen === generation && cardEl.isConnected) onResult(null);
              return;
            }
            const updated = {
              ...prev,
              webImg: best.thumb || best.full,
              webFull: best.full || best.thumb,
              webTriedAt: Date.now()
            };
            await RT.db.set("covers", item.id, updated);
            if (gen === generation && cardEl.isConnected) onResult(updated);
          }
        });
        pumpWebQueue();
      });
    },

    async fetchMediaForTopic(title, forumName) {
      const { query, videoQuery } = buildMediaQueries(title, forumName);
      const res = await requestBackground({
        action: "fetchScreenshots",
        query,
        videoQuery,
        size: { width: 420, height: 236 }
      });
      if (!res?.ok) return { video: null, images: [] };
      const images = Array.isArray(res.images) ? res.images.filter((image) =>
        !(image?.thumb && isBadUrl(image.thumb)) && !(image?.full && isBadUrl(image.full))
      ) : [];
      return {
        video: res.video || null,
        images
      };
    },

    async saveTopicCover(topicId, img, meta = []) {
      if (!topicId) return;
      const prev = (await RT.db.get("covers", topicId)) || {};
      const safeImg = img && !isBadUrl(img) ? img : "";
      const prior = sanitizeCachedCover(prev) || {};
      await RT.db.set("covers", topicId, { ...prior, img: safeImg || prior.img || "", meta: meta.length ? meta : (prior.meta || []) });
    }
  };
})();
