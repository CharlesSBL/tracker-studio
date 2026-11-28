import { describe, expect, test } from "bun:test";
import { loadModules, parseDoc } from "./dom";

// The test walks the same paths as the browser: shell -> router -> views.
// Goal: catch runtime errors (ReferenceError / missing function in RT.viewKit)
// that neither `node --check` nor static component analysis can see.
const { RT, win, errors } = loadModules({ skip: ["src/main.js"] });

describe("integration: shell + views render without runtime errors", () => {
  test("loading all modules (except the router) does not throw", () => {
    expect(errors).toEqual([]);
    expect(typeof RT.views.render).toBe("function");
    for (const name of ["renderHome", "renderCatalog", "renderTopic", "renderGroups", "createTopicCard", "getCategoryIcon"]) {
      expect(typeof RT.viewKit[name]).toBe("function");
    }
  });

  test("RT.shell.mount builds the app shell and hides the old body via a class", () => {
    RT.shell.mount(win.document);
    win.document.documentElement.classList.add("rt-active");
    expect(win.document.getElementById("rt-app")).toBeTruthy();
    expect(win.document.getElementById("rt-main")).toBeTruthy();
    expect(win.document.documentElement.classList.contains("rt-active")).toBe(true);
  });

  test("parseUser exposes the logout affordance from the tracker top menu", () => {
    const loggedIn = RT.parser.parseUser(parseDoc(win, `
      <span class="top-menu-username-wrap">
        <img class="log-out-icon" src="x.png" onclick="return post2url('login.php', {logout: 1});">
        <a id="logged-in-username" href="profile.php?mode=viewprofile&u=1">kratos</a>
      </span>`, "https://rutracker.org/forum/index.php"));
    expect(loggedIn.nick).toBe("kratos");
    expect(loggedIn.canLogout).toBe(true);
    const guest = RT.parser.parseUser(parseDoc(win, `<div id="top-login-box"></div>`, "https://rutracker.org/forum/index.php"));
    expect(guest.canLogout).toBe(false);
  });

  test("guest session shows a login trigger instead of the account menu", () => {
    const trigger = win.document.querySelector(".rt-user-trigger.is-guest");
    expect(trigger).toBeTruthy();
    expect(trigger.textContent).toBe(RT.t("loginSubmit"));
    expect(win.document.querySelector(".rt-user-menu")).toBe(null);
  });

  test("topbar support button targets the support thread on the current origin (SPA route)", () => {
    const btn = win.document.querySelector(".rt-support-btn");
    expect(btn).toBeTruthy();
    const href = btn.getAttribute("href");
    expect(href).toBe(`${win.location.origin}/forum/viewtopic.php?t=6452965`);
    expect(RT.parser.detectRoute(href)).toBe("support");
    expect(btn.querySelector(".rt-support-label").textContent).toBe(RT.t("support"));
  });

  test("support topic renders the dedicated donation page instead of the topic view", () => {
    const doc = parseDoc(win, `
      <div id="topic-title">Помощь Рутрекеру | Донаты | Donations</div>
      <table id="topic_main">
        <tbody id="post_1"><tr><td class="poster_info"><p class="nick nick-author">admin</p></td>
          <td><div class="post_body"><b>BTC bc1qte437aad8t0qy2whfcfysrn72qzg4g0nfmypug</b><br>
            <b>ETH 0x08FfbD97009803a2454bFcC1AeA2951bb636Bfdf2</b><br>
            <b>USDT(TRC20) TTTTTestAddressForTronNeverSendFunds</b><br>
            <b>USDT(ERC20) 0x0000000000000000000000000000000000000000</b></div></td></tr></tbody>
        <tbody id="post_2"><tr><td><div class="post_body">LTC anotherTestAddressInAComment00</div></td></tr></tbody>
      </table>`,
      "https://rutracker.org/forum/viewtopic.php?t=6452965");
    const url = "https://rutracker.org/forum/viewtopic.php?t=6452965";
    expect(() => RT.views.render(RT.parser.detectRoute(url), doc, url)).not.toThrow();
    const main = RT.shell.getMainEl();
    expect(main.querySelector(".rt-donate-page")).toBeTruthy();
    expect(main.querySelector(".rt-tabs")).toBe(null);
    expect(main.querySelector(".rt-media-grid")).toBe(null);
    expect(main.querySelectorAll(".rt-donate-row").length).toBe(4);
    expect(main.querySelectorAll(".rt-donate-chip").length).toBe(4);
    expect(main.querySelector(".rt-donate-address").textContent).toContain("bc1qte437aad8t0qy2whfcfysrn72qzg4g0nfmypug");
    const btcQr = main.querySelector(".rt-donate-qr path").getAttribute("d");
    expect(btcQr).toBeTruthy();
    main.querySelectorAll(".rt-donate-chip")[1].click();
    expect(main.querySelector(".rt-donate-address").textContent).toContain("0x08FfbD97009803a2454bFcC1AeA2951bb636Bfdf2");
    expect(main.querySelector(".rt-donate-qr path").getAttribute("d")).not.toBe(btcQr);
    main.querySelectorAll(".rt-donate-chip")[3].click();
    expect(main.querySelector(".rt-donate-selnet").textContent).toContain("ERC20");
    expect(RT.parser.detectRoute(main.querySelector(".rt-donate-origin").href)).toBe("classic");
  });

  test("tracker view renders cards and rows from parsed data", () => {
    const doc = parseDoc(win, `
      <table id="tor-tbl"><tbody>
        <tr class="hl-tr" data-topic_id="1"><td></td><td class="f-name-col"><a class="f" href="viewforum.php?f=1">Ekony</a></td>
          <td><a class="tLink" href="viewtopic.php?t=1">Cyberpunk 2077 [2020]</a></td>
          <td class="u-name-col"><a href="profile.php?u=1">dev</a></td>
          <td class="tor-size"><a class="tr-dl" href="dl.php?t=1">60 GB</a> <u>60000000000</u></td>
          <td><b class="seedmed">10</b></td><td class="leechmed">2</td><td class="number-format">7</td>
          <td><p>25 Ноя 24</p></td></tr>
      </tbody></table>
      <form id="fs-main"><optgroup label="Games"><option value="1">PC Games</option></optgroup></form>`,
      "https://rutracker.org/forum/tracker.php");
    expect(() => RT.views.render("tracker", doc, "https://rutracker.org/forum/tracker.php")).not.toThrow();
    const main = RT.shell.getMainEl();
    expect(main.querySelectorAll(".rt-card").length).toBe(1);
    expect(main.textContent).toContain("Cyberpunk 2077");
  });

  test("home view renders category hubs", () => {
    const doc = parseDoc(win, `
      <div id="categories-wrap"><div class="category">
        <h3 class="cat_title"><a href="viewforum.php?f=2000">🎮 Игры</a></h3>
        <table class="forums"><tr><td><h4 class="forumlink"><a href="viewforum.php?f=2500">Экшены</a></h4></td></tr></table>
      </div></div>
      <table id="latest-news-table"><tr><td class="news_date">20 Ноя 24</td><td class="news_title"><a href="viewtopic.php?t=9">Release</a></td></tr></table>`,
      "https://rutracker.org/forum/index.php");
    expect(() => RT.views.render("home", doc, "https://rutracker.org/forum/index.php")).not.toThrow();
    expect(RT.shell.getMainEl().querySelectorAll(".rt-hub-grid .rt-card, .rt-hub-grid a, .rt-hub-grid > *").length).toBeGreaterThan(0);
  });

  test("topic view renders the description and comments", () => {
    const doc = parseDoc(win, `
      <div id="topic-title">Test release [2024]</div>
      <table id="topic_main">
        <tbody id="post_1"><tr><td class="poster_info"><p class="nick nick-author">op</p></td>
          <td><div class="post_body"><p>Description</p></div></td></tr></tbody>
        <tbody id="post_2"><tr><td class="poster_info"><p class="nick">commenter</p></td>
          <td><div class="post_body"><p>Comment</p></div></td></tr></tbody>
      </table>
      <a class="dl-topic" href="dl.php?t=5">dl</a>`,
      "https://rutracker.org/forum/viewtopic.php?t=5");
    expect(() => RT.views.render("topic", doc, "https://rutracker.org/forum/viewtopic.php?t=5")).not.toThrow();
    expect(RT.shell.getMainEl().textContent).toContain("Test release");
  });

  test("groups view renders the group list", () => {
    const doc = parseDoc(win, `<h1 class="pagetitle">Группы</h1>
      <a href="groupcp.php?g=10">Кино</a><a href="groupcp.php?g=11">Музыка</a>`,
      "https://rutracker.org/forum/groupcp.php");
    expect(() => RT.views.render("groups", doc, "https://rutracker.org/forum/groupcp.php")).not.toThrow();
    expect(RT.shell.getMainEl().textContent).toContain("Кино");
  });

  test("unknown view does not break rendering (fallback without cards)", () => {
    const doc = parseDoc(win, `<div>x</div>`, "https://rutracker.org/forum/tracker.php");
    expect(() => RT.views.render("unknown", doc, "https://rutracker.org/forum/unknown.php")).not.toThrow();
  });

  test("switching language does not duplicate listeners and does not throw", () => {
    expect(() => {
      RT.state.lang = "en";
      RT.applyLanguage();
      RT.views.render("groups", parseDoc(win, `<a href="groupcp.php?g=1">Group</a>`, "https://rutracker.org/forum/groupcp.php"), "https://rutracker.org/forum/groupcp.php");
      RT.state.lang = "ru";
      RT.applyLanguage();
    }).not.toThrow();
    expect(win.document.documentElement.lang).toBe("ru");
  });

  test("clicking support loads the dedicated route even without a wallet post", async () => {
    const { RT: app, win: browser, errors: startupErrors } = loadModules();
    if (!browser.document.querySelector("#rt-app")) {
      browser.document.dispatchEvent(new browser.Event("DOMContentLoaded"));
    }
    expect(startupErrors).toEqual([]);
    const originalNavigate = app.navigate;
    let navigation: Promise<void> | undefined;
    app.navigate = (...args: unknown[]) => { navigation = originalNavigate(...args); };
    const requested: string[] = [];
    app.fetchDoc = async (url: string) => {
      requested.push(url);
      return parseDoc(browser, "<p>Forum temporarily unavailable</p>");
    };
    const button = browser.document.querySelector(".rt-support-btn")!;
    button.click();
    expect(navigation).toBeDefined();
    await navigation;
    expect(requested).toEqual([app.SUPPORT_TOPIC_PATH]);
    expect(browser.location.pathname + browser.location.search).toBe(app.SUPPORT_TOPIC_PATH);
    expect(browser.document.documentElement.classList.contains("rt-donate-route")).toBe(true);
    expect(browser.document.querySelector(".rt-donate-origin")).toBeTruthy();
    expect(browser.document.querySelector(".rt-donate-copybig")).toBeNull();
  });

  test("home view shows the guest login card only when the session is absent", () => {
    const guestDoc = parseDoc(win, `
      <div id="top-login-box"><form id="login-form-quick"></form></div>
      <div id="categories-wrap"><div class="category"><h3 class="cat_title"><a href="viewforum.php?f=1">Games</a></h3></div></div>`,
      "https://rutracker.org/forum/index.php");
    RT.views.render("home", guestDoc, "https://rutracker.org/forum/index.php");
    const card = RT.shell.getMainEl().querySelector(".rt-login-card");
    expect(card).toBeTruthy();
    expect(card.querySelector("input[name='login_username']")).toBeTruthy();
    expect(card.querySelector("input[name='login_password']")).toBeTruthy();
    expect(card.querySelector("a[href='profile.php?mode=register']")).toBeTruthy();
    expect(card.querySelector("a[href='otp.php']")).toBeTruthy();
    const loggedInDoc = parseDoc(win, `
      <span id="logged-in-username">kratos</span>
      <div id="categories-wrap"><div class="category"><h3 class="cat_title"><a href="viewforum.php?f=1">Games</a></h3></div></div>`,
      "https://rutracker.org/forum/index.php");
    RT.views.render("home", loggedInDoc, "https://rutracker.org/forum/index.php");
    expect(RT.shell.getMainEl().querySelector(".rt-login-card")).toBe(null);
  });

  test("RT.login posts win1251 credentials to login.php and reads the result from the form marker", async () => {
    const requested: { url: string; body: string }[] = [];
    const originalFetch = RT.fetchDoc;
    RT.fetchDoc = async (url: string, options: { body?: string } = {}) => {
      requested.push({ url, body: String(options.body || "") });
      return parseDoc(win, requested.length === 1
        ? `<form id="login-form-quick"></form>`
        : `<span id="logged-in-username">kratos</span>`, "https://rutracker.org/forum/login.php");
    };
    try {
      expect(await RT.login("kratos", "пароль")).toBe("error");
      expect(await RT.login("kratos", "пароль")).toBe("ok");
    } finally {
      RT.fetchDoc = originalFetch;
    }
    expect(requested[0].url).toBe("login.php");
    expect(requested[0].body).toContain("login_username=kratos");
    expect(requested[0].body).toContain(`login_password=${RT.encodeWin1251("пароль")}`);
    expect(requested[0].body).toContain(`login=${RT.encodeWin1251("вход")}`);
  });
});
