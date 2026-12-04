// Reads ABU Games' order lists as the account app draws them
// (SPECIFICATIONS.md, section 2): how many orders a list holds, the page in
// front, its orders, and the button to the next page.

globalThis.ABUB = globalThis.ABUB || {};

(function (ABUB, BAN) {
  "use strict";

  var net = BAN.net("ABU");
  ABUB.after = net.after;
  // PACE is the wait before each page after the first, short since the app
  // can go to its error page on its own mid-walk; LOOK how often the page is
  // looked at while the app draws one, for at most DRAW_WAIT.
  ABUB.PACE = 500;
  ABUB.LOOK = 200;
  ABUB.DRAW_WAIT = 15000;

  ABUB.NO_LIST = "There is no order list on this page; sign in and reload it";
  ABUB.MOVED = "ABU's list changed while it was read; try again";
  ABUB.NOT_NEWEST = "ABU's list is not newest first; reload it and try again";
  ABUB.LEFT = "ABU's site left the list; reload it and try again";
  ABUB.SLOW = "ABU's next page did not load; reload the list and try again";

  // KINDS are the two lists: where each is, the headings of an order's
  // columns, and the shape of its number.
  ABUB.KINDS = {
    orders: {
      path: /^\/account\/orders\/list\/?$/,
      columns: ["order #", "order placed", "order status", "total", "ship to", "points"],
      number: /^\d+$/,
    },
    buylist: {
      path: /^\/account\/buylistorders\/list\/?$/,
      columns: ["buylist order #", "buylist placed", "buylist status", "total", "payment type", "details"],
      number: /^B\d+$/,
    },
  };

  var COUNT = /^(\d+) orders?$/;
  var PLACED = /^(\d{4})-(\d{2})-(\d{2}) \d{2}:\d{2}:\d{2}$/;
  // POINTS are written as the page writes them: the store gives some as
  // -9.4100000000001.
  var POINTS = /^-?\d+(?:\.\d+)?$/;

  function clean(el) {
    return el ? el.textContent.replace(/\s+/g, " ").trim() : "";
  }

  function cells(tr) {
    return Array.prototype.filter.call(tr.children, function (c) {
      return c.tagName === "TD" || c.tagName === "TH";
    });
  }

  // listIn reads the list of kind as drawn: { count, page, rows, sign, next },
  // the orders it says it holds, the page in front, each order on it or null
  // where one does not read, the orders' first column as written, which tells
  // one page from another even where none read, and the next page's button,
  // or null on the last. A page with no list is refused.
  ABUB.listIn = function (doc, kind) {
    var amount = COUNT.exec(clean(doc.querySelector("h5.orderAmount")));
    if (!amount) {
      throw new Error(ABUB.NO_LIST);
    }
    var tables = doc.querySelectorAll("div.panel > table.table.borderless");
    var rows = [];
    var sign = [];
    for (var i = 0; i < tables.length; i++) {
      rows.push(order(tables[i], ABUB.KINDS[kind]));
      var first = tables[i].querySelector("tbody td");
      sign.push(clean(first));
    }
    var pager = doc.querySelector("div.btn-group > input");
    var page = tables.length ? 1 : null;
    var next = null;
    if (pager) {
      var buttons = pager.parentElement.querySelectorAll("button");
      page = null;
      for (var j = 0; j < buttons.length; j++) {
        var said = clean(buttons[j]);
        if (/^\d+$/.test(said) && buttons[j].disabled) {
          page = Number(said);
        } else if (said === "NEXT" && !buttons[j].disabled) {
          next = buttons[j];
        }
      }
    }
    return { count: Number(amount[1]), page: page, rows: rows, sign: sign.join(","), next: next };
  };

  // order reads one order's table: { number, placed, date, status, total }
  // and, of an order, its points as written, of a buylist order, how it was
  // paid; or null. The ship-to column is never read.
  function order(table, k) {
    var trs = table.querySelectorAll("tr");
    if (trs.length !== 2) {
      return null;
    }
    var head = cells(trs[0]).map(function (c) {
      return clean(c).toLowerCase();
    });
    var c = cells(trs[1]);
    if (head.join("|") !== k.columns.join("|") || c.length !== k.columns.length) {
      return null;
    }
    var number = clean(c[0]);
    var placed = clean(c[1]);
    var date = PLACED.exec(placed);
    var status = clean(c[2]);
    var total = BAN.cents(clean(c[3]));
    if (!k.number.test(number) || !date || !status || total === null) {
      return null;
    }
    var out = {
      number: number,
      placed: placed,
      date: { year: Number(date[1]), month: Number(date[2]), day: Number(date[3]) },
      status: status,
      total: total,
    };
    if (k === ABUB.KINDS.orders) {
      out.points = clean(c[5]);
      if (!POINTS.test(out.points)) {
        return null;
      }
    } else {
      out.payment = clean(c[4]);
      if (!out.payment) {
        return null;
      }
    }
    return out;
  }

  // until answers true once ready() holds, false once alive() does not, and
  // throws said after ms, or LEFT once the app has left path.
  ABUB.until = function (ready, ms, said, alive, path) {
    var waited = 0;
    function look() {
      if (!alive()) {
        return false;
      }
      if (!path.test(location.pathname)) {
        throw new Error(ABUB.LEFT);
      }
      if (ready()) {
        return true;
      }
      if (waited >= ms) {
        throw new Error(said);
      }
      waited += ABUB.LOOK;
      return ABUB.after(ABUB.LOOK).then(look);
    }
    return Promise.resolve().then(look);
  };
})(globalThis.ABUB, globalThis.BAN);
