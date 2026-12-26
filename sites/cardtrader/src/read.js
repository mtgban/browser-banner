// CardTrader's order pages are one app that reads its own JSON
// (SPECIFICATIONS.md, section 2): a tab's orders, fifty a page, and one
// order with its items. Both are asked for here with the visitor's session.

globalThis.CTB = globalThis.CTB || {};

(function (CTB, BAN) {
  "use strict";

  var net = BAN.net("CardTrader");

  // PACE is the wait before every request after a run's first.
  CTB.PACE = 1500;
  CTB.after = net.after;

  // PER_PAGE is how many orders a page of the list holds; a page with
  // fewer is the last.
  CTB.PER_PAGE = 50;

  // locale is the prefix every path of the page carries, "/en-EU", or ""
  // where it carries none.
  CTB.locale = function (path) {
    var found = /^\/[a-z]{2}-[A-Z]{2}(?=\/)/.exec(path);
    return found ? found[0] : "";
  };

  // listURL is a page of the Done tab, its orders created on or after
  // since, a "2026-01-01", when given. CardTrader reads no upper bound.
  CTB.listURL = function (locale, page, since) {
    return locale + "/orders/buyer_done.json?" +
      (since ? "filter%5Bcreated_at_date_gteq%5D=" + since + "&" : "") + "page=" + page;
  };

  CTB.orderURL = function (locale, id) {
    return locale + "/orders/" + id + ".json";
  };

  // fetchPage reads one of CardTrader's pages with the session, parsed.
  CTB.fetchPage = net.fetchPage;

  CTB.NO_ORDERS = "CardTrader did not answer with your orders; sign in and try again";

  // json reads an answer's JSON, and fails with why where it is none, as a
  // page is.
  CTB.json = function (response, why) {
    return response.json().catch(function (err) {
      throw err && err.name === "SyntaxError" ? new Error(why) : err;
    });
  };

  // fetchJSON reads one of the orders' own answers; a 401 that is no
  // challenge is a visitor signed out.
  CTB.fetchJSON = function (url) {
    return fetch(url, {
      credentials: "same-origin",
      signal: net.deadline(),
      headers: { Accept: "application/json" },
    })
      .then(function (response) {
        if (response.status === 401 && !net.challenged(response)) {
          throw new Error(CTB.NO_ORDERS);
        }
        return CTB.json(net.check(response), CTB.NO_ORDERS);
      })
      .catch(net.timedOut);
  };

  // listIn is a tab's answer as { orders, count }, count what the Done tab
  // holds in range; an answer of any other shape is refused.
  CTB.listIn = function (got) {
    var count = got && got.order_counts && got.order_counts.buyer_done;
    if (!got || !Array.isArray(got.orders) || typeof count !== "number") {
      throw new Error(CTB.NO_ORDERS);
    }
    return { orders: got.orders, count: count };
  };

  // orderIn is an order's answer, refused where it holds no items.
  CTB.orderIn = function (got) {
    if (!got || !Array.isArray(got.order_items)) {
      throw new Error(CTB.NO_ORDERS);
    }
    return got;
  };
})(globalThis.CTB, globalThis.BAN);
