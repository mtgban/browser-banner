// The panel on the storefront's cart (SPECIFICATIONS.md, section 7): Send
// to BAN and CSV for the cart's Magic singles, the cart read afresh on each
// click.

(function (JEB, BAN) {
  "use strict";

  if (!/^\/cart\/?$/.test(location.pathname)) {
    return;
  }

  var shown = JEB.listPanel({
    what: "cart",
    none: "No Magic singles in your cart",
    hint: "Send your cart's Magic singles to BAN, or save them as CSV",
    file: function () {
      return "journeysend-cart-" + BAN.ymd(BAN.today()) + ".csv";
    },
    // read asks the shop for the cart and the catalogue for its products.
    read: function (alive) {
      var cart;
      return JEB.readCart()
        .then(function (got) {
          if (!alive()) {
            return null;
          }
          cart = got;
          if (!cart.lines.length && !cart.unreadable) {
            throw new Error(JEB.EMPTY);
          }
          return JEB.products(cart.lines.map(function (l) {
            return l.handle;
          }), alive);
        })
        .then(function (products) {
          if (!products || !alive()) {
            return null;
          }
          var r = JEB.orderLines(cart, products);
          r.why = cart.currency === "USD" ? "" : "the cart is in " + (cart.currency || "no currency");
          return r;
        });
    },
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      shown.cancel();
    }
  });
  document.body.appendChild(shown.panel.root);
})(globalThis.JEB, globalThis.BAN);
