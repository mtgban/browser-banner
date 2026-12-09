// The cart's panel (SPECIFICATIONS.md, section 5): Send to BAN and CSV for
// the cart's Magic singles, the cart read afresh on each click.

globalThis.G4B = globalThis.G4B || {};

(function (G4B, BAN) {
  "use strict";

  G4B.cartPanel = function () {
    var panel = G4B.panel();
    var actions = G4B.cardActions(panel);
    var o = {
      what: "cart",
      none: "No Magic singles in your cart",
      file: function () {
        return "401games-cart-" + BAN.ymd(BAN.today()) + ".csv";
      },
      // read asks for the cart, then its products, then the day's rate.
      read: function (alive) {
        var cart = null;
        var products = null;
        return G4B.readCart()
          .then(function (got) {
            if (!alive()) {
              return null;
            }
            cart = got;
            if (!cart.rows.length && !cart.unreadable) {
              throw new Error(G4B.EMPTY);
            }
            return G4B.products(cart.rows.map(function (r) {
              return r.handle;
            }), alive);
          })
          .then(function (got) {
            products = got;
            return products && alive() ? G4B.fetchRate() : null;
          })
          .then(function (rate) {
            if (!products || !alive()) {
              return null;
            }
            var r = G4B.cardLines(cart.rows, products, cart.discounted ? null : rate);
            r.left.unreadable += cart.unreadable;
            if (cart.discounted) {
              r.why = G4B.WHOLE_CART;
            }
            return r;
          });
      },
    };
    panel.actions.appendChild(G4B.control("ban-go ban-send", "Send to BAN", function () {
      actions.send(o);
    }));
    panel.actions.appendChild(G4B.control("ban-go ban-csv", "CSV", function () {
      actions.save(o);
    }));
    panel.hint("Send your cart's Magic singles to BAN, or save them as CSV");
    return { panel: panel, cancel: actions.cancel };
  };
})(globalThis.G4B, globalThis.BAN);
