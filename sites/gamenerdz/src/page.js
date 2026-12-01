// The content script on Game Nerdz's account pages (SPECIFICATIONS.md,
// section 1): the history's panel on the order list, an order's on an order.

(function (GNB) {
  "use strict";

  var query = new URL(location.href).searchParams;
  var action = query.get("action");
  var id = query.get("order_id") || "";

  var shown = null;
  if (action === "order_status") {
    shown = GNB.historyPanel();
  } else if (action === "view_order" && /^\d+$/.test(id)) {
    shown = GNB.orderPanel(id);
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
})(globalThis.GNB);
