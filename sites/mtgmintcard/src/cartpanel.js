// The panel on the cart (SPECIFICATIONS.md, section 6): Send to BAN and CSV
// for the cart's cards, read from the page on each click.

(function (MMCB, BAN) {
  "use strict";

  if (!/^\/shopping-cart\/?$/.test(location.pathname)) {
    return;
  }

  var shown = MMCB.listPanel({
    what: "cart",
    none: "No cards in your cart",
    hint: "Send your cart's cards to BAN, or save them as CSV",
    file: function () {
      return "mintcard-cart-" + BAN.ymd(BAN.today()) + ".csv";
    },
    read: function () {
      return MMCB.cartLines(document);
    },
  });

  document.body.appendChild(shown.panel.root);
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      shown.cancel();
    }
  });
})(globalThis.MMCB, globalThis.BAN);
