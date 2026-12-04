// The panel on ManaPool (SPECIFICATIONS.md, section 4).
//
// ManaPool moves between its own pages without loading them, and a content
// script runs only when a page loads. So this runs on every page and follows
// the address: the order history, an order and the cart get their panels,
// and leaving one takes its panel away and stops what it started.

(function (MPB) {
  "use strict";

  // How often the address is looked at.
  var WATCH = 500;

  var shown = null;

  // route is the panel a path gets, or null.
  function route(path) {
    if (/^\/settings\/orders\/?$/.test(path)) {
      return MPB.historyPanel;
    }
    var id = /^\/settings\/orders\/(suborder\/)?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/?$/.exec(path);
    if (id) {
      return function () {
        return (id[1] ? MPB.packagePanel : MPB.orderPanel)(id[2]);
      };
    }
    return /^\/cart\/?$/.test(path) ? MPB.cartPanel : null;
  }

  function follow() {
    var path = location.pathname;
    var wanted = route(path);
    if (shown && (shown.path !== path || !wanted)) {
      shown.leave();
      shown = null;
    }
    if (wanted && !shown) {
      shown = wanted();
      shown.path = path;
    }
    // ManaPool redraws its page as it goes, so the panel is put back if a
    // redraw took it.
    if (shown && !shown.panel.root.isConnected) {
      document.body.appendChild(shown.panel.root);
    }
    if (shown && shown.refresh) {
      shown.refresh();
    }
  }

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && shown && !MPB.keying) {
      shown.cancel();
    }
  });
  follow();
  setInterval(follow, WATCH);
})(globalThis.MPB);
