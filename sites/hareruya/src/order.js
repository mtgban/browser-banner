// An order's cards (SPECIFICATIONS.md, section 4): one line per card, its
// product line split into the columns mtgban's upload reads.

globalThis.HAB = globalThis.HAB || {};

(function (HAB, BAN) {
  "use strict";

  // orderLines reads an order's lines into { lines, left, unpriced, unread }:
  // one line per row with copies, in the page's order; what was left out
  // and why; how many lines have no price, rate being yen per dollar or
  // null; and how many carry words the splitter does not read.
  HAB.orderLines = function (order, rate) {
    var left = { none: 0, unreadable: 0 };
    var lines = [];
    order.lines.forEach(function (row) {
      if (row.quantity === 0) {
        left.none++;
        return;
      }
      var card = HAB.split(row.title);
      if (!row.quantity || row.yen === null || !card.name) {
        left.unreadable++;
        return;
      }
      var each = row.yen / row.quantity;
      lines.push({
        title: row.title,
        name: card.name,
        set: card.set,
        variant: card.variant,
        finish: card.finish,
        condition: card.condition,
        language: card.language,
        quantity: row.quantity,
        yen: each,
        price: HAB.toCents(each, rate),
        unread: card.unread,
      });
    });
    return {
      lines: lines,
      left: left,
      unpriced: lines.filter(function (l) {
        return l.price === null;
      }).length,
      unread: lines.filter(function (l) {
        return l.unread;
      }).length,
    };
  };

  // yen writes a copy's yen, to the sen where a row's total does not part
  // evenly between its copies.
  function yen(n) {
    return Number.isInteger(n) ? String(n) : n.toFixed(2);
  }

  // [header, field of a line], named so mtgban's upload reads each. Variant
  // carries the collector number with the line's other words, since the
  // upload reads one column for both. Yen and Title are read by no rule.
  var COLUMNS = [
    ["Name", function (l) { return l.name; }],
    ["Set", function (l) { return l.set; }],
    ["Variant", function (l) { return l.variant; }],
    ["Finish", function (l) { return l.finish; }],
    ["Condition", function (l) { return l.condition; }],
    ["Language", function (l) { return l.language; }],
    ["Quantity", function (l) { return l.quantity; }],
    ["Price", function (l) { return l.price === null ? "" : BAN.decimal(l.price); }],
    ["Yen", function (l) { return yen(l.yen); }],
    ["Title", function (l) { return l.title; }],
  ];

  HAB.orderCSV = function (lines) {
    var rows = [COLUMNS.map(function (c) { return c[0]; })];
    lines.forEach(function (l) {
      rows.push(COLUMNS.map(function (c) { return c[1](l); }));
    });
    return BAN.csv(rows, "\n");
  };
})(globalThis.HAB, globalThis.BAN);
