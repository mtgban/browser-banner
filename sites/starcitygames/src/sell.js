// A sell request's cards and line (SPECIFICATIONS.md, sections 6 and 7): its
// cards from the snapshot of what was submitted, read from their SKUs as an
// order's are, and one line per request for the history.

globalThis.SCGB = globalThis.SCGB || {};

(function (SCGB, BAN) {
  "use strict";

  // Sell Your Cards' grades, in the words mtgban's upload reads: PL is the
  // store's Played.
  var CONDITIONS = { NM: "NM", PL: "SP", HP: "HP" };
  // The statuses in which the request was paid.
  var PAID = { 7: true, 10: true };

  function count(n) {
    return typeof n === "number" && Math.floor(n) === n && n > 0;
  }

  function list(value) {
    return Array.isArray(value) ? value : [];
  }

  // requestLines reads a request into { lines, left }: one line per Magic
  // single submitted, in the request's own order, at what was offered for
  // each copy; and how many copies were left out and why. A line of no
  // copies is no card.
  SCGB.requestLines = function (data) {
    var left = { games: 0, sealed: 0, unreadable: 0 };
    var lines = [];
    list(data.named_items_snapshot).forEach(function (item) {
      var q = item && item.quantity;
      if (q === 0) {
        return;
      }
      if (!count(q)) {
        left.unreadable++;
        return;
      }
      var sku = SCGB.skuOf(item.sku);
      if (!sku && typeof item.sku === "string" && item.sku && item.sku.indexOf("SGL-") !== 0) {
        left.sealed += q;
        return;
      }
      if (sku && sku.game !== "MTG") {
        left.games += q;
        return;
      }
      var name = typeof item.name === "string" ? item.name.trim() : "";
      var condition = item.option_name === "condition" ? CONDITIONS[item.option_value] || "" : "";
      var price = SCGB.sellCents(item.buy_price);
      if (!sku || !sku.finish || !name || !condition || price === null) {
        left.unreadable++;
        return;
      }
      var at = SCGB.printing(sku.code, sku.number, typeof item.set_name === "string" ? item.set_name.trim() : "");
      lines.push({
        sku: item.sku,
        name: name,
        set: at.set,
        number: at.number,
        finish: sku.finish,
        condition: condition,
        language: sku.language,
        quantity: q,
        price: price,
      });
    });
    left.bulk = list(data.bulk_items_snapshot).reduce(function (n, b) {
      return n + (b && count(b.quantity) ? b.quantity : 0);
    }, 0);
    return { lines: lines, left: left };
  };

  // mills reads a price to a tenth of a cent, as a copy's can be written
  // ("0.005"), or null.
  function mills(text) {
    var m = typeof text === "string" ? /^(\d+)\.(\d{2,3})0?$/.exec(text) : null;
    return m ? Number(m[1]) * 1000 + Number((m[2] + "0").slice(0, 3)) : null;
  }

  // requestShort is { cards, paid } in cents when a paid request's cards,
  // named and in bulk, come to other than what was paid; null when they
  // agree, or either is not known.
  SCGB.requestShort = function (data) {
    if (PAID[data.requests_status_id] !== true) {
      return null;
    }
    var paid = SCGB.sellCents((data.payment_totals || {}).payment_total);
    var sum = 0;
    var all = list(data.named_items_snapshot).concat(list(data.bulk_items_snapshot));
    for (var i = 0; i < all.length; i++) {
      var each = all[i] && mills(all[i].buy_price);
      if (each === null || !all[i] || (all[i].quantity !== 0 && !count(all[i].quantity))) {
        return null;
      }
      sum += each * all[i].quantity;
    }
    var cards = Math.round(sum / 10);
    return paid === null || cards === paid ? null : { cards: cards, paid: paid };
  };

  // requestRow reads a request into its history line, date as the list gave
  // it, or null when its amounts or cards do not read. Paid is what was paid
  // in a paid status, and the credit bonus the payments' own, both null
  // where not known.
  SCGB.requestRow = function (entry, date, data) {
    var submitted = SCGB.sellCents(entry.submitted_buy_price_total);
    var offer = SCGB.sellCents(data.buy_price_offer);
    var totals = data.payment_totals || {};
    var status = typeof entry.status === "string" ? entry.status : "";
    if (submitted === null || offer === null || !status || !Array.isArray(data.named_items_snapshot)) {
      return null;
    }
    var paid = null;
    if (PAID[entry.status_id] === true) {
      paid = SCGB.sellCents(totals.payment_total);
      if (paid === null) {
        return null;
      }
    }
    var bonus = null;
    var payments = list(data.payments);
    for (var i = 0; i < payments.length; i++) {
      var b = SCGB.sellCents(payments[i] && payments[i].trade_bonus);
      if (b === null) {
        return null;
      }
      bonus = (bonus || 0) + b;
    }
    var cards = 0;
    var snap = data.named_items_snapshot;
    for (var j = 0; j < snap.length; j++) {
      if (!snap[j] || (snap[j].quantity !== 0 && !count(snap[j].quantity))) {
        return null;
      }
      cards += snap[j].quantity;
    }
    return {
      number: String(entry.id),
      date: date,
      status: status,
      delivery: typeof data.delivery_method === "string" ? data.delivery_method : "",
      cards: cards,
      bulk: SCGB.requestLines(data).left.bulk,
      submitted: submitted,
      offer: offer,
      paid: paid,
      bonus: PAID[entry.status_id] === true ? bonus : null,
    };
  };

  function money(n) {
    return n === null ? "" : BAN.decimal(n);
  }

  // [header, field of a line]
  var COLUMNS = [
    ["Request Number", function (r) { return r.number; }],
    ["Date Submitted", function (r) { return BAN.ymd(r.date); }],
    ["Status", function (r) { return r.status; }],
    ["Delivery", function (r) { return r.delivery; }],
    ["Cards", function (r) { return r.cards; }],
    ["Bulk", function (r) { return r.bulk; }],
    ["Submitted", function (r) { return money(r.submitted); }],
    ["Offer", function (r) { return money(r.offer); }],
    ["Paid", function (r) { return money(r.paid); }],
    ["Credit Bonus", function (r) { return money(r.bonus); }],
  ];

  // requestsCSV writes the lines in the order given.
  SCGB.requestsCSV = function (rows) {
    var lines = [COLUMNS.map(function (c) { return c[0]; })];
    rows.forEach(function (r) {
      lines.push(COLUMNS.map(function (c) { return c[1](r); }));
    });
    return BAN.csv(lines, "\n");
  };
})(globalThis.SCGB, globalThis.BAN);
