// An order's cards (SPECIFICATIONS.md, section 4): one line per Magic single,
// its title split into the columns mtgban's upload reads, with the TCGplayer
// id the catalogue gives it where the catalogue names the same card.

globalThis.GNB = globalThis.GNB || {};

(function (GNB, BAN) {
  "use strict";

  // A Magic product's SKU starts MTG-; another game's does not (SCR- is
  // Sorcery's).
  GNB.MAGIC = /^MTG-/;

  GNB.SHORT = "The order's lines do not come to its subtotal; nothing read";

  // folded is a card name to compare by: its accents, case and spacing gone.
  function folded(name) {
    return String(name).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
  }

  // sameCard says whether the catalogue's name is the card a title names:
  // the catalogue writes the title's words after it, "Swamp (Showcase)".
  GNB.sameCard = function (catalogued, name) {
    var bare = String(catalogued);
    while (/ \([^()]*\)$/.test(bare)) {
      bare = bare.replace(/ \([^()]*\)$/, "");
    }
    return !!name && folded(bare) === folded(name);
  };

  // The labels of an order's totals. Discount, Coupon Code and Grand total
  // are BigCommerce's, read on Star City Games' orders; no other is known.
  function kindOf(label) {
    if (label === "Discount" || /^Coupon Code \(.*\)$/.test(label)) {
      return "discount";
    }
    return { Subtotal: "subtotal", Shipping: "shipping", Tax: "tax", "Store Credit": "credit", "Grand total": "grand" }[label] || "";
  }

  // totals reads an order's totals, { subtotal, discount, shipping, tax,
  // credit, grand }, in cents, discount and credit as what they took off,
  // grand null where the page has none. Or { why }: a label not known, an
  // amount that does not read, or lines that do not come to the subtotal.
  GNB.totals = function (order) {
    var sums = { subtotal: 0, discount: 0, shipping: 0, tax: 0, credit: 0, grand: 0 };
    var seen = Object.create(null);
    for (var i = 0; i < order.totals.length; i++) {
      var label = order.totals[i][0];
      var kind = kindOf(label);
      if (!kind || order.totals[i][1] === null) {
        return { why: 'a "' + label + '" total' };
      }
      sums[kind] += order.totals[i][1];
      seen[kind] = true;
    }
    if (!seen.subtotal) {
      return { why: "no subtotal" };
    }
    if (order.unreadable || GNB.listed(order) !== sums.subtotal) {
      return { why: "lines that do not come to its subtotal" };
    }
    sums.discount = 0 - sums.discount;
    sums.credit = 0 - sums.credit;
    if (!seen.grand) {
      sums.grand = null;
    }
    return sums;
  };

  // listed is what an order's lines come to at the prices they list.
  GNB.listed = function (order) {
    return order.lines.reduce(function (n, l) {
      return n + l.quantity * l.each;
    }, 0);
  };

  // check refuses an order whose every line reads and whose lines do not
  // come to its subtotal: the page is then not the whole order.
  GNB.check = function (order) {
    for (var i = 0; i < order.totals.length; i++) {
      if (order.totals[i][0] === "Subtotal" && !order.unreadable && order.totals[i][1] !== GNB.listed(order)) {
        throw new Error(GNB.SHORT);
      }
    }
  };

  // orderLines reads an order's lines, with products from GNB.products, into
  // { lines, left, unpriced, unnamed, untold, why }: the lines kept, in the
  // page's order; what was left out and why; how many have no price, and
  // why; how many have no id; how many were read from their title alone. A
  // line's own SKU, where it has one (the cart's, or the invoice's), says its
  // game; else the catalogue's does. A line with neither is read from its
  // title, where that splits, its game unconfirmed. Prices are the page's,
  // where nothing in the totals came off the items.
  GNB.orderLines = function (order, products) {
    var left = { other: 0, unlisted: 0, unreadable: order.unreadable || 0 };
    var t = order.totals ? GNB.totals(order) : {};
    var why = t.why ? "an order with " + t.why : t.discount ? "a discount the lines do not show" : "";
    var lines = [];
    var untold = 0;
    order.lines.forEach(function (row) {
      var product = products[row.product];
      var sku = row.sku || (product ? product.sku : "");
      if (sku && !GNB.MAGIC.test(sku)) {
        left.other++;
        return;
      }
      var card = GNB.split(row.title, sku || null);
      if (!sku) {
        if (!card) {
          left.unlisted++;
          return;
        }
        untold++;
      }
      if (!card) {
        left.unreadable++;
        return;
      }
      lines.push({
        title: row.title,
        id: product && product.tid && GNB.sameCard(product.name, card.name) ? product.tid : "",
        name: card.name,
        set: card.set,
        variant: card.variant,
        finish: card.finish,
        condition: card.condition,
        quantity: row.quantity,
        price: why ? null : row.each,
      });
    });
    var unpriced = lines.filter(function (l) {
      return l.price === null;
    }).length;
    return {
      lines: lines,
      left: left,
      unpriced: unpriced,
      unnamed: lines.filter(function (l) {
        return !l.id;
      }).length,
      untold: untold,
      why: unpriced ? why : "",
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
    ["Quantity", function (l) { return l.quantity; }],
    ["Price", function (l) { return l.price === null ? "" : BAN.decimal(l.price); }],
    ["Title", function (l) { return l.title; }],
  ];

  GNB.orderCSV = function (lines) {
    var rows = [COLUMNS.map(function (c) { return c[0]; })];
    lines.forEach(function (l) {
      rows.push(COLUMNS.map(function (c) { return c[1](l); }));
    });
    return BAN.csv(rows, "\n");
  };
})(globalThis.GNB, globalThis.BAN);
