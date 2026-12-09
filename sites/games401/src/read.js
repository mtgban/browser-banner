// The store's pages (SPECIFICATIONS.md, section 2): the order list the
// account page draws, which the server sends a page at a time as HTML, and
// an order on it. Amounts are read from what the server sends, in Canadian
// dollars: the theme can redraw the page's prices in another currency.

globalThis.G4B = globalThis.G4B || {};

(function (G4B, BAN) {
  "use strict";

  var net = BAN.net("401 Games");
  // PACE is the pause before each request after the first.
  G4B.PACE = 1500;
  G4B.after = net.after;
  G4B.deadline = net.deadline;
  G4B.CHALLENGE = net.CHALLENGE;

  G4B.SIGNED_OUT = "Sign in to 401 Games to read your orders";
  G4B.NO_LIST = "401 Games did not send its order list";

  // listURL is the nth page of the order list, as the account page asks
  // for it.
  G4B.listURL = function (n) {
    return "/account?view=flits_order_template&page=" + n;
  };

  // get asks for one of the store's own addresses, as how(response) reads
  // it. An answer the store sent from its sign-in page is a visitor it has
  // not signed in.
  function get(url, how) {
    return fetch(url, { credentials: "same-origin", signal: net.deadline() })
      .then(function (response) {
        if (response.url && /^\/account\/login\b/.test(new URL(response.url, location.href).pathname)) {
          throw new Error(G4B.SIGNED_OUT);
        }
        return how(net.check(response));
      })
      .catch(net.timedOut);
  }

  // getPage reads one page of the order list, parsed.
  G4B.getPage = function (n) {
    return get(G4B.listURL(n), function (response) {
      return response.text();
    }).then(function (text) {
      return new DOMParser().parseFromString(text, "text/html");
    });
  };

  // getJSON reads one of the store's JSON answers; a 404, null.
  G4B.getJSON = function (url) {
    return get(url, function (response) {
      return response.json();
    }).catch(function (err) {
      if (/ answered 404$/.test(err.message)) {
        return null;
      }
      throw err;
    });
  };

  function clean(el) {
    return el ? el.textContent.replace(/\s+/g, " ").trim() : "";
  }

  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  // dateOf reads "May 27 2026" into { year, month, day }, or null.
  G4B.dateOf = function (text) {
    var m = /^([A-Z][a-z]{2})[a-z]* (\d{1,2}),? (\d{4})$/.exec(text);
    var month = m ? MONTHS.indexOf(m[1]) + 1 : 0;
    if (!month || Number(m[2]) < 1 || Number(m[2]) > BAN.daysIn(Number(m[3]), month)) {
      return null;
    }
    return { year: Number(m[3]), month: month, day: Number(m[2]) };
  };

  // The labels of an order's amounts, by the key Flits marks each with.
  // Sub Total and Shipping Cost are all its locale names.
  var AMOUNTS = { "order_page.subtotal": "subtotal", "order_page.shipping_and_handling": "shipping" };

  // lineIn reads one of an order's lines: { variant, handle, title,
  // quantity, each }, each its price in cents; or null.
  function lineIn(item) {
    var variant = item.getAttribute("data-flits-variant-id") || "";
    var link = item.querySelector('a[href^="/products/"]');
    var handle = link ? /^\/products\/([a-z0-9-]+)(?:[?#]|$)/.exec(link.getAttribute("href")) : null;
    var title = clean(item.querySelector(".flits-product-name"));
    var count = clean(item.querySelector(".flits-product-quantity-badge"));
    var each = BAN.cents(clean(item.querySelector(".flits-product-price")));
    if (!/^\d+$/.test(variant) || !handle || !title || !/^[1-9]\d*$/.test(count) || each === null) {
      return null;
    }
    return { variant: variant, handle: handle[1], title: title, quantity: Number(count), each: each };
  }

  // orderIn reads one order of the list: { number, date, items, payment,
  // fulfillment, subtotal, shipping, grand, lines, unreadable }, amounts in
  // cents, null where the order shows none or one it does not name; or null
  // where its number, date or count of items does not read.
  G4B.orderIn = function (card) {
    var values = {};
    card.querySelectorAll(".flits-order-label").forEach(function (label) {
      var key = label.getAttribute("data-flits-lang");
      if (key && !(key in values) && label.nextElementSibling) {
        values[key] = clean(label.nextElementSibling);
      }
    });
    var number = values["order_page.order_number"] || "";
    var date = G4B.dateOf(clean(card.querySelector(".flits-order-date")));
    var items = values["order_page.total_items"] || "";
    if (!/^401-\d+$/.test(number) || !date || !/^\d+$/.test(items)) {
      return null;
    }
    var order = {
      number: number,
      date: date,
      items: Number(items),
      payment: values["order_page.payment_status"] || "",
      fulfillment: values["order_page.fulfillment_status"] || "",
      subtotal: null,
      shipping: null,
      grand: BAN.cents(clean(card.querySelector(".flits-grand-total .flits-strong"))),
      lines: [],
      unreadable: 0,
      named: true,
    };
    card.querySelectorAll(".flits-order-price-breakdown .flits-price-row").forEach(function (row) {
      var label = row.querySelector("[data-flits-lang]");
      var key = label && AMOUNTS[label.getAttribute("data-flits-lang")];
      var amount = BAN.cents(clean(row.querySelector(".flits-strong")));
      if (!key || amount === null || order[key] !== null) {
        order.named = false;
        return;
      }
      order[key] = amount;
    });
    card.querySelectorAll(".flits-line-items .flits-order-item").forEach(function (item) {
      var line = lineIn(item);
      if (line) {
        order.lines.push(line);
      } else {
        order.unreadable++;
      }
    });
    return order;
  };

  // listIn reads a page of the order list: { orders, unreadable }, the
  // orders in the page's order, newest first. A page that is not the list
  // is refused.
  G4B.listIn = function (doc) {
    var box = doc.querySelector(".flits-desktop-content");
    if (!box) {
      throw new Error(G4B.NO_LIST);
    }
    var orders = [];
    var unreadable = 0;
    box.querySelectorAll(".flits-order-card:not(.flits-skeleton-order-card)").forEach(function (card) {
      var order = G4B.orderIn(card);
      if (order) {
        orders.push(order);
      } else {
        unreadable++;
      }
    });
    return { orders: orders, unreadable: unreadable };
  };

  // listed is what an order's lines come to at the prices they list.
  G4B.listed = function (order) {
    return order.lines.reduce(function (n, l) {
      return n + l.quantity * l.each;
    }, 0);
  };

  // whole says whether an order's lines read whole: every line read, as
  // many copies as the order counts, coming to its subtotal, and no amount
  // the store does not name. The grand total can hold tax the list shows no
  // row for, so it is not held to the others.
  G4B.whole = function (order) {
    var copies = order.lines.reduce(function (n, l) {
      return n + l.quantity;
    }, 0);
    return !order.unreadable && order.named && copies === order.items &&
      order.subtotal !== null && G4B.listed(order) === order.subtotal;
  };
})(globalThis.G4B, globalThis.BAN);
