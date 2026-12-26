// An order's cards (SPECIFICATIONS.md, section 4): one line per Magic
// single, its title split into the columns mtgban's upload reads, with the
// TCGplayer id the store tags it with.

globalThis.JEB = globalThis.JEB || {};

(function (JEB, BAN) {
  "use strict";

  // SINGLE is the product type the store gives a Magic single.
  JEB.SINGLE = "Magic the Gathering Single";

  // orderLines reads an order's lines, with products from JEB.products,
  // into { lines, left, unpriced, short }: the lines kept, in the page's
  // order; what was left out and why; how many lines have no price; and
  // where the lines that read come to less than the subtotal, as orderIn's.
  JEB.orderLines = function (order, products) {
    var left = { other: 0, unlisted: 0, unreadable: order.unreadable || 0 };
    var lines = [];
    order.lines.forEach(function (row) {
      var product = products[row.handle];
      if (!product) {
        left.unlisted++;
        return;
      }
      if (product.type !== JEB.SINGLE) {
        left.other++;
        return;
      }
      var card = JEB.split(row.title);
      if (!card) {
        left.unreadable++;
        return;
      }
      var each = row.each;
      if (each === null && row.total !== null && row.total % row.quantity === 0) {
        each = row.total / row.quantity;
      }
      lines.push({
        title: row.title,
        id: product.tid,
        name: card.name,
        set: card.set,
        variant: card.variant,
        finish: card.finish,
        condition: card.condition,
        language: card.language,
        quantity: row.quantity,
        price: each,
      });
    });
    return {
      lines: lines,
      left: left,
      unpriced: lines.filter(function (l) {
        return l.price === null;
      }).length,
      short: order.short || null,
    };
  };

  // [header, field of a line], named so mtgban's upload reads each: the id
  // column by "tcgplayer product" and "id". Title is read by no rule.
  var COLUMNS = [
    ["TCGplayer Product ID", function (l) { return l.id; }],
    ["Name", function (l) { return l.name; }],
    ["Set", function (l) { return l.set; }],
    ["Variant", function (l) { return l.variant; }],
    ["Finish", function (l) { return l.finish; }],
    ["Condition", function (l) { return l.condition; }],
    ["Language", function (l) { return l.language; }],
    ["Quantity", function (l) { return l.quantity; }],
    ["Price", function (l) { return l.price === null ? "" : BAN.decimal(l.price); }],
    ["Title", function (l) { return l.title; }],
  ];

  JEB.orderCSV = function (lines) {
    var rows = [COLUMNS.map(function (c) { return c[0]; })];
    lines.forEach(function (l) {
      rows.push(COLUMNS.map(function (c) { return c[1](l); }));
    });
    return BAN.csv(rows, "\n");
  };
})(globalThis.JEB, globalThis.BAN);
