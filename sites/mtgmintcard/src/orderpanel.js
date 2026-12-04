// The panels on a purchase and on a buylist sale (SPECIFICATIONS.md,
// sections 3 and 4): Send to BAN and CSV for the record's cards, read from
// the page.

globalThis.MMCB = globalThis.MMCB || {};

(function (MMCB) {
  "use strict";

  // voided refuses a record that came to nothing.
  function voided(record, what) {
    if (MMCB.VOID.indexOf(record.status) >= 0) {
      throw new Error("This " + what + " was " + record.status.toLowerCase() + "; it has no cards to send");
    }
  }

  MMCB.orderPanel = function () {
    return MMCB.listPanel({
      what: "purchase",
      none: "No cards in this purchase",
      hint: "Send this purchase's cards to BAN, or save them as CSV",
      file: function (r) {
        return "mintcard-order-" + r.number + ".csv";
      },
      read: function () {
        var order = MMCB.orderIn(document);
        voided(order, "purchase");
        var r = MMCB.orderLines(order);
        r.number = order.number;
        return r;
      },
    });
  };

  MMCB.salePanel = function () {
    return MMCB.listPanel({
      what: "sale",
      none: "No cards the store bought in this sale",
      hint: "Send the cards of this sale to BAN at what the store paid, or save them as CSV",
      file: function (r) {
        return "mintcard-sale-" + r.number + ".csv";
      },
      read: function () {
        var sale = MMCB.saleIn(document);
        voided(sale, "sale");
        var r = MMCB.saleLines(sale);
        r.number = sale.number;
        return r;
      },
    });
  };
})(globalThis.MMCB);
