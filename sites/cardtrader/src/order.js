// An order's items (SPECIFICATIONS.md, section 4): one line per Magic item,
// in the columns mtgban's upload reads, priced in dollars at the order's
// own rate.

globalThis.CTB = globalThis.CTB || {};

(function (CTB, BAN) {
  "use strict";

  var MAGIC = 1;

  // CONDITIONS are CardTrader's words in the upload's: it reads neither
  // "Slightly Played" nor a bare "Played", which is CardTrader's HP.
  var CONDITIONS = {
    "Mint": "NM",
    "Near Mint": "NM",
    "Slightly Played": "SP",
    "Moderately Played": "MP",
    "Played": "HP",
    "Heavily Played": "HP",
    "Poor": "PO",
  };

  CTB.condition = function (word) {
    return CONDITIONS[word] || word;
  };

  // HUNDREDTHS are the currencies known to be written with two decimals,
  // which CardTrader's "_cents" amounts are read by. In any other, yen say,
  // what a cent of it stands for is not known.
  var HUNDREDTHS = ["USD", "EUR", "GBP", "CHF", "CAD", "AUD", "NZD", "DKK", "SEK", "NOK", "PLN", "CZK", "RON", "BGN"];

  CTB.hundredths = function (currency) {
    return HUNDREDTHS.indexOf(currency) >= 0;
  };

  // unwritten says why r's prices in its own currency are left empty, or
  // "" where they are written.
  CTB.unwritten = function (r) {
    return r.currency && !CTB.hundredths(r.currency) ? "; no " + r.currency + " prices, since its decimals are not known" : "";
  };

  // rate answers with what turns a copy's price in the visitor's currency
  // into dollar cents, or { why } where the order gives no rate or its
  // items do not add up to its subtotal.
  function rate(order) {
    var currency = order.buyer_subtotal_currency;
    var sum = 0;
    var same = true;
    order.order_items.forEach(function (item) {
      if (item.deleted_at) {
        return;
      }
      sum += item.quantity * item.buyer_unit_price_cents;
      same = same && item.buyer_unit_price_currency === currency;
    });
    if (!same || sum !== order.buyer_subtotal_cents) {
      return { why: "its items do not add up to its subtotal" };
    }
    if (currency === "USD") {
      return { convert: function (cents) { return cents; } };
    }
    if (order.subtotal_currency === "USD" && order.buyer_subtotal_cents > 0) {
      return {
        convert: function (cents) {
          return Math.round(cents * order.subtotal_cents / order.buyer_subtotal_cents);
        },
      };
    }
    return { why: "it gives no dollar amount" };
  }

  // orderLines reads an order into { lines, left, why }: a line per Magic
  // item with copies, in the order's order; what was left out; and, where
  // the lines carry no price, why.
  CTB.orderLines = function (order) {
    var left = { games: 0, removed: 0 };
    var r = rate(order);
    var lines = [];
    order.order_items.forEach(function (item) {
      if (item.deleted_at) {
        left.removed++;
        return;
      }
      if (!(item.quantity > 0)) {
        return;
      }
      if (item.game_id !== MAGIC) {
        left.games++;
        return;
      }
      var bp = item.blueprint || {};
      var props = item.properties_hash || {};
      var number = props.collector_number || "";
      lines.push({
        name: bp.name || "",
        set: (bp.expansion && bp.expansion.name) || "",
        code: (bp.expansion && bp.expansion.code) || "",
        variant: [number, bp.version || ""].filter(Boolean).join(" "),
        finish: props.mtg_foil ? "Foil" : "",
        condition: CTB.condition(props.condition || ""),
        language: props.mtg_language || "",
        quantity: item.quantity,
        paid: item.buyer_unit_price_cents,
        price: r.why ? null : r.convert(item.buyer_unit_price_cents),
        blueprint: bp.id || item.blueprint_id || "",
        expansion: (bp.expansion && bp.expansion.id) || "",
        id: "",
      });
    });
    return { lines: lines, left: left, why: r.why || "", currency: order.buyer_subtotal_currency || "" };
  };

  // [header, field of a line], named so mtgban's upload reads the first
  // nine: it takes the printing an id names, and the rest where there is
  // none. Variant carries the collector number with CardTrader's
  // version, since the upload reads one column for both; the last three are
  // read by no rule, and none of their names is one it reads.
  function columns(currency) {
    return [
      ["Scryfall or TCGplayer ID", function (l) { return l.id; }],
      ["Name", function (l) { return l.name; }],
      ["Set", function (l) { return l.set; }],
      ["Variant", function (l) { return l.variant; }],
      ["Finish", function (l) { return l.finish; }],
      ["Condition", function (l) { return l.condition; }],
      ["Language", function (l) { return l.language; }],
      ["Quantity", function (l) { return l.quantity; }],
      ["Price", function (l) { return l.price === null ? "" : BAN.decimal(l.price); }],
      [currency || "Paid", function (l) { return l.paid === null || !CTB.hundredths(currency) ? "" : BAN.decimal(l.paid); }],
      ["Set Code", function (l) { return l.code; }],
      ["Blueprint", function (l) { return l.blueprint; }],
    ];
  }

  CTB.orderCSV = function (read) {
    var cols = columns(read.currency);
    var rows = [cols.map(function (c) { return c[0]; })];
    read.lines.forEach(function (l) {
      rows.push(cols.map(function (c) { return c[1](l); }));
    });
    return BAN.csv(rows, "\n");
  };
})(globalThis.CTB, globalThis.BAN);
