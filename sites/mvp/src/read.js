// Reads MVP Sports and Games (SPECIFICATIONS.md, sections 2 and 3): the
// order list, as the store's own list asks for it, and an order's page.

globalThis.MVPB = globalThis.MVPB || {};

(function (MVPB, BAN) {
  "use strict";

  var net = BAN.net("MVP");
  MVPB.after = net.after;
  MVPB.PACE = 1500;
  // PAGE is the most orders the list gives at once, its own largest choice.
  MVPB.PAGE = 250;

  MVPB.NO_LIST = "MVP answered with no order list; sign in and try again";
  MVPB.MOVED = "MVP's order list changed while it was read; try again";
  MVPB.NO_ORDER = "There is no order on this page; sign in and reload it";

  // listPage asks for page n of the orders, newest first, with the page's
  // own session.
  function listPage(n) {
    var body = new URLSearchParams({ PageNumber: String(n), PageSize: String(MVPB.PAGE), SortBy: "Date", SortType: "desc" });
    return fetch("/GetOrders", {
      method: "POST",
      credentials: "same-origin",
      signal: net.deadline(),
      headers: { Accept: "application/json" },
      body: body,
    })
      .then(net.check)
      .then(function (response) {
        return response.json();
      })
      .catch(function (err) {
        if (err && err.name === "SyntaxError") {
          throw new Error(MVPB.NO_LIST);
        }
        return net.timedOut(err);
      })
      .then(function (answer) {
        if (!answer || !Array.isArray(answer.DataList) || typeof answer.OrginalCount !== "number" || typeof answer.PagesCount !== "number") {
          throw new Error(MVPB.NO_LIST);
        }
        return answer;
      });
  }

  // listOrders answers with every order the list holds, page after page,
  // PACE apart; alive() false stops it with null. A list that does not come
  // to the count it gives, or names an order twice, is refused.
  MVPB.listOrders = function (alive) {
    var orders = [];
    var seen = Object.create(null);
    var count = null;

    function page(n) {
      return (n > 1 ? MVPB.after(MVPB.PACE) : Promise.resolve())
        .then(function () {
          return alive() ? listPage(n) : null;
        })
        .then(function (answer) {
          if (!answer || !alive()) {
            return null;
          }
          if (count === null) {
            count = answer.OrginalCount;
          } else if (answer.OrginalCount !== count) {
            throw new Error(MVPB.MOVED);
          }
          for (var i = 0; i < answer.DataList.length; i++) {
            var id = answer.DataList[i] && answer.DataList[i].Id;
            if (typeof id !== "string" || seen[id]) {
              throw new Error(MVPB.MOVED);
            }
            seen[id] = true;
            orders.push(answer.DataList[i]);
          }
          if (n < answer.PagesCount) {
            return page(n + 1);
          }
          if (orders.length !== count) {
            throw new Error(MVPB.MOVED);
          }
          return orders;
        });
    }

    return page(1);
  };

  var DAY = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "numeric", day: "numeric" });

  // listDate reads "/Date(1785556800000)/" as the day it is in the store's
  // own time zone, {year, month, day}, or null.
  MVPB.listDate = function (text) {
    var m = /^\/Date\((\d+)\)\/$/.exec(typeof text === "string" ? text : "");
    if (!m) {
      return null;
    }
    var parts = {};
    DAY.formatToParts(new Date(Number(m[1]))).forEach(function (p) {
      parts[p.type] = Number(p.value);
    });
    return { year: parts.year, month: parts.month, day: parts.day };
  };

  // listCents reads an amount the list gives as a number, 682.66, or null.
  MVPB.listCents = function (n) {
    var m = typeof n === "number" && n >= 0 ? /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(n)) : null;
    return m ? Number(m[1]) * 100 + Number(((m[2] || "") + "00").slice(0, 2)) : null;
  };

  function text(el) {
    return el ? el.textContent.replace(/\s+/g, " ").trim() : "";
  }

  // QUANTITY is a line's count: ordered, or shipped and ordered.
  var QUANTITY = /^(?:(\d+)\/)?(\d+)$/;
  var TOTAL = /^Total \((\d+) items?\) :/;

  // orderIn reads order id's page: its lines, each { sku, title, ordered,
  // price, total } or null where one does not read, and the count and total
  // it gives. A page with no order, or another order, is refused.
  MVPB.orderIn = function (doc, id) {
    var invoice = doc.querySelector('a[href*="PrintInvoice?orderno="]');
    var table = doc.querySelector("table.table-orders");
    var number = invoice ? /orderno=([A-Z0-9]+)/.exec(invoice.getAttribute("href")) : null;
    if (!table || !number || number[1] !== id) {
      throw new Error(MVPB.NO_ORDER);
    }
    var order = { id: id, lines: [], count: null, total: null };
    var rows = table.querySelectorAll(":scope > tbody > tr");
    for (var i = 0; i < rows.length; i++) {
      var cells = rows[i].querySelectorAll(":scope > td");
      var said = text(cells[0]);
      if (cells.length === 1) {
        var count = TOTAL.exec(said);
        if (count) {
          order.count = Number(count[1]);
          order.total = BAN.cents(text(cells[0].querySelector("span")));
        }
        continue;
      }
      order.lines.push(cells.length === 5 ? line(cells) : null);
    }
    return order;
  };

  // line reads a line's cells, or null.
  function line(cells) {
    var link = cells[0].querySelector('a[href^="/Item/"]');
    var sku = link ? /^\/Item\/([^/?#]+)\/?$/.exec(link.getAttribute("href")) : null;
    var q = QUANTITY.exec(text(cells[2]));
    var price = BAN.cents(text(cells[3]));
    var total = text(cells[4]);
    var title = text(cells[1]);
    if (!sku || !q || price === null || !title) {
      return null;
    }
    var ordered = Number(q[2]);
    var cost = total === "" && price === 0 ? 0 : BAN.cents(total);
    if (cost === null || cost !== ordered * price) {
      return null;
    }
    return { sku: decodeURIComponent(sku[1]), title: title, ordered: ordered, price: price, total: cost };
  }
})(globalThis.MVPB, globalThis.BAN);
