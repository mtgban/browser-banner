// A purchase's cards and a sale's (SPECIFICATIONS.md, sections 3 and 4):
// one line per card, its name split into the columns
// mtgban's upload reads, and their CSV.

globalThis.MMCB = globalThis.MMCB || {};

(function (MMCB, BAN) {
  "use strict";

  // A purchase's Condition column, in the words mtgban's upload reads: the
  // store's Played is go-mtgban's MP.
  var CONDITIONS = { NM: "NM", SP: "SP", Played: "MP" };
  // A sale's grades. Each is the share of the offer the store pays: Slightly
  // Played 75%, Played 60% and Poor 35%, go-mtgban's SP, MP and HP for
  // MTGMintCard.
  var GRADES = { New: "NM", "Slightly Played": "SP", Played: "MP", Poor: "HP" };
  var FINISHES = { Regular: "Nonfoil", Foil: "Foil" };

  MMCB.UNVERIFIED = "Unverified";
  MMCB.MISSING = "Missing";

  // VOID are the statuses of a record that came to nothing.
  MMCB.VOID = ["Cancelled", "Refund"];

  function count(n) {
    return typeof n === "number" && Math.floor(n) === n && n > 0;
  }

  // card reads a line's own words into the columns, or null for a line
  // whose name, finish or grade does not read.
  function card(line, condition) {
    var s = MMCB.split(line.title);
    var finish = FINISHES[line.material];
    if (!s.name || !finish || !line.edition) {
      return null;
    }
    return {
      name: s.name,
      set: line.edition,
      variant: s.variant,
      finish: finish,
      condition: condition,
      language: line.language,
      product: line.product,
      title: line.title,
      cut: s.cut || line.edition.length >= 50,
    };
  }

  function result(lines, left) {
    return {
      lines: lines,
      left: left,
      unpriced: lines.filter(function (l) {
        return l.price === null;
      }).length,
      cut: lines.filter(function (l) {
        return l.cut;
      }).length,
    };
  }

  // coupon is the percent a purchase's coupon took off each line, or null
  // where it is not one whole percent of the whole to the cent.
  function coupon(t) {
    if (!t.discount) {
      return 0;
    }
    return t.percent && Math.round((t.subtotal * t.percent) / 100) === t.discount ? t.percent : null;
  }

  // orderLines reads a purchase into { lines, left, unpriced, cut }: one
  // line per row, at what a copy cost after the coupon; what was left out;
  // how many lines have no price, their coupon not known; and how many
  // carry a name or set the page cut short.
  MMCB.orderLines = function (order) {
    var left = { unreadable: 0 };
    var lines = [];
    var off = coupon(order.totals);
    order.lines.forEach(function (row) {
      var c = count(row.quantity) && row.unit !== null && CONDITIONS[row.condition] ? card(row, CONDITIONS[row.condition]) : null;
      if (!c) {
        left.unreadable++;
        return;
      }
      c.quantity = row.quantity;
      c.price = off === null ? null : Math.round((row.unit * (100 - off)) / 100);
      lines.push(c);
    });
    return result(lines, left);
  };

  // saleLines reads a buylist sale into { lines, left, pending, unpriced,
  // cut }: one line per card and grade, at what the store paid for a copy
  // of that grade. A copy not yet graded goes at the offer with no grade,
  // and pending counts them; a missing copy, or one the store graded
  // nothing, was not bought and is left out. A row that does not read, or
  // has a grade that does not, counts once among the unreadable lines.
  MMCB.saleLines = function (sale) {
    var left = { missing: 0, refused: 0, unreadable: 0 };
    var lines = [];
    var pending = 0;
    sale.lines.forEach(function (row) {
      var base = count(row.quantity) && row.grades.length === row.quantity && row.offer !== null ? card(row, "") : null;
      if (!base) {
        left.unreadable++;
        return;
      }
      var mine = [];
      var bad = false;
      row.grades.forEach(function (g) {
        var condition;
        var price = g.price;
        if (g.grade === MMCB.MISSING) {
          left.missing++;
          return;
        }
        if (g.grade === "") {
          left.refused++;
          return;
        }
        if (g.grade === MMCB.UNVERIFIED) {
          pending++;
          condition = "";
          price = row.offer;
        } else if (GRADES[g.grade] && price !== null) {
          condition = GRADES[g.grade];
        } else {
          bad = true;
          return;
        }
        for (var i = 0; i < mine.length; i++) {
          if (mine[i].condition === condition && mine[i].price === price) {
            mine[i].quantity++;
            return;
          }
        }
        var l = {};
        for (var k in base) {
          l[k] = base[k];
        }
        l.condition = condition;
        l.price = price;
        l.quantity = 1;
        mine.push(l);
      });
      left.unreadable += bad ? 1 : 0;
      lines.push.apply(lines, mine);
    });
    var r = result(lines, left);
    r.pending = pending;
    return r;
  };

  // [header, field of a line], named so mtgban's upload reads each.
  // Variant carries the name's parentheses, a collector number among them.
  // Product ID and Title are read by no rule.
  var COLUMNS = [
    ["Name", function (l) { return l.name; }],
    ["Set", function (l) { return l.set; }],
    ["Variant", function (l) { return l.variant; }],
    ["Finish", function (l) { return l.finish; }],
    ["Condition", function (l) { return l.condition; }],
    ["Language", function (l) { return l.language; }],
    ["Quantity", function (l) { return l.quantity; }],
    ["Price", function (l) { return l.price === null ? "" : BAN.decimal(l.price); }],
    ["Product ID", function (l) { return l.product; }],
    ["Title", function (l) { return l.title; }],
  ];

  MMCB.cardsCSV = function (lines) {
    var rows = [COLUMNS.map(function (c) { return c[0]; })];
    lines.forEach(function (l) {
      rows.push(COLUMNS.map(function (c) { return c[1](l); }));
    });
    return BAN.csv(rows, "\n");
  };
})(globalThis.MMCB, globalThis.BAN);
