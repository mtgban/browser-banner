// The account's own items (SPECIFICATIONS.md, section 7): every product it
// lists, in one export of CardTrader's API, with the expansions' names and
// codes from a second request, read into an order's lines.

globalThis.CTB = globalThis.CTB || {};

(function (CTB) {
  "use strict";

  var MAGIC = 1;

  CTB.INVENTORY = "/products/export";
  CTB.EXPANSIONS = "/expansions";

  // INVENTORY_WAIT bounds the export, which the API's documentation says
  // can take minutes on a large inventory.
  CTB.INVENTORY_WAIT = 180000;

  // inventoryLines reads products, the API's export, into { lines, left,
  // why, currency } as CTB.orderLines does: a line per Magic product with
  // copies, priced in dollars only where the account lists in dollars. A
  // graded copy is left out, since its line would read as a raw one.
  CTB.inventoryLines = function (products, expansions) {
    var named = Object.create(null);
    (Array.isArray(expansions) ? expansions : []).forEach(function (e) {
      named[e.id] = e;
    });
    var left = { games: 0, graded: 0 };
    var currencies = [];
    var lines = [];
    (Array.isArray(products) ? products : []).forEach(function (p) {
      if (!(p.quantity > 0)) {
        return;
      }
      if (p.game_id !== MAGIC) {
        left.games++;
        return;
      }
      if (p.graded) {
        left.graded++;
        return;
      }
      if (currencies.indexOf(p.price_currency) < 0) {
        currencies.push(p.price_currency);
      }
      var props = p.properties_hash || {};
      var expansion = (p.expansion && p.expansion.id) || "";
      var e = named[expansion] || {};
      lines.push({
        name: p.name_en || "",
        set: e.name || "",
        code: e.code || "",
        variant: props.collector_number || "",
        finish: props.mtg_foil ? "Foil" : "",
        condition: CTB.condition(props.condition || ""),
        language: props.mtg_language || "",
        quantity: p.quantity,
        paid: p.price_cents,
        price: null,
        blueprint: p.blueprint_id || "",
        expansion: expansion,
        id: "",
      });
    });
    var currency = currencies.length === 1 ? currencies[0] || "" : "";
    var why = "";
    if (currencies.length > 1) {
      why = "they are listed in more than one currency";
    } else if (currencies.length && currency !== "USD") {
      why = "they are listed in " + (currency || "no currency");
    }
    lines.forEach(function (l) {
      if (currencies.length > 1) {
        l.paid = null;
      } else if (!why) {
        l.price = l.paid;
      }
    });
    return { lines: lines, left: left, why: why, currency: currency };
  };

  // readInventory asks the API for the account's products and the
  // expansions, one after the other, and reads them.
  CTB.readInventory = function (locale) {
    return CTB.askAPI(locale, CTB.INVENTORY, CTB.INVENTORY_WAIT).then(function (products) {
      return CTB.askAPI(locale, CTB.EXPANSIONS).then(function (expansions) {
        return CTB.inventoryLines(products, expansions);
      });
    });
  };
})(globalThis.CTB);
