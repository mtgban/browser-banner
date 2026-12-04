// Cuts a fixture from one of MTGMintCard's pages, given as a parsed
// document: a page of the order history, a purchase, a buylist sale, or the
// cart. What the scripts read stays, renumbered and redated; the account's
// name, email, addresses, remarks, payment and tracking go. Plain script,
// so a page can run it as it is.

globalThis.CUT = (function () {
  "use strict";

  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  var PATHS = { Purchase: "/account-history-info", Buylist: "/buylist-account-history-info" };

  // The labels of a record's page that stay; every other one is the
  // account's.
  var KEPT = ["Sales Record", "Order Date", "Date", "Status"];

  function tidy(html) {
    return html.replace(/^[ \t]+/gm, "").replace(/[ \t]+$/gm, "").replace(/\n{2,}/g, "\n");
  }

  function id(n) {
    return String(700001 + n);
  }

  // date is record n's made-up date, as the pages print it: 37 days apart,
  // newest first from Nov 26, 2026.
  function date(n) {
    var d = new Date(Date.UTC(2026, 10, 26 - 37 * n));
    return MONTHS[d.getUTCMonth()] + " " + String(d.getUTCDate()).padStart(2, "0") + ", " + d.getUTCFullYear();
  }

  // status is a status's words, without the tracking number after them.
  function status(el) {
    return el.textContent.replace(/\s+/g, " ").replace(/\s*\[.*$/, "").trim();
  }

  // list keeps a page of the history, its first keep records renumbered
  // and redated from n, and its page links.
  function list(doc, keep, n) {
    var main = doc.querySelector(".col-md-9");
    var table = main.querySelector("table");
    var rows = Array.prototype.slice.call(table.rows, 1);
    rows.forEach(function (tr, i) {
      if (i >= keep) {
        tr.remove();
        return;
      }
      var c = tr.cells;
      var type = c[1].textContent.trim();
      c[0].textContent = date(n + i);
      c[2].textContent = id(n + i);
      c[3].querySelector("a").setAttribute("href", "https://www.mtgmintcard.com" + PATHS[type] + "?order_id=" + id(n + i));
      c[4].textContent = status(c[4]);
    });
    var pages = main.querySelector(".pagination");
    var parts = ["<h3>Order History</h3>", table.outerHTML];
    if (pages) {
      parts.push('<div class="text-center">' + pages.outerHTML + "</div>");
    }
    return tidy('<div class="col-md-9">\n' + parts.join("\n") + "\n</div>\n");
  }

  // record keeps a purchase's or a sale's heading, the lines KEPT says, and
  // its table, as record n.
  function record(doc, n) {
    var main = doc.querySelector(".col-md-9");
    var kept = [];
    main.querySelectorAll("dl").forEach(function (dl) {
      var label = dl.querySelector("dt").textContent.trim();
      var dd = dl.querySelector("dd");
      if (KEPT.indexOf(label) < 0) {
        return;
      }
      dd.textContent = label === "Sales Record" ? id(n) : label === "Status" ? status(dd) : date(n);
      kept.push(dl.outerHTML);
    });
    var parts = [
      main.querySelector("h3").outerHTML,
      '<div class="row">\n<div class="col-sm-4">\n' + kept.join("\n") + "\n</div>\n</div>",
      main.querySelector("table").outerHTML,
    ];
    return tidy('<div class="col-md-9">\n' + parts.join("\n") + "\n</div>\n");
  }

  // cart keeps the cart's table, its buttons' scripts gone.
  function cart(doc) {
    var table = doc.getElementById("ShoppingCartDetail");
    table.querySelectorAll("[onclick], [onchange]").forEach(function (el) {
      el.removeAttribute("onclick");
      el.removeAttribute("onchange");
    });
    return tidy('<div class="col-md-9">\n' + table.outerHTML.replace(/></g, ">\n<") + "\n</div>\n");
  }

  return { list: list, record: record, cart: cart, id: id, date: date };
})();
