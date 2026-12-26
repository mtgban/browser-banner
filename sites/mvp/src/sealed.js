// An order's Magic sealed products and their CSV (SPECIFICATIONS.md, section
// 4): each line's title with the store's own decoration taken off, the name
// mtgban's upload looks for among its sealed products.

globalThis.MVPB = globalThis.MVPB || {};

(function (MVPB, BAN) {
  "use strict";

  // A Magic sealed product's SKU starts CGM and the year it came out; a
  // Magic single's starts CGMTGSNGL.
  var SEALED = /^CGM\d{2}/;
  var SINGLE = /^CGMTGSNGL/;
  // The line the store adds for a second shipment, at no price.
  var SHIPMENT = /^GENERALADDSHIP/;

  // The decoration: leading flags, "* ALLOCATED * FIRST FLASH *"; a trailing
  // one, "*LIMITED FIRST FLASH PRICE*"; the brand, "MTG Magic the
  // Gathering"; and the count of packs, " - 12 packs", " - 45 packs / 12
  // cards". The brand's Magic stays where it is part of the set's own name:
  // Magic Origins, and the core sets Magic 2010 to Magic 2015.
  var FLAGS = /^(?:\s*\*\s*[A-Z_][A-Z_ ]*)+\*\s*/;
  var FLAG = /\s*\*[A-Z_][A-Z_ ]*\*\s*$/;
  var BRAND = /^(?:MTG\s+)?(?:Magic\s+(?!Origins\b|201[0-5]\b))?(?:the\s+Gathering\s+)?/i;
  var PACKS = /\s+-\s+\d+\s+(?:booster\s+)?packs\b.*$/i;

  // sealedName is a title without the store's decoration.
  MVPB.sealedName = function (title) {
    return title.replace(FLAGS, "").replace(FLAG, "").replace(BRAND, "").replace(PACKS, "").replace(/\s+/g, " ").trim();
  };

  // orderLines reads an order into { lines, left, short, miscounted }: one
  // line per Magic sealed product, at the price each the order lists; how
  // many of what else were left out; and, where the lines that read do not
  // come to the order's total or items, { lines, total } of each, total
  // null where the page gives none.
  MVPB.orderLines = function (order) {
    var left = { singles: 0, other: 0, unreadable: 0 };
    var lines = [];
    var sum = 0;
    var count = 0;
    order.lines.forEach(function (l) {
      if (!l) {
        left.unreadable++;
        return;
      }
      sum += l.total;
      count += l.ordered;
      if (SHIPMENT.test(l.sku) && l.price === 0) {
        return;
      }
      if (SINGLE.test(l.sku)) {
        left.singles += l.ordered;
        return;
      }
      if (!SEALED.test(l.sku)) {
        left.other += l.ordered;
        return;
      }
      var name = MVPB.sealedName(l.title);
      if (!name) {
        left.unreadable++;
        return;
      }
      lines.push({ name: name, title: l.title, sku: l.sku, quantity: l.ordered, price: l.price });
    });
    return {
      lines: lines,
      left: left,
      short: sum !== order.total ? { lines: sum, total: order.total } : null,
      miscounted: count !== order.count ? { lines: count, total: order.count } : null,
    };
  };

  // [header, field of a line]: the columns mtgban's upload reads, Set left
  // empty so a name is looked for among sealed products; then the store's
  // own title and SKU, under headers no rule of the upload reads.
  var COLUMNS = [
    ["Name", function (l) { return l.name; }],
    ["Set", function () { return ""; }],
    ["Condition", function () { return "Sealed"; }],
    ["Quantity", function (l) { return l.quantity; }],
    ["Price", function (l) { return BAN.decimal(l.price); }],
    ["MVP Title", function (l) { return BAN.csvText(l.title); }],
    ["MVP Item", function (l) { return l.sku; }],
  ];

  MVPB.orderCSV = function (lines) {
    var rows = [COLUMNS.map(function (c) { return c[0]; })];
    lines.forEach(function (l) {
      rows.push(COLUMNS.map(function (c) { return c[1](l); }));
    });
    return BAN.csv(rows, "\n");
  };
})(globalThis.MVPB, globalThis.BAN);
