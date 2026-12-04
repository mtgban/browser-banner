// The content script on MVP's account pages (SPECIFICATIONS.md, section 1):
// the history's panel on My Orders, an order's on its details.

(function (MVPB) {
  "use strict";

  var order = /^\/OrderDetails\/([A-Z0-9]+)\/?$/i.exec(location.pathname);
  var shown = null;
  if (/^\/MyOrders\/?$/i.test(location.pathname)) {
    shown = MVPB.historyPanel();
  } else if (order) {
    shown = MVPB.orderPanel(order[1].toUpperCase());
  }
  if (!shown) {
    return;
  }
  document.body.appendChild(shown.panel.root);
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      shown.cancel();
    }
  });
})(globalThis.MVPB);
