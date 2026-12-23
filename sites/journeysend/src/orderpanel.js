// The panel on an order (SPECIFICATIONS.md, section 6): Send to BAN and
// CSV for the order's Magic singles, the order read as drawn.

globalThis.JEB = globalThis.JEB || {};

(function (JEB) {
  "use strict";

  // orderPanel makes the panel, and answers with it, what cancels its work
  // and what starts it afresh.
  JEB.orderPanel = function () {
    return JEB.listPanel({
      what: "order",
      none: "No Magic singles in this order",
      hint: "Send this order's Magic singles to BAN, or save them as CSV",
      file: function (r) {
        return "journeysend-order-" + r.number + ".csv";
      },
      // load loads every line, or returns null if they are all there.
      load: function (alive, progress) {
        return JEB.allLoaded(document) ? null : JEB.expand(document, alive, progress);
      },
      // read draws every line, reads the order and asks the catalogue for
      // its products.
      read: function (alive, progress) {
        var order;
        return JEB.expand(document, alive, progress)
          .then(function (drawn) {
            if (!drawn) {
              return null;
            }
            order = JEB.orderIn(document);
            return JEB.products(order.lines.map(function (l) {
              return l.handle;
            }), alive);
          })
          .then(function (products) {
            if (!products || !alive()) {
              return null;
            }
            var r = JEB.orderLines(order, products);
            r.number = order.number;
            return r;
          });
      },
    });
  };
})(globalThis.JEB);
