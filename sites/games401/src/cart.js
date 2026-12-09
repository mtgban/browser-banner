// The cart (SPECIFICATIONS.md, section 5), as the store's cart endpoint
// answers it: its lines, priced in the cents it charges.

globalThis.G4B = globalThis.G4B || {};

(function (G4B) {
  "use strict";

  G4B.CART_URL = "/cart.js";
  G4B.EMPTY = "Your cart is empty";
  G4B.NOT_CAD = "Your cart is not priced in Canadian dollars; nothing read";
  G4B.WHOLE_CART = "a discount on the whole cart";

  function count(n) {
    return typeof n === "number" && isFinite(n) && Math.floor(n) === n && n >= 0;
  }

  // cartRows reads the cart's answer into { rows, unreadable, discounted }:
  // rows as G4B.cardLines reads them, each at what a copy costs once its own
  // discounts are taken; discounted, whether a discount on the whole cart,
  // which no line's price holds, may come off them. A cart in another
  // currency is refused.
  G4B.cartRows = function (cart) {
    if (!cart || !Array.isArray(cart.items)) {
      throw new Error("401 Games did not send the cart");
    }
    if (cart.currency !== "CAD") {
      throw new Error(G4B.NOT_CAD);
    }
    var rows = [];
    var unreadable = 0;
    cart.items.forEach(function (i) {
      var handle = i && typeof i.handle === "string" && /^[a-z0-9-]+$/.test(i.handle) ? i.handle : "";
      if (!handle || !count(i.variant_id) || !count(i.quantity) || !i.quantity || !count(i.final_price)) {
        unreadable++;
        return;
      }
      rows.push({
        handle: handle,
        variant: String(i.variant_id),
        title: [i.product_title, i.variant_title].filter(Boolean).join(" - "),
        quantity: i.quantity,
        each: i.final_price,
      });
    });
    var whole = cart.cart_level_discount_applications;
    return { rows: rows, unreadable: unreadable, discounted: !Array.isArray(whole) || whole.length > 0 };
  };

  // readCart asks the store for the cart.
  G4B.readCart = function () {
    return G4B.getJSON(G4B.CART_URL).then(G4B.cartRows);
  };
})(globalThis.G4B);
