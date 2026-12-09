// The content script on 401 Games (SPECIFICATIONS.md, section 1): the
// account page's panel, and the cart's. The account page draws its orders
// after it loads and again as it pages them, so each order's buttons are put
// back every WATCH ms.

(function (G4B) {
  "use strict";

  var WATCH = 1000;

  var shown = null;
  if (/^\/account\/?$/.test(location.pathname)) {
    shown = G4B.accountPanel();
  } else if (/^\/cart\/?$/.test(location.pathname)) {
    shown = G4B.cartPanel();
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
  if (shown.refresh) {
    shown.refresh();
    setInterval(shown.refresh, WATCH);
  }
})(globalThis.G4B);
