// Reads Game Nerdz's account pages (SPECIFICATIONS.md, section 2): an
// order's own page, which the server renders whole.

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
