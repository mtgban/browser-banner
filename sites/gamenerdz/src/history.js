// The order history's lines (SPECIFICATIONS.md, section 5), one per order.
// Game Nerdz lists an order at what was left to pay after store credit, so
// what it came to is read off the order's own totals.

globalThis.GNB = globalThis.GNB || {};

(function (GNB, BAN) {
  "use strict";

  // cost is what an order came to, { subtotal, discount, shipping, tax,
  // credit, total }, in cents: total the subtotal less the discount, with
  // shipping and tax, store credit included. Or { why }: totals that do not
  // read, or do not come to what the page says was left to pay.
  GNB.cost = function (order) {
    var t = GNB.totals(order);
    if (t.why) {
      return t;
    }
    var total = t.subtotal - t.discount + t.shipping + t.tax;
    var paid = total - t.credit;
    if (order.total === null || paid !== order.total || (t.grand !== null && t.grand !== paid)) {
      return { why: "totals that do not come to its order total" };
    }
    return { subtotal: t.subtotal, discount: t.discount, shipping: t.shipping, tax: t.tax, credit: t.credit, total: total };
  };

  // orderRow reads one order into a line, date and status as the list gave
  // them. Items are the copies of every line, counted only where every line
  // reads.
  GNB.orderRow = function (order, listed) {
    return {
      number: order.number,
      date: listed.date,
      status: order.status || listed.status,
      items: order.unreadable ? null : order.lines.reduce(function (n, l) {
        return n + l.quantity;
      }, 0),
      cost: GNB.cost(order),
    };
  };

  function amount(name) {
    return function (r) {
      return r.cost.why ? "" : BAN.decimal(r.cost[name]);
    };
  }

  // [header, field of a line]
  var COLUMNS = [
    ["Order Number", function (r) { return r.number; }],
    ["Order Date", function (r) { return BAN.ymd(r.date); }],
    ["Status", function (r) { return r.status; }],
    ["Items", function (r) { return r.items === null ? "" : r.items; }],
    ["Subtotal", amount("subtotal")],
    ["Discount", amount("discount")],
    ["Shipping", amount("shipping")],
    ["Tax", amount("tax")],
    ["Store Credit", amount("credit")],
    ["Total", amount("total")],
  ];

  // historyCSV writes the lines in the order given.
  GNB.historyCSV = function (rows) {
    var lines = [COLUMNS.map(function (c) { return c[0]; })];
    rows.forEach(function (r) {
      lines.push(COLUMNS.map(function (c) { return c[1](r); }));
    });
    return BAN.csv(lines, "\n");
  };
})(globalThis.GNB, globalThis.BAN);
