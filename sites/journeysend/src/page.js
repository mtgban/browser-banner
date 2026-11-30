// The content script on Journey's End Games' account pages: the history's
// panel on the order list, an order's panel on an order. The pages are one
// app that changes its address without loading, so the panel follows the
// address, and stays the history's while the history walks the orders.

(function (JEB) {
  "use strict";

  // WATCH is how often the address is looked at.
  var WATCH = 500;

  var LIST = /^\/orders\/?$/;
  var ORDER = /^\/orders\/\d+\/?$/;

  var order = JEB.orderPanel();
  var list = JEB.historyPanel();
  var shown = null;
  var path = "";

  function route(at) {
    if (LIST.test(at)) {
      return list;
    }
    return ORDER.test(at) ? order : null;
  }

  function follow() {
    var wanted = list.walking() ? list : route(location.pathname);
    if (location.pathname !== path) {
      path = location.pathname;
      order.reset();
    }
    if (shown !== wanted) {
      if (shown) {
        shown.panel.root.remove();
      }
      shown = wanted;
    }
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
})(globalThis.JEB);
