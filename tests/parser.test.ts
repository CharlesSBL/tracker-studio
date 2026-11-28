import { describe, expect, test } from "bun:test";
import { loadModules, parseDoc } from "./dom";

const { RT, win } = loadModules({ skip: ["src/main.js"] });
const doc = (markup: string, base = "https://rutracker.org/forum/tracker.php") => parseDoc(win, markup, base);

const TRACKER_ROWS = `
<table id="tor-tbl"><tbody>
<tr class="hl-tr" data-topic_id="6831723">
  <td class="tor-type"><img alt="N" src="image/gif/spacer.gif"></td>
  <td class="f-name-col"><a class="f" href="viewforum.php?f=2500">Экшены</a></td>
  <td class="t-name-col"><a class="tLink" href="viewtopic.php?t=6831723">[Action] Grand Theft Auto V (PC) [Rus/Eng] [2015]</a></td>
  <td class="u-name-col"><a href="profile.php?u=999999">releaseur</a></td>
  <td class="tor-size"><a class="tr-dl" href="dl.php?t=6831723">↓ 70.3 GB</a> <u>75497472000</u></td>
  <td class="peers"><b class="seedmed">150</b></td>
  <td class="leechmed">12</td>
  <td class="number-format">1 234</td>
  <td><p>25 Ноя 24</p><u>25 Ноя 24</u></td>
</tr>
<tr class="hl-tr" data-topic_id="7000001">
  <td class="tor-type"></td>
  <td class="f-name-col"><a class="f" href="viewforum.php?f=1810">Flac</a></td>
  <td class="t-name-col"><a class="tLink" href="viewtopic.php?t=7000001">Various — Collection</a></td>
  <td class="u-name-col"><a href="profile.php?u=8">dj</a></td>
  <td class="tor-size"><a class="tr-dl" href="dl.php?t=7000001">1.2 GB</a></td>
  <td class="peers"><b class="seedmed">3</b></td>
  <td class="leechmed">0</td>
  <td class="number-format">5</td>
  <td><p>2-Май-26</p></td>
</tr>
</tbody></table>
<span class="pg"><a class="pg" href="tracker.php?start=50">След.</a></span>
<form id="fs-main"><optgroup label="Игры">
  <option class="root_forum" value="2000">Игры для PC</option>
  <option value="2500">|-Экшены</option>
</optgroup></form>`;

describe("parser.js — RuTracker selector contract", () => {
  test("detectRoute recognizes routes and sends the rest to classic mode", () => {
    const cases: Array<[string, string]> = [
      ["https://rutracker.org/forum/index.php", "home"],
      ["https://rutracker.org/forum/", "home"],
      ["https://rutracker.org/forum/tracker.php?nm=gta", "tracker"],
      ["https://rutracker.org/forum/viewforum.php?f=2500", "forum"],
      ["https://rutracker.org/forum/viewtopic.php?t=6831723", "topic"],
      ["https://rutracker.org/forum/bookmarks.php", "bookmarks"],
      ["https://rutracker.org/forum/search.php?future_dls", "future"],
      ["https://rutracker.org/forum/groupcp.php", "groups"],
      ["https://rutracker.org/forum/posting.php?mode=reply", "classic"],
      ["https://rutracker.org/forum/privmsg.php?folder=inbox", "classic"],
      ["https://rutracker.org/forum/login.php", "classic"],
    ];
    for (const [url, route] of cases) expect([url, RT.parser.detectRoute(url)]).toEqual([url, route]);
  });

  test("parseTrackerPage returns a full TopicItem (spec contract)", () => {
    const parsed = RT.parser.parseTrackerPage(doc(TRACKER_ROWS));
    expect(parsed.items.length).toBe(2);
    const first: any = parsed.items[0];
    expect(first.id).toBe("6831723");
    expect(first.rawTitle).toContain("[Rus/Eng]");
    expect(first.title).toBe("Grand Theft Auto V");
    expect(first.url).toBe("viewtopic.php?t=6831723");
    expect(first.dlUrl).toBe("dl.php?t=6831723");
    expect(first.forumName).toBe("Экшены");
    expect(first.forumUrl).toBe("viewforum.php?f=2500");
    expect(first.author).toBe("releaseur");
    expect(first.sizeBytes).toBe(75497472000);
    expect(first.sizeText).toBe("70.3 GB");
    expect(first.seeds).toBe(150);
    expect(first.leechers).toBe(12);
    expect(first.downloads).toBe(1234);
    expect(first.year).toBe("2015");
    expect(first.isNew).toBe(true);
    expect(first.dateTs).toBeGreaterThan(Date.parse("2024-11-01"));
    expect(first.dateTs).toBeLessThan(Date.parse("2024-12-01"));
  });

  test("parseTrackerPage collects the forum tree and the next page for infinite scroll", () => {
    const parsed = RT.parser.parseTrackerPage(doc(TRACKER_ROWS));
    expect(parsed.nextPageUrl).toBe("tracker.php?start=50");
    expect(parsed.forumGroups[0].label).toBe("Игры");
    expect(parsed.forumGroups[0].options).toEqual([
      { id: "2000", name: "Игры для PC", isRoot: true, selected: false },
      { id: "2500", name: "|-Экшены", isRoot: false, selected: false },
    ]);
  });

  test("parseTrackerPage tolerates missing data (no bytes, no date)", () => {
    const parsed = RT.parser.parseTrackerPage(doc(TRACKER_ROWS));
    const second: any = parsed.items[1];
    expect(second.isNew).toBe(false);
    expect(second.sizeBytes).toBeGreaterThan(0); // from the "1.2 GB" text
    expect(second.downloads).toBe(5);
    expect(second.year).toBe(""); // year comes only from the title, not from the row date
    expect(second.title).toBe("Various — Collection");
  });

  test("parseForumPage reads forum tables (vf-*)", () => {
    const parsed = RT.parser.parseForumPage(doc(`
      <h1 class="maintitle"><a href="viewforum.php?f=2500">Экшены</a></h1>
      <table class="vf-table"><tbody>
      <tr class="hl-tr" data-topic_id="123">
        <td class="vf-col-icon"><img class="topic_icon" src="image/topic/poster_hot.gif"><img class="topic_icon" src="image/topic/sticky.gif"></td>
        <td class="vf-col-title"><a class="tt-text" href="viewtopic.php?t=123">Stalker [2024]</a><div class="topicAuthor"><a class="topicAuthor" href="profile.php?u=5">mod</a></div></td>
        <td class="vf-col-tor"><a class="dl-stub" href="dl.php?t=123">↓ 20 GB</a></td>
        <td class="vf-col-seeds"><span class="seedmed"><b>44</b></span><span class="leechmed"><b>4</b></span></td>
        <td class="vf-col-replies"><span title="Ответов">7</span><p title="всего скачанно: 100"><b>100</b></p></td>
        <td class="vf-col-last-post"><p>25 Ноя 24</p><p><a href="viewtopic.php?t=123&amp;p=1">last</a></p></td>
      </tr>
      </tbody></table>`));
    expect(parsed.forumTitle).toBe("Экшены");
    const item: any = parsed.items[0];
    expect(item.id).toBe("123");
    expect(item.title).toBe("Stalker");
    expect(item.seeds).toBe(44);
    expect(item.leechers).toBe(4);
    expect(item.downloads).toBe(100);
    expect(item.replies).toBe(7);
    expect(item.isPinned).toBe(true);
    expect(item.author).toBe("mod");
  });

  test("parseTopicPage: the first post is the description, the rest are comments", () => {
    const parsed = RT.parser.parseTopicPage(doc(`
      <div id="topic-title">Grand Theft Auto V (PC)</div>
      <table id="t-tor-stats"><tbody>
        <tr><td>Статус</td><td id="tor-status-resp"><span class="tor-approved">Проверено</span></td></tr>
        <tr><td>Размер</td><td><b id="tor-size-humn">70.3 GB</b> <b>25 Ноя 24</b> <b>1 234</b></td></tr>
        <tr><td>Пиры</td><td><span class="seed"><b>150</b></span> <span class="leech"><b>12</b></span></td></tr>
      </tbody></table>
      <table id="topic_main">
        <tbody id="post_1">
          <tr><td class="poster_info"><p class="nick nick-author"><a href="profile.php?u=999999">releaseur</a></p>
            <p class="avatar"><img src="https://example.test/av.png"></p><p class="rank_img"><img title="Модератор"></p></td>
            <td class="post_cell"><div class="post_body">
              <var class="postImgAligned" title="https://example.test/cover.jpg">cover</var>
              <img class="postImg" src="https://example.test/shot.jpg">
              <p>Release description.</p>
            </div></td></tr>
        </tbody>
        <tbody id="post_2">
          <tr><td class="poster_info"><p class="nick"><a href="profile.php?u=2">viewer</a></p></td>
            <td class="post_cell"><div class="post_body">
              <p>It works, thanks!</p><img class="postImg" src="https://radikal.ru/x.gif" onerror="alert(1)">
              <a href="javascript:alert(2)">bad link</a>
            </div>
            <div class="post_body_bad"></div></td></tr>
        </tbody>
      </table>
      <a class="dl-topic" href="dl.php?t=6831723">Скачать</a>
      <a class="magnet-link" href="magnet:?xt=urn:btih:abc">Magnet</a>
      <a id="thx-btn">Спасибо</a><a class="action-bookmark"></a><a id="add_future_dl"></a>`));

    expect(parsed.title).toBe("Grand Theft Auto V (PC)");
    expect(parsed.topicId).toBe("6831723");
    expect(parsed.stats.size).toBe("70.3 GB");
    expect(parsed.stats.seeds).toBe("150");
    expect(parsed.stats.isApproved).toBe(true);
    expect(parsed.author.nick).toBe("releaseur");
    expect(parsed.actions.dlUrl).toBe("dl.php?t=6831723");
    expect(parsed.actions.magnetUrl).toContain("magnet:");
    expect(parsed.actions.hasThanks).toBe(true);
    expect(parsed.coverUrl).toBe("https://example.test/cover.jpg");
    expect(parsed.comments.length).toBe(1);

    const comment: any = parsed.comments[0];
    expect(comment.nick).toBe("viewer");
    expect(comment.isOp).toBe(false);
    // dead image hosts + on* attributes + javascript: never reach the DOM
    expect(comment.bodyNode.querySelector("img")).toBeNull();
    expect(comment.bodyNode.innerHTML).not.toContain("onerror");
    expect(comment.bodyNode.querySelector("a").getAttribute("href")).toBeNull();
    // embedded image: var.postImg[title] replaced with a real <img>
    expect(parsed.postBodyNode.querySelector("img.postImgAligned")?.getAttribute("src")).toBe("https://example.test/cover.jpg");
  });

  test("parseTopicPage no longer returns DOM nodes for actions (dead clones)", () => {
    const parsed = RT.parser.parseTopicPage(doc(`<div id="topic-title">x</div><table id="topic_main"><tbody id="post_1"><tr><td class="post_cell"><div class="post_body">a</div></td></tr></tbody></table>`));
    expect(parsed.actions.thanksNode).toBeUndefined();
    expect(parsed.actions.bookmarkNode).toBeUndefined();
    expect(parsed.actions.fileListNode).toBeUndefined();
  });
});
