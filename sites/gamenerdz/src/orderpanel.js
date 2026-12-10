// The panel on an order (SPECIFICATIONS.md, section 6): Send to BAN and CSV
// for the order's Magic singles, read from the page and the catalogue.

globalThis.GNB = globalThis.GNB || {};

(function (GNB) {
  "use strict";

  // orderPanel makes the panel for order id, and answers with it and what
  // cancels its work.
  GNB.orderPanel = function (id) {
    return GNB.listPanel({
      what: "order",
      none: "No Magic singles in this order",
      hint: "Send this order's Magic singles to BAN, or save them as CSV",
      file: function () {
        return "gamenerdz-order-" + id + ".csv";
      },
      // read reads the order off its page, refusing one that is not whole,
      // and asks the catalogue for its products. A line whose product the
      // catalogue no longer lists takes its SKU from the order's invoice,
      // asked PACE later, only then.
      read: function (alive) {
        var order;
        var products;
        return Promise.resolve()
          .then(function () {
            order = GNB.orderIn(document, id);
            GNB.check(order);
            return GNB.products(order.lines.map(function (l) {
              return l.product;
            }), alive);
          })
          .then(function (found) {
            products = found;
            var unlisted = (products ? order.lines : []).filter(function (l) {
              return !products[l.product];
            });
            if (!unlisted.length || !alive()) {
              return null;
            }
            return GNB.after(GNB.PACE)
              .then(function () {
                return alive() ? GNB.fetchPage(GNB.invoiceURL(id)) : null;
              })
              .then(function (doc) {
                var rows = doc && GNB.invoiceIn(doc);
                unlisted.forEach(function (l) {
                  l.sku = rows ? GNB.invoiceSKU(rows, l) : "";
                });
              });
          })
          .then(function () {
            return products && alive() ? GNB.orderLines(order, products) : null;
          });
      },
    });
  };
})(globalThis.GNB);
