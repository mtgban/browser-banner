// The panel on the cart (SPECIFICATIONS.md, section 7): Send to BAN and CSV
// for the cart's Magic singles, the cart read afresh on each click.

(function (GNB, BAN) {
  "use strict";

  if (!/^\/cart\.php$/.test(location.pathname)) {
    return;
  }

  var shown = GNB.listPanel({
    what: "cart",
    none: "No Magic singles in your cart",
    hint: "Send your cart's Magic singles to BAN, or save them as CSV",
    file: function () {
      return "gamenerdz-cart-" + BAN.ymd(BAN.today()) + ".csv";
    },
    // read asks the store for the cart and the catalogue for its products.
    read: function (alive) {
      var cart;
      return GNB.readCart()
        .then(function (got) {
          if (!alive()) {
            return null;
          }
          cart = got;
          if (!cart.lines.length && !cart.unreadable && !cart.other) {
            throw new Error(GNB.EMPTY);
          }
          return GNB.products(cart.lines.map(function (l) {
            return l.product;
          }), alive);
        })
        .then(function (products) {
          return products && alive() ? GNB.cartLines(cart, products) : null;
        });
    },
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      shown.cancel();
    }
  });
  document.body.appendChild(shown.panel.root);
})(globalThis.GNB, globalThis.BAN);
