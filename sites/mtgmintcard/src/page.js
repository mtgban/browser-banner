// The content script on MTGMintCard's account pages: the history's panel on
// the order history, a record's on a purchase or a sale. Each page is drawn
// on the server, so the panel is chosen once.

(function (MMCB) {
  "use strict";

  var PANELS = {
    "/account-order-history": MMCB.historyPanel,
    "/account-history-info": MMCB.orderPanel,
    "/buylist-account-history-info": MMCB.salePanel,
  };

  var path = location.pathname.replace(/\/+$/, "");
  if (!PANELS.hasOwnProperty(path)) {
    return;
  }
  var shown = PANELS[path]();
  document.body.appendChild(shown.panel.root);
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      shown.cancel();
    }
  });
})(globalThis.MMCB);
