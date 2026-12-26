// A purchase's cards, a sale's cards and the cart's (SPECIFICATIONS.md,
// sections 3, 4 and 6): one line per card, its name split into the columns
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
  MMCB.NO_CART = "No cart on this page to read";
  MMCB.UNEVEN = "The cart's lines do not come to its Sub Total; reload the page and try again";

  // VOID are the statuses of a record that came to nothing.
  MMCB.VOID = ["Cancelled", "Refund"];

  // sum adds up each line's field, or is null where one does not read.
  MMCB.sum = function (lines, field) {
    return lines.reduce(function (n, l) {
      return n === null || l[field] === null ? null : n + l[field];
    }, 0);
  };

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

  // orderWhy says why a purchase's lines are not known to be all of them, or
  // "" where every row reads and they come to its Sub Total, copies and
  // amount.
  MMCB.orderWhy = function (order) {
    if (order.why) {
      return order.why;
    }
    var t = order.totals;
    if (t.subtotal === undefined) {
      return "no Sub Total";
    }
    var short = MMCB.sum(order.lines, "total") !== t.subtotal || MMCB.sum(order.lines, "quantity") !== t.copies;
    return short ? "its lines do not come to its Sub Total" : "";
  };

  // saleWhy says the same of a sale, whose lines come to its offer's Sub
  // Total.
  MMCB.saleWhy = function (sale) {
    if (sale.why) {
      return sale.why;
    }
    if (sale.offer.subtotal === undefined) {
      return "no Sub Total";
    }
    var offered = sale.lines.reduce(function (n, l) {
      return n === null || l.offer === null || l.quantity === null ? null : n + l.offer * l.quantity;
    }, 0);
    return offered !== sale.offer.subtotal ? "its lines do not come to its offer" : "";
  };

  // orderLines reads a purchase into { lines, left, unpriced, cut, why }:
  // one line per row, at what a copy cost after the coupon; what was left
  // out; how many lines have no price, their coupon not known; how many
  // carry a name or set the page cut short; and orderWhy's word.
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
    var r = result(lines, left);
    r.why = MMCB.orderWhy(order);
    return r;
  };

  // saleLines reads a buylist sale into { lines, left, pending, unpriced,
  // cut, why }, why saleWhy's word: one line per card and grade, at what the store paid for a copy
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
    r.why = MMCB.saleWhy(sale);
    return r;
  };

  // cartLines reads the cart in the page in front: one line per row, at its
  // price, quantity as now chosen. The cart has no Condition column; the
  // grade is the one the name carries, which matched the Condition column
  // of every purchase read, and is not known where the name is cut. The
  // rows must come to the cart's Sub Total, copies and amount.
  MMCB.cartLines = function (doc) {
    var t = doc.getElementById("ShoppingCartDetail");
    if (!t) {
      throw new Error(MMCB.NO_CART);
    }
    var left = { unreadable: 0 };
    var lines = [];
    var copies = 0;
    var amount = 0;
    var sub = null;
    Array.prototype.slice.call(t.rows, 1).forEach(function (tr) {
      var c = tr.cells;
      var pick = tr.querySelector("select[name^='multiple_quantity_']");
      if (!pick) {
        if (c.length === 8 && c[5].textContent.trim() === "Sub Total:") {
          sub = { copies: /^\d+$/.test(c[6].textContent.trim()) ? Number(c[6].textContent.trim()) : null, amount: MMCB.money(c[7].textContent) };
        }
        return;
      }
      var named = tr.querySelector("input[type=hidden][name^='shopping_cart_product_name_']");
      var product = named ? named.name.replace("shopping_cart_product_name_", "") : "";
      var q = /^\d+$/.test(pick.value) ? Number(pick.value) : null;
      var row = {
        title: named ? named.value : "",
        edition: c.length === 8 ? c[2].textContent.trim() : "",
        language: c.length === 8 ? c[3].textContent.trim() : "",
        material: c.length === 8 ? c[4].textContent.trim() : "",
        product: /^\d+$/.test(product) ? product : "",
      };
      var price = c.length === 8 ? MMCB.money(c[5].textContent) : null;
      var s = MMCB.split(row.title);
      var grade = s.cut ? "" : CONDITIONS[s.grade || "NM"];
      var l = count(q) && price !== null ? card(row, grade) : null;
      if (count(q) && price !== null) {
        copies += q;
        amount += q * price;
      }
      if (!l) {
        left.unreadable++;
        return;
      }
      l.quantity = q;
      l.price = price;
      lines.push(l);
    });
    if (!sub || sub.copies !== copies || sub.amount !== amount) {
      throw new Error(MMCB.UNEVEN);
    }
    return result(lines, left);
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
