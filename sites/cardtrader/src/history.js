// An order of the Done tab to its line of the history (SPECIFICATIONS.md,
// section 3), in the currency the visitor paid in.

globalThis.CTB = globalThis.CTB || {};

(function (CTB, BAN) {
  "use strict";

  function money(cents) {
    return typeof cents === "number" && Number.isInteger(cents) ? cents : null;
  }

  // cost reads what an order came to: { subtotal, shipping, fees, total,
  // currency }, or { why } where its parts do not add up. CardTrader's
  // total is subtotal and shipping; its fees are charged apart from it.
  CTB.orderCost = function (o) {
    var ship = o.order_shipping_method || {};
    var currency = o.buyer_total_currency;
    var subtotal = money(o.buyer_subtotal_cents);
    var shipping = ship.buyer_price_cents === null || ship.buyer_price_cents === undefined ? 0 : money(ship.buyer_price_cents);
    var total = money(o.buyer_total_cents);
    var fees = 0;
    var mixed = false;
    [["buyer_safeguard_fee_amount_cents", "buyer_safeguard_fee_amount_currency"],
      ["buyer_ct_zero_fee_amount_cents", "buyer_ct_zero_fee_amount_currency"]].forEach(function (f) {
      var cents = money(o[f[0]] || 0);
      if (cents === null || (cents && o[f[1]] !== currency)) {
        mixed = true;
        return;
      }
      fees += cents;
    });
    if (subtotal === null || shipping === null || total === null || !currency) {
      return { why: "unreadable amounts" };
    }
    if (o.buyer_subtotal_currency !== currency || (shipping && ship.buyer_price_currency !== currency) || mixed) {
      return { why: "amounts in more than one currency" };
    }
    if (!CTB.hundredths(currency)) {
      return { why: "amounts in " + currency + ", whose decimals are not known" };
    }
    if (subtotal + shipping !== total) {
      return { why: "subtotal and shipping do not add up to the total" };
    }
    return { subtotal: subtotal, shipping: shipping, fees: fees, total: total, currency: currency };
  };

  // day is an ISO time's own date, "2026-11-05", or "" for any other shape.
  function day(time) {
    var found = /^(\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01]))T/.exec(String(time));
    return found ? found[1] : "";
  }

  // orderRow is a list order's line, its date "" where it does not read.
  CTB.orderRow = function (o) {
    return {
      code: o.code,
      date: day(o.created_at),
      seller: (o.other_user && o.other_user.username) || "",
      state: o.state,
      cards: o.size,
      cost: CTB.orderCost(o),
      dollars: o.total_currency === "USD" ? money(o.total_cents) : null,
    };
  };

  function amount(r, field) {
    return r.cost.why ? "" : BAN.decimal(r.cost[field]);
  }

  var COLUMNS = [
    ["Order", function (r) { return r.code; }],
    ["Date", function (r) { return r.date; }],
    ["Seller", function (r) { return BAN.csvText(r.seller); }],
    ["State", function (r) { return r.state; }],
    ["Cards", function (r) { return r.cards; }],
    ["Subtotal", function (r) { return amount(r, "subtotal"); }],
    ["Shipping", function (r) { return amount(r, "shipping"); }],
    ["Fees", function (r) { return amount(r, "fees"); }],
    ["Total", function (r) { return amount(r, "total"); }],
    ["Currency", function (r) { return r.cost.why ? "" : r.cost.currency; }],
    ["Total USD", function (r) { return r.dollars === null ? "" : BAN.decimal(r.dollars); }],
  ];

  CTB.historyCSV = function (rows) {
    var lines = [COLUMNS.map(function (c) { return c[0]; })];
    rows.forEach(function (r) {
      lines.push(COLUMNS.map(function (c) { return c[1](r); }));
    });
    return BAN.csv(lines, "\n");
  };
})(globalThis.CTB, globalThis.BAN);
