// The order list's panel (SPECIFICATIONS.md, sections 5 and 6), core/walk.js's:
// a range and Download CSV. The list's total for an order is what was left to
// pay after store credit, so each order in range is opened. The list says
// nothing of how many orders it holds, so the walk follows its pager to the
// last page.

globalThis.GNB = globalThis.GNB || {};

(function (GNB, BAN) {
  "use strict";

  // FIRST_YEAR is the oldest year offered: BigCommerce, which the store runs
  // on, opened in 2009, so no order on it is older.
  var FIRST_YEAR = 2009;
  var RECENT = [30, 90, 120];

  GNB.historyPanel = function () {
    return BAN.walk({
      panel: GNB.panel(),
      hint: "Save your orders as CSV, one line per order; each order is opened for what it came to",
      firstYear: FIRST_YEAR,
      recent: RECENT,
      stem: "gamenerdz-orders",
      net: GNB,
      first: function () {
        return GNB.firstPage(location.href);
      },
      next: function (doc, href) {
        return GNB.nextPage(doc, href);
      },
      readList: GNB.readList,
      orderURL: function (o) {
        return GNB.orderURL(o.id);
      },
      readOrder: function (doc, o) {
        return GNB.orderRow(GNB.orderIn(doc, o.id), o);
      },
      csv: GNB.historyCSV,
    });
  };
})(globalThis.GNB, globalThis.BAN);
