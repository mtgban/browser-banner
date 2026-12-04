// The order history (SPECIFICATIONS.md, section 5): one line a record,
// purchases and buylist sales together as the history lists them, each
// record's amounts as its own page prints them.

globalThis.MMCB = globalThis.MMCB || {};

(function (MMCB, BAN) {
  "use strict";

  // sum adds up each line's field, or is null where one does not read.
  function sum(lines, field) {
    return lines.reduce(function (n, l) {
      return n === null || l[field] === null ? null : n + l[field];
    }, 0);
  }

  // purchaseCost reads what a purchase came to, { subtotal, discount,
  // shipping, total, credit } in cents, credit the store credit it earned or
  // null, or { why } where its page does not add up. A cancelled or
  // refunded purchase came to nothing.
  MMCB.purchaseCost = function (order) {
    if (MMCB.VOID.indexOf(order.status) >= 0) {
      return { subtotal: 0, discount: 0, shipping: 0, total: 0, credit: null };
    }
    if (order.why) {
      return { why: order.why };
    }
    var t = order.totals;
    if (t.subtotal === undefined || t.total === undefined) {
      return { why: t.subtotal === undefined ? "no Sub Total" : "no Total" };
    }
    if (sum(order.lines, "total") !== t.subtotal || sum(order.lines, "quantity") !== t.copies) {
      return { why: "its lines do not come to its Sub Total" };
    }
    var discount = t.discount || 0;
    var shipping = t.shipping || 0;
    if (t.subtotal - discount + shipping !== t.total) {
      return { why: "its totals do not add up" };
    }
    return { subtotal: t.subtotal, discount: discount, shipping: shipping, total: t.total, credit: t.earned === undefined ? null : t.earned };
  };

  // taken counts a sale's copies the store took or has yet to grade:
  // neither a missing copy nor one graded nothing.
  function taken(sale) {
    return sale.lines.reduce(function (n, l) {
      return n + l.grades.filter(function (g) {
        return g.grade !== MMCB.MISSING && g.grade !== "";
      }).length;
    }, 0);
  }

  // saleCost reads what a buylist sale came to, { offer, subtotal, total,
  // credit } in cents: what the store offered for the copies sent, and what
  // it paid for them as graded, credit with its bonus. While a copy is not
  // yet graded, what it paid is not known and is null. { why } where the
  // page does not add up.
  MMCB.saleCost = function (sale) {
    if (MMCB.VOID.indexOf(sale.status) >= 0) {
      return { offer: 0, subtotal: 0, total: 0, credit: 0 };
    }
    if (sale.why) {
      return { why: sale.why };
    }
    var o = sale.offer;
    var g = sale.graded;
    if (o.subtotal === undefined || g.subtotal === undefined || g.total === undefined || g.credit === undefined) {
      return { why: "no Sub Total, Total or Total Store Credit" };
    }
    var offered = sale.lines.reduce(function (n, l) {
      return n === null || l.offer === null || l.quantity === null ? null : n + l.offer * l.quantity;
    }, 0);
    if (offered !== o.subtotal) {
      return { why: "its lines do not come to its offer" };
    }
    var graded = 0;
    var copies = 0;
    var pending = false;
    for (var i = 0; i < sale.lines.length; i++) {
      var grades = sale.lines[i].grades;
      if (grades.length !== sale.lines[i].quantity) {
        return { why: "a line's grades are not its copies" };
      }
      for (var j = 0; j < grades.length; j++) {
        if (grades[j].price === null) {
          return { why: "a grade does not read" };
        }
        pending = pending || grades[j].grade === MMCB.UNVERIFIED;
        graded += grades[j].price;
        copies++;
      }
    }
    if (pending) {
      return { offer: o.subtotal, subtotal: null, total: null, credit: null };
    }
    // The page rounds each copy's price, so the copies may part from the
    // Sub Total by up to half a cent each.
    if (2 * Math.abs(graded - g.subtotal) > copies) {
      return { why: "its grades do not come to its Sub Total" };
    }
    var bonus = g.bonus === undefined ? 0 : g.bonus;
    if (g.total + bonus !== g.credit) {
      return { why: "its totals do not add up" };
    }
    return { offer: o.subtotal, subtotal: g.subtotal, total: g.total, credit: g.credit };
  };

  // purchaseRow and saleRow read a record into its line, the date as the
  // history listed it, the status as its own page says it.
  MMCB.purchaseRow = function (order, listed) {
    var cost = MMCB.purchaseCost(order);
    return {
      number: order.number,
      date: listed.date,
      type: MMCB.PURCHASE,
      status: order.status,
      copies: MMCB.VOID.indexOf(order.status) >= 0 ? 0 : sum(order.lines, "quantity"),
      cost: cost,
    };
  };

  MMCB.saleRow = function (sale, listed) {
    var cost = MMCB.saleCost(sale);
    return {
      number: sale.number,
      date: listed.date,
      type: MMCB.BUYLIST,
      status: sale.status,
      copies: MMCB.VOID.indexOf(sale.status) >= 0 ? 0 : taken(sale),
      cost: cost,
    };
  };

  function amount(name) {
    return function (r) {
      var v = r.cost.why ? null : r.cost[name];
      return v === null || v === undefined ? "" : BAN.decimal(v);
    };
  }

  // [header, field of a line]. A purchase has no offer; a sale has no
  // discount or shipping. Store Credit is what a purchase earned, or what a
  // sale paid with its bonus.
  var COLUMNS = [
    ["Record Number", function (r) { return r.number; }],
    ["Date", function (r) { return r.date ? BAN.ymd(r.date) : ""; }],
    ["Type", function (r) { return r.type; }],
    ["Status", function (r) { return r.status; }],
    ["Copies", function (r) { return r.copies === null ? "" : r.copies; }],
    ["Subtotal", amount("subtotal")],
    ["Discount", amount("discount")],
    ["Shipping", amount("shipping")],
    ["Total", amount("total")],
    ["Store Credit", amount("credit")],
    ["Offer", amount("offer")],
  ];

  // historyCSV writes the lines in the order given.
  MMCB.historyCSV = function (rows) {
    var lines = [COLUMNS.map(function (c) { return c[0]; })];
    rows.forEach(function (r) {
      lines.push(COLUMNS.map(function (c) { return c[1](r); }));
    });
    return BAN.csv(lines, "\n");
  };
})(globalThis.MMCB, globalThis.BAN);
