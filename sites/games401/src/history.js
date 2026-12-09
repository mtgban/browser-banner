// The order history as CSV (SPECIFICATIONS.md, section 4): one line per
// order, its amounts as the list shows them, in Canadian dollars.

globalThis.G4B = globalThis.G4B || {};

(function (G4B, BAN) {
  "use strict";

  // historyRow is an order's line, or null where its amounts do not read:
  // one missing, or one the store does not name.
  G4B.historyRow = function (order) {
    if (!order.named || order.subtotal === null || order.shipping === null || order.grand === null) {
      return null;
    }
    return {
      number: order.number,
      date: order.date,
      items: order.items,
      subtotal: order.subtotal,
      shipping: order.shipping,
      total: order.grand,
      payment: order.payment,
      fulfillment: order.fulfillment,
    };
  };

  var COLUMNS = [
    ["Order Number", function (r) { return r.number; }],
    ["Order Date", function (r) { return BAN.ymd(r.date); }],
    ["Items", function (r) { return r.items; }],
    ["Subtotal", function (r) { return BAN.decimal(r.subtotal); }],
    ["Shipping", function (r) { return BAN.decimal(r.shipping); }],
    ["Total", function (r) { return BAN.decimal(r.total); }],
    ["Currency", function () { return "CAD"; }],
    ["Payment", function (r) { return BAN.csvText(r.payment); }],
    ["Fulfillment", function (r) { return BAN.csvText(r.fulfillment); }],
  ];

  G4B.historyCSV = function (rows) {
    var out = [COLUMNS.map(function (c) { return c[0]; })];
    rows.forEach(function (r) {
      out.push(COLUMNS.map(function (c) { return c[1](r); }));
    });
    return BAN.csv(out, "\n");
  };
})(globalThis.G4B, globalThis.BAN);
