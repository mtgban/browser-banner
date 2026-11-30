// The storefront's cart (SPECIFICATIONS.md, section 7): its lines as the
// shop's own cart endpoint lists them, read into the rows an order's are.

globalThis.JEB = globalThis.JEB || {};

(function (JEB, BAN) {
  "use strict";

  var net = BAN.net("Journey's End Games");

  JEB.CART = "/cart.js";
  JEB.EMPTY = "Your cart is empty";

  // cartIn reads the cart endpoint's answer into { lines, unreadable,
  // currency }, each line { title, handle, quantity, each, total } as an
  // order's are: a copy's price and the line's, before discounts, in cents,
  // or null where the cart is not in dollars.
  JEB.cartIn = function (cart) {
    var dollars = cart.currency === "USD";
    var lines = [];
    var unreadable = 0;
    (cart.items || []).forEach(function (item) {
      var ok = item && typeof item.product_title === "string" && typeof item.handle === "string" &&
        Number.isInteger(item.quantity) && item.quantity > 0 && Number.isInteger(item.price) && item.price >= 0;
      if (!ok) {
        unreadable++;
        return;
      }
      lines.push({
        title: JEB.clean(item.product_title),
        handle: item.handle,
        quantity: item.quantity,
        each: dollars ? item.price : null,
        total: dollars ? item.price * item.quantity : null,
      });
    });
    return { lines: lines, unreadable: unreadable, currency: cart.currency || "" };
  };

  // readCart asks the shop for the cart, with the visitor's session.
  JEB.readCart = function () {
    return fetch(JEB.CART, {
      credentials: "same-origin",
      signal: net.deadline(),
      headers: { Accept: "application/json" },
    })
      .then(net.check)
      .then(function (response) {
        return response.json();
      })
      .then(JEB.cartIn)
      .catch(net.timedOut);
  };
})(globalThis.JEB, globalThis.BAN);
