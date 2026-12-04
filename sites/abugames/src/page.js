// The content script on ABU Games: each list's panel on its page. The site
// is one app that changes its address without loading, so the panel follows
// the address, stays up while it walks a list, and stays on the app's error
// page, where a walk the app left says why it stopped.

(function (ABUB) {
  "use strict";

  // WATCH is how often the address is looked at.
  var WATCH = 500;
  var ERROR = /^\/error(?:\/|$)/;

  var panels = { orders: ABUB.historyPanel("orders"), buylist: ABUB.historyPanel("buylist") };
  var shown = null;

  function route(at) {
    for (var kind in panels) {
      if (ABUB.KINDS[kind].path.test(at)) {
        return panels[kind];
      }
    }
    return ERROR.test(at) ? shown : null;
  }

  function follow() {
    var wanted = shown && shown.walking() ? shown : route(location.pathname);
    if (shown !== wanted && shown) {
      shown.panel.root.remove();
    }
    shown = wanted;
    if (shown && !shown.panel.root.isConnected) {
      document.body.appendChild(shown.panel.root);
    }
  }

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && shown) {
      shown.cancel();
    }
  });
  follow();
  setInterval(follow, WATCH);
})(globalThis.ABUB);
