// Reads Game Nerdz's account pages (SPECIFICATIONS.md, section 2): the order
// list, and an order's own page, both rendered whole by the server.

globalThis.GNB = globalThis.GNB || {};

(function (GNB, BAN) {
  "use strict";

  // PACE is the pause before each request after the first.
  GNB.PACE = 1200;

  var net = BAN.net("Game Nerdz");
  GNB.net = net;
  GNB.CHALLENGE = net.CHALLENGE;
  GNB.fetchPage = net.fetchPage;
  GNB.after = net.after;
  GNB.NO_ORDER = "Game Nerdz answered with no order; sign in and try again";

  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var DATE = /^([A-Z][a-z]{2}) (\d{1,2})(?:st|nd|rd|th) (\d{4})$/;

  function text(el) {
    return el ? el.textContent.replace(/\s+/g, " ").trim() : "";
  }

  // date reads "Nov 25th 2026" as {year, month, day}, or null.
  GNB.date = function (s) {
    var m = DATE.exec(String(s).replace(/\s+/g, " ").trim());
    var month = m ? MONTHS.indexOf(m[1]) + 1 : 0;
    if (!month) {
      return null;
    }
    var date = { year: Number(m[3]), month: month, day: Number(m[2]) };
    return date.day >= 1 && date.day <= BAN.daysIn(date.year, month) ? date : null;
  };

  // money reads "$1,234.56" and "-$740.38" in cents, or null for any other
  // shape.
  GNB.money = function (s) {
    var t = String(s).replace(/\s+/g, " ").trim();
    var minus = t.charAt(0) === "-";
    var c = BAN.cents(minus ? t.slice(1) : t);
    return c === null ? null : minus ? -c : c;
  };

  GNB.orderURL = function (id) {
    return "/account.php?action=view_order&order_id=" + id;
  };

  GNB.invoiceURL = function (id) {
    return "/account.php?action=print_invoice&order_id=" + id;
  };

  // invoiceIn reads an order's invoice into its lines, [{ quantity, sku,
  // title }], or null where the page holds no invoice. The rest of the page
  // (the addresses, the payment) is not read.
  GNB.invoiceIn = function (doc) {
    var table = doc.querySelector("table.InvoiceTable");
    if (!table) {
      return null;
    }
    var rows = [];
    table.querySelectorAll("tr").forEach(function (tr) {
      var sku = tr.querySelector("td.ProductSku");
      var details = tr.querySelector("td.ProductDetails");
      if (!sku || !details) {
        return;
      }
      var own = details.cloneNode(true);
      own.querySelectorAll("div").forEach(function (div) {
        div.remove();
      });
      rows.push({ quantity: text(tr.querySelector("td.ProductQuantity")), sku: text(sku), title: text(own) });
    });
    return rows;
  };

  // invoiceSKU is the SKU the invoice gives a line, by its title and count,
  // or "" where it gives none, or more than one.
  GNB.invoiceSKU = function (rows, line) {
    var skus = [];
    rows.forEach(function (r) {
      if (r.title === line.title && r.quantity === String(line.quantity) && r.sku && skus.indexOf(r.sku) < 0) {
        skus.push(r.sku);
      }
    });
    return skus.length === 1 ? skus[0] : "";
  };

  GNB.NO_LIST = "Game Nerdz answered with no order list; sign in and try again";
  GNB.PAGER = "Game Nerdz's order list has pages BANner cannot follow; nothing saved";

  // readList reads a page of the order list, { orders: [{ id, date, status
  // }], unreadable }, date being when it was placed, and refuses a page with
  // no list on it.
  GNB.readList = function (doc) {
    var list = doc.querySelector("section.account-content > .account-list");
    if (!list || text(doc.querySelector(".page-heading")) !== "Orders") {
      throw new Error(GNB.NO_LIST);
    }
    var read = { orders: [], unreadable: 0 };
    Array.prototype.forEach.call(list.children, function (entry) {
      if (!entry.classList.contains("account-listItem")) {
        return;
      }
      var link = entry.querySelector(".account-product-title a[href]");
      var id = /[?&]order_id=(\d+)(?:&|$)/.exec((link && link.getAttribute("href")) || "");
      var date = null;
      Array.prototype.forEach.call(entry.querySelectorAll(".account-product-detail"), function (detail) {
        if (text(detail.querySelector(".account-product-detail-heading")) === "Order Placed") {
          date = GNB.date(text(detail.querySelector("span")));
        }
      });
      if (!id || !date || text(link) !== "Order #" + id[1]) {
        read.unreadable++;
        return;
      }
      read.orders.push({ id: id[1], date: date, status: text(entry.querySelector(".account-orderStatus-label")) });
    });
    return read;
  };

  // nextPage is the address of the list's next page, or "" on the last. The
  // pager is BigCommerce's: empty on a list of one page, and otherwise one
  // item marked current, with a next link on all but the last. A pager in
  // any other shape is refused rather than taken for the last page.
  GNB.nextPage = function (doc, base) {
    var pager = doc.querySelector(".pagination-list");
    if (!pager) {
      throw new Error(GNB.PAGER);
    }
    if (!pager.querySelector("li")) {
      return "";
    }
    if (!pager.querySelector(".pagination-item--current")) {
      throw new Error(GNB.PAGER);
    }
    var link = pager.querySelector(".pagination-item--next a[href]");
    if (!link) {
      return "";
    }
    var url = new URL(link.getAttribute("href"), base);
    if (url.origin !== new URL(base).origin) {
      throw new Error(GNB.PAGER);
    }
    return url.href;
  };

  // firstPage is the list's first page when href is a later one, else "".
  GNB.firstPage = function (href) {
    var url = new URL(href);
    var page = url.searchParams.get("page");
    if (!page || page === "1") {
      return "";
    }
    url.searchParams.set("page", "1");
    return url.href;
  };

  // A line's title, after its count: "3 × Curse of Misfortunes ...".
  var LINE = /^(\d+) × (.+)$/;

  // productOf is the store's product id, which a line's picture carries in
  // its path, or "" for a line with none.
  function productOf(entry) {
    var img = entry.querySelector("img");
    var attrs = ["src", "data-src", "srcset", "data-srcset"];
    for (var i = 0; img && i < attrs.length; i++) {
      var m = /\/products\/(\d+)\//.exec(img.getAttribute(attrs[i]) || "");
      if (m) {
        return m[1];
      }
    }
    return "";
  }

  function pairs(dl) {
    var out = [];
    var keys = dl ? dl.querySelectorAll("dt") : [];
    for (var i = 0; i < keys.length; i++) {
      var value = keys[i].nextElementSibling;
      out.push([text(keys[i]).replace(/:$/, ""), value && value.tagName === "DD" ? text(value) : ""]);
    }
    return out;
  }

  // orderIn reads an order's page into { number, status, date, total, lines,
  // unreadable, totals }: lines one per line read, { title, quantity, each,
  // product }, each a copy's price in cents; totals the order's, [label,
  // cents or null]; total what was left to pay. It refuses a page with no
  // order, or with another order than id.
  GNB.orderIn = function (doc, id) {
    var heading = /^Order #(\d+)$/.exec(text(doc.querySelector(".page-heading")));
    var list = doc.querySelector(".account-content .account-list");
    if (!heading || !list || (id && heading[1] !== String(id))) {
      throw new Error(GNB.NO_ORDER);
    }
    var details = {};
    pairs(doc.querySelector(".account-sidebar dl")).forEach(function (p) {
      details[p[0]] = p[1];
    });
    var order = {
      number: heading[1],
      status: details["Order status"] || "",
      date: GNB.date(details["Order date"] || ""),
      total: GNB.money(details["Order total"] || ""),
      lines: [],
      unreadable: 0,
      totals: pairs(doc.querySelector("dl.account-orderTotal")).map(function (p) {
        return [p[0], GNB.money(p[1])];
      }),
    };
    Array.prototype.forEach.call(list.children, function (entry) {
      if (!entry.classList.contains("account-listItem")) {
        return;
      }
      var line = LINE.exec(text(entry.querySelector(".account-product-title")));
      var each = GNB.money(text(entry.querySelector(".account-product-price")));
      if (!line || Number(line[1]) < 1 || each === null || each < 0) {
        order.unreadable++;
        return;
      }
      order.lines.push({ title: line[2], quantity: Number(line[1]), each: each, product: productOf(entry) });
    });
    return order;
  };
})(globalThis.GNB, globalThis.BAN);
