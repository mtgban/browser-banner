// The cart (SPECIFICATIONS.md, section 7): its lines as BigCommerce's own
// cart endpoint lists them, read into the rows an order's are.

globalThis.GNB = globalThis.GNB || {};

(function (GNB) {
  "use strict";

  GNB.CART = "/api/storefront/carts";
  GNB.EMPTY = "Your cart is empty";

  // cents reads a price the endpoint gives in dollars, 0.3, or null.
  function cents(value) {
    if (typeof value !== "number" || !isFinite(value) || value < 0) {
      return null;
    }
    var c = Math.round(value * 100);
    return Math.abs(value * 100 - c) < 1e-6 ? c : null;
  }

  // cartIn reads the endpoint's answer, a list of carts holding one or none,
  // into { lines, unreadable, other, currency, why }: each line { title,
  // quantity, each, product, sku } as an order's are, each a copy's price
  // before discounts; other what is not a physical product; why what leaves
  // every price empty.
  GNB.cartIn = function (carts) {
    var cart = Array.isArray(carts) && carts.length ? carts[0] : null;
    var read = { lines: [], unreadable: 0, other: 0, currency: "", why: "" };
    if (!cart) {
      return read;
    }
    var items = cart.lineItems || {};
    read.currency = (cart.currency && cart.currency.code) || "";
    ["digitalItems", "giftCertificates", "customItems"].forEach(function (group) {
      read.other += Array.isArray(items[group]) ? items[group].length : 0;
    });
    // An order-wide promotion is in the cart's own discountAmount alone.
    var discounted = cart.discountAmount > 0;
    (items.physicalItems || []).forEach(function (item) {
      var each = item ? cents(item.listPrice) : null;
      var ok = item && typeof item.name === "string" && typeof item.sku === "string" &&
        Number.isInteger(item.quantity) && item.quantity > 0 && each !== null;
      if (!ok) {
        read.unreadable++;
        return;
      }
      if (item.discountAmount || item.couponAmount) {
        discounted = true;
      }
      read.lines.push({ title: item.name, quantity: item.quantity, each: each, product: String(item.productId), sku: item.sku });
    });
    read.why = read.currency !== "USD" ? "the cart is in " + (read.currency || "no currency") : discounted ? "a discount the lines do not show" : "";
    return read;
  };

  // readCart asks the store for the cart, with the visitor's session.
  GNB.readCart = function () {
    return fetch(GNB.CART, {
      credentials: "same-origin",
      signal: GNB.net.deadline(),
      headers: { Accept: "application/json" },
    })
      .then(GNB.net.check)
      .then(function (response) {
        return response.json();
      })
      .then(GNB.cartIn)
      .catch(GNB.net.timedOut);
  };

  // cartLines reads a cart, with products from GNB.products, as an order's
  // lines are read: what is not a physical product is counted with the
  // other games, and a cart in another currency or under a discount has no
  // prices.
  GNB.cartLines = function (cart, products) {
    var r = GNB.orderLines(cart, products);
    r.left.other += cart.other;
    if (cart.why) {
      r.lines.forEach(function (l) {
        l.price = null;
      });
      r.unpriced = r.lines.length;
      r.why = cart.why;
    }
    return r;
  };
})(globalThis.GNB);
