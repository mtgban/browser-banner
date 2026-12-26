// The order history (SPECIFICATIONS.md, section 5): the list's orders, and
// each order's date, status, items and totals as its page draws them, one
// line an order.

globalThis.JEB = globalThis.JEB || {};

(function (JEB, BAN) {
  "use strict";

  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  // DATED is a status and the day it was set, "Confirmed May 29", the year
  // written only where it is not this one: "Confirmed Jun 5, 2025".
  var DATED = new RegExp("^(.+?) (" + MONTHS.join("|") + ") (\\d{1,2})(?:, (\\d{4}))?$");

  // TOTALS are the labels of an order's totals the history reads, by the
  // column each goes to.
  var TOTALS = {
    Subtotal: "subtotal",
    Shipping: "shipping",
    Taxes: "taxes",
    Discount: "discount",
    Total: "total",
    Refunded: "refunded",
  };

  // TAKEN are the ones printed as a minus, "-$25.00"; no other is.
  var TAKEN = { discount: true, refunded: true };

  JEB.NO_LIST = "No orders on this page yet; wait for them to load and try again";

  // listed reads the order list drawn on doc into [{ id, number }], in the
  // list's order, newest first.
  JEB.listed = function (doc) {
    var found = [];
    var seen = Object.create(null);
    var links = doc.querySelectorAll('a[href^="/orders/"]');
    for (var i = 0; i < links.length; i++) {
      var id = /^\/orders\/(\d+)$/.exec(links[i].getAttribute("href").replace(/[?#].*$/, ""));
      var number = /^#(\d+)$/.exec(JEB.clean(links[i].textContent));
      if (id && number && !seen[id[1]]) {
        seen[id[1]] = true;
        found.push({ id: id[1], number: number[1] });
      }
    }
    return found;
  };

  // day reads "May 29" or "Jun 5, 2025" as { year, month, day }, a date
  // with no year being this year's, or null.
  JEB.day = function (month, day, year, today) {
    var m = MONTHS.indexOf(month) + 1;
    var d = Number(day);
    var y = year ? Number(year) : today.year;
    if (m < 1 || d < 1 || d > BAN.daysIn(y, m)) {
      return null;
    }
    return { year: y, month: m, day: d };
  };

  // money reads a total's cell: "$1.05", "USD$234.00", "-$25.00", or Free.
  function money(text) {
    var t = JEB.clean(text).replace(/^[A-Z]{3} ?(?=-?\$)/, "");
    if (t === "Free") {
      return 0;
    }
    var minus = t.charAt(0) === "-";
    var cents = BAN.cents(minus ? t.slice(1) : t);
    return cents === null ? null : minus ? -cents : cents;
  }

  // summary reads the order drawn on doc into { number, date, status,
  // items, cost }: cost is { subtotal, shipping, taxes, discount, total,
  // refunded } in cents, rows of one label added up, or { why } where a
  // total is not known, does not read, or they do not add up.
  JEB.summary = function (doc, today) {
    var totals = JEB.table(doc, "Order totals");
    var heading = null;
    var heads = doc.querySelectorAll("h1, h2");
    for (var i = 0; i < heads.length; i++) {
      if (/^Order #\d+$/.test(JEB.clean(heads[i].textContent))) {
        heading = heads[i];
        break;
      }
    }
    if (!totals || !heading) {
      throw new Error(JEB.NO_ORDER);
    }
    var out = { number: JEB.number(doc), date: null, status: "", items: null, cost: null };

    // The date is the line just after the heading, within the next few.
    var after = [].filter.call(doc.querySelectorAll("span, p"), function (e) {
      return !e.children.length && JEB.clean(e.textContent) && heading.compareDocumentPosition(e) & 4;
    }).slice(0, 3);
    for (var j = 0; j < after.length && !out.date; j++) {
      var dated = DATED.exec(JEB.clean(after[j].textContent));
      if (dated) {
        out.date = JEB.day(dated[2], dated[3], dated[4], today);
        out.status = dated[1];
      }
    }
    for (var k = 0; k < heads.length; k++) {
      var f = /^Fulfillment status: (.+)$/.exec(JEB.clean(heads[k].textContent));
      if (f) {
        out.status = f[1];
      }
    }

    var cost = { subtotal: 0, shipping: 0, taxes: 0, discount: 0, total: 0, refunded: 0 };
    var totaled = false;
    var why = "";
    var rows = totals.querySelectorAll('[role="rowheader"]');
    for (var r = 0; r < rows.length; r++) {
      var label = JEB.clean(rows[r].textContent);
      var cell = rows[r].parentNode.querySelector('[role="cell"]');
      var items = /^Subtotal · (\d+) items?$/.exec(label);
      if (items) {
        out.items = Number(items[1]);
        label = "Subtotal";
      }
      var key = TOTALS[label];
      totaled = totaled || key === "total";
      var value = cell ? money(cell.textContent) : null;
      if (!key) {
        why = why || "a total headed " + label;
      } else if (value === null || (TAKEN[key] ? value > 0 : value < 0)) {
        why = why || label + " does not read";
      } else {
        cost[key] += TAKEN[key] ? -value : value;
      }
    }
    if (!why && (out.items === null || !totaled)) {
      why = "no subtotal or total";
    }
    if (!why && cost.subtotal + cost.shipping + cost.taxes - cost.discount !== cost.total) {
      why = "its totals do not add up";
    }
    out.cost = why ? { why: why } : cost;
    return out;
  };

  function amount(name) {
    return function (r) {
      return r.cost.why ? "" : BAN.decimal(r.cost[name]);
    };
  }

  // [header, field of a line], dollars as plain decimals.
  var COLUMNS = [
    ["Order Number", function (r) { return r.number; }],
    ["Order Date", function (r) { return r.date ? BAN.ymd(r.date) : ""; }],
    ["Status", function (r) { return r.status; }],
    ["Items", function (r) { return r.items === null ? "" : r.items; }],
    ["Subtotal", amount("subtotal")],
    ["Shipping", amount("shipping")],
    ["Taxes", amount("taxes")],
    ["Discount", amount("discount")],
    ["Total", amount("total")],
    ["Refunded", amount("refunded")],
  ];

  JEB.historyCSV = function (rows) {
    var out = [COLUMNS.map(function (c) { return c[0]; })];
    rows.forEach(function (r) {
      out.push(COLUMNS.map(function (c) { return c[1](r); }));
    });
    return BAN.csv(out, "\n");
  };
})(globalThis.JEB, globalThis.BAN);
