// The two histories' CSV (SPECIFICATIONS.md, section 3): one line an order,
// as the list shows it.

globalThis.ABUB = globalThis.ABUB || {};

(function (ABUB, BAN) {
  "use strict";

  // [header, field of a line], by kind.
  var COLUMNS = {
    orders: [
      ["Order Number", function (r) { return r.number; }],
      ["Order Date", function (r) { return BAN.ymd(r.date); }],
      ["Status", function (r) { return BAN.csvText(r.status); }],
      ["Total", function (r) { return BAN.decimal(r.total); }],
      ["Points", function (r) { return r.points; }],
    ],
    buylist: [
      ["Buylist Number", function (r) { return r.number; }],
      ["Buylist Date", function (r) { return BAN.ymd(r.date); }],
      ["Status", function (r) { return BAN.csvText(r.status); }],
      ["Total", function (r) { return BAN.decimal(r.total); }],
      ["Payment Type", function (r) { return BAN.csvText(r.payment); }],
    ],
  };

  // historyCSV writes the lines of kind in the order given.
  ABUB.historyCSV = function (kind, rows) {
    var columns = COLUMNS[kind];
    var lines = [columns.map(function (c) { return c[0]; })];
    rows.forEach(function (r) {
      lines.push(columns.map(function (c) { return c[1](r); }));
    });
    return BAN.csv(lines, "\n");
  };
})(globalThis.ABUB, globalThis.BAN);
