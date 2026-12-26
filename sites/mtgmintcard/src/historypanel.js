// The panel on the order history (SPECIFICATIONS.md, section 5), core/
// walk.js's: a range and Download CSV. The history lists purchases and
// buylist sales together, newest first, with no copies or amounts that
// read whole, so each record in range is opened on its own page. It does
// not say how many records it holds, so it is done at its last page.

globalThis.MMCB = globalThis.MMCB || {};

(function (MMCB, BAN) {
  "use strict";

  // FIRST_YEAR is the oldest year offered, well before the oldest record
  // seen, from 2020.
  var FIRST_YEAR = 2008;
  var RECENT = [30, 90, 120];

  // readRecord reads a record's page into its line, or null for a page that
  // is not that record's.
  function readRecord(doc, listed) {
    var sale = listed.type === MMCB.BUYLIST;
    var record;
    try {
      record = (sale ? MMCB.saleIn : MMCB.orderIn)(doc, listed.id);
    } catch (err) {
      if (err.message !== MMCB.NO_ORDER) {
        throw err;
      }
      return null;
    }
    return (sale ? MMCB.saleRow : MMCB.purchaseRow)(record, listed);
  }

  MMCB.historyPanel = function () {
    return BAN.walk({
      panel: MMCB.panel(),
      hint: "Save your purchases and buylist sales as CSV, one line each; each is opened for its copies and amounts",
      firstYear: FIRST_YEAR,
      recent: RECENT,
      stem: "mintcard-orders",
      net: MMCB,
      first: function () {
        return MMCB.listURL(1);
      },
      next: function (doc) {
        return MMCB.nextURL(doc);
      },
      readList: MMCB.readList,
      // A purchase and a sale of one number are two orders.
      key: function (o) {
        return o.type + " " + o.id;
      },
      orderURL: function (o) {
        return MMCB.orderURL(o.type, o.id);
      },
      readOrder: readRecord,
      csv: MMCB.historyCSV,
    });
  };
})(globalThis.MMCB, globalThis.BAN);
