// The order history's lines (SPECIFICATIONS.md, section 3), one per order.

globalThis.HAB = globalThis.HAB || {};

(function (HAB, BAN) {
  "use strict";

  var NEEDED = ["items", "postage", "fee", "points", "total"];

  // cost reads what an order came to, in yen, { items, postage, fee,
  // points, total }, or { why } when its page does not add up. A canceled
  // order came to nothing.
  HAB.cost = function (order) {
    if (order.status === HAB.CANCELED) {
      return { items: 0, postage: 0, fee: 0, points: 0, total: 0 };
    }
    if (order.why) {
      return { why: order.why };
    }
    var t = order.totals;
    for (var i = 0; i < NEEDED.length; i++) {
      if (t[NEEDED[i]] === undefined) {
        return { why: "no " + NEEDED[i] + " total" };
      }
    }
    var sum = 0;
    for (var j = 0; j < order.lines.length; j++) {
      if (order.lines[j].yen === null || order.lines[j].quantity === null) {
        return { why: "a line does not read" };
      }
      sum += order.lines[j].yen;
    }
    if (sum !== t.items) {
      return { why: "its lines do not come to its Item Total" };
    }
    if (t.items + t.postage + t.fee - t.points !== t.total) {
      return { why: "its totals do not add up" };
    }
    return { items: t.items, postage: t.postage, fee: t.fee, points: t.points, total: t.total };
  };

  // orderRow reads one order into a line, date as the list gave it.
  HAB.orderRow = function (order, date) {
    var canceled = order.status === HAB.CANCELED;
    return {
      number: order.number,
      date: date || order.date,
      status: order.status,
      copies: canceled
        ? 0
        : order.lines.reduce(function (n, l) {
            return n + (l.quantity || 0);
          }, 0),
      cost: HAB.cost(order),
    };
  };

  function amount(name) {
    return function (r) {
      return r.cost.why ? "" : r.cost[name];
    };
  }

  // [header, field of a line]
  var COLUMNS = [
    ["Order Number", function (r) { return r.number; }],
    ["Order Date", function (r) { return r.date ? BAN.ymd(r.date) : ""; }],
    ["Status", function (r) { return r.status; }],
    ["Items", function (r) { return r.copies; }],
    ["Item Total (JPY)", amount("items")],
    ["Postage (JPY)", amount("postage")],
    ["Fee (JPY)", amount("fee")],
    ["Points Used", amount("points")],
    ["Total (JPY)", amount("total")],
  ];

  // historyCSV writes the lines in the order given.
  HAB.historyCSV = function (rows) {
    var lines = [COLUMNS.map(function (c) { return c[0]; })];
    rows.forEach(function (r) {
      lines.push(COLUMNS.map(function (c) { return c[1](r); }));
    });
    return BAN.csv(lines, "\n");
  };
})(globalThis.HAB, globalThis.BAN);
