// Reads Hareruya's account pages (SPECIFICATIONS.md, section 2): the order
// list, and an order's own page.

globalThis.HAB = globalThis.HAB || {};

(function (HAB, BAN) {
  "use strict";

  // PACE is the pause before each request after the first.
  HAB.PACE = 1500;
  // PAGE_SIZE is the most orders the list shows on one page.
  HAB.PAGE_SIZE = 100;

  var net = BAN.net("Hareruya");
  HAB.CHALLENGE = net.CHALLENGE;
  HAB.fetchPage = net.fetchPage;
  HAB.after = net.after;
  HAB.deadline = net.deadline;
  HAB.NO_LIST = "Hareruya answered with no order list; sign in and try again";
  HAB.NO_ORDER = "Hareruya answered with no order; sign in and try again";
  HAB.NO_COUNT = "Hareruya's list did not say how many orders it holds; nothing saved";
  HAB.SHORT = function (read, count) {
    return "Hareruya's list holds " + count + " orders, and only " + read + " could be found; nothing saved";
  };

  var HISTORY = "/en/mypage/shopping_history";

  HAB.listURL = function (page) {
    return HISTORY + "?pageSize=" + HAB.PAGE_SIZE + "&page=" + page;
  };

  HAB.orderURL = function (id) {
    return HISTORY + "/detail/" + id;
  };

  // The progress picture each order carries, by its number.
  HAB.STATUSES = {
    1: "Confirming order",
    2: "Confirming payment",
    3: "Canceled",
    5: "Shipped",
    6: "Preparing",
    7: "Temporary order",
  };
  HAB.CANCELED = HAB.STATUSES[3];

  function text(el) {
    return el ? el.textContent.replace(/\s+/g, " ").trim() : "";
  }

  // date reads "11/21/2026", month first, as {year, month, day}, or null.
  HAB.date = function (s) {
    var m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(s).trim());
    if (!m) {
      return null;
    }
    var date = { year: Number(m[3]), month: Number(m[1]), day: Number(m[2]) };
    return date.month >= 1 && date.month <= 12 && date.day >= 1 && date.day <= BAN.daysIn(date.year, date.month) ? date : null;
  };

  var WHOLE = "(\\d{1,3}(?:,\\d{3})+|\\d+)";
  var YEN = new RegExp("^¥ ?" + WHOLE + "$");
  var POINTS = new RegExp("^" + WHOLE + " Points?$");

  function whole(re, s) {
    var m = re.exec(String(s).replace(/\s+/g, " ").trim());
    return m ? Number(m[1].replace(/,/g, "")) : null;
  }

  // yen reads "¥ 1,600" as 1600, and points "1,001 Points" as 1001; either
  // answers null for any other shape.
  HAB.yen = function (s) {
    return whole(YEN, s);
  };
  HAB.points = function (s) {
    return whole(POINTS, s);
  };

  // statusOf names the progress picture under el, or "" for none it knows.
  HAB.statusOf = function (el) {
    var img = el && el.querySelector("img[src]");
    var m = img && /shopping_status_(\d+)\.gif$/.exec(img.getAttribute("src"));
    return m && HAB.STATUSES[m[1]] ? HAB.STATUSES[m[1]] : "";
  };

  // readList reads a page of the order list, { orders: [{ id, number, date,
  // status }], unreadable, count }, count being how many orders the list
  // says it holds, and refuses a page with no list on it.
  HAB.readList = function (doc) {
    var list = doc.querySelector("ul.ec-orderHistory__list");
    if (!list) {
      throw new Error(HAB.NO_LIST);
    }
    var read = { orders: [], unreadable: 0, count: whole(new RegExp("^" + WHOLE + " Items?$"), text(doc.querySelector(".count_number"))) };
    Array.prototype.forEach.call(list.children, function (entry) {
      if (!entry.classList.contains("ec-orderHistory__list__item") || entry.classList.contains("ec-orderHistory__list__item--th")) {
        return;
      }
      var link = entry.querySelector(".ec-orderHistory__list__item__id a[href]");
      var id = link && /\/shopping_history\/detail\/(\d+)$/.exec(new URL(link.getAttribute("href"), location.href).pathname);
      var number = text(link);
      var date = HAB.date(text(entry.querySelector(".ec-orderHistory__list__item__date .ec-orderHistory__list__item__content__rightSideInSp")));
      if (!id || !/^\d+$/.test(number) || !date) {
        read.unreadable++;
        return;
      }
      read.orders.push({ id: id[1], number: number, date: date, status: HAB.statusOf(entry.querySelector(".ec-orderHistory__list__item__condition")) });
    });
    return read;
  };

  // The order's totals, by the label each row is headed with.
  var TOTALS = {
    "Item Total(tax incl.)": ["items", HAB.yen],
    Postage: ["postage", HAB.yen],
    Fee: ["fee", HAB.yen],
    "Points Used": ["points", HAB.points],
    "Order Total(tax incl.)": ["total", HAB.yen],
    "Points Earned": ["earned", HAB.points],
  };

  function rows(table) {
    return table ? Array.prototype.slice.call(table.querySelectorAll("tr")) : [];
  }

  // orderIn reads an order's page into { number, date, status, lines,
  // totals, why }: lines one per row, { title, quantity, yen } with yen the
  // row's total; why says what in the totals did not read, or is "". It
  // refuses a page with no order, or with another order than number when
  // one is given.
  HAB.orderIn = function (doc, number) {
    var head = {};
    rows(doc.querySelector("table.formdetail_.order_")).forEach(function (tr) {
      head[text(tr.querySelector("th"))] = text(tr.querySelector("td"));
    });
    var goods = doc.querySelector("table.formlist_.goodslist_");
    if (!/^\d+$/.test(head["Order ID"] || "") || !goods || (number && head["Order ID"] !== number)) {
      throw new Error(HAB.NO_ORDER);
    }
    var order = {
      number: head["Order ID"],
      date: HAB.date(head["Order Date"] || ""),
      status: HAB.statusOf(doc.querySelector(".processimage_")),
      lines: [],
      totals: {},
      why: "",
    };
    rows(goods).forEach(function (tr) {
      var name = tr.querySelector("td.name_");
      if (!name) {
        return;
      }
      var q = text(tr.querySelector("td.qty_"));
      order.lines.push({
        title: text(name),
        quantity: /^\d+$/.test(q) ? Number(q) : null,
        yen: HAB.yen(text(tr.querySelector("td.amt_"))),
      });
    });
    rows(doc.querySelector("table.formdetail_.sales_")).forEach(function (tr) {
      var label = text(tr.querySelector("th"));
      if (!label) {
        return;
      }
      var known = TOTALS[label];
      var value = known ? known[1](text(tr.querySelector("td"))) : null;
      if (!known) {
        order.why = order.why || "a total headed " + label;
      } else if (value === null) {
        order.why = order.why || label + " does not read";
      } else {
        order.totals[known[0]] = value;
      }
    });
    return order;
  };
})(globalThis.HAB, globalThis.BAN);
