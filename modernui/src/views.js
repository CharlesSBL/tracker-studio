(() => {
  "use strict";

  const RT = (window.RT = window.RT || {});
  RT.views = {
    render(route, doc, url, opts = {}) {
      RT.views.triggerTrackerSearch = null;
      if (route !== "tracker") {
        RT.shell.getFacetsEl?.()?.replaceChildren();
      }
      document.querySelectorAll(".rt-cat-popover.is-portaled").forEach((popover) => popover.remove());
      document.getElementById("rt-app")?.classList.remove("rt-cat-open");
      if (route === "home") RT.viewKit.renderHome(doc);
      else if (route === "groups") RT.viewKit.renderGroups(doc);
      else if (route === "support") RT.drawer.renderSupportPage(doc);
      else if (route === "tracker" || route === "forum" || route === "bookmarks" || route === "future") RT.viewKit.renderCatalog(route, doc, url, opts);
      else if (route === "topic") RT.viewKit.renderTopic(doc);
    }
  };

})();
