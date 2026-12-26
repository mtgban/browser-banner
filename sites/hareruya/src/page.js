// The panel on Hareruya's order pages (SPECIFICATIONS.md, section 5): a
// range and Download CSV on the order history, Send to BAN and CSV on an
// order.

(function (HAB, BAN) {
  "use strict";

  // FIRST_YEAR is the oldest year offered, well before the oldest order
  // seen, from 2019.
  var FIRST_YEAR = 2008;
  var RECENT = [30, 90, 120];

  var path = location.pathname.replace(/\/+$/, "");

  var plural = HAB.plural;
  var saying = HAB.saying;

  function button(className, text, click) {
    var made = document.createElement("button");
    made.type = "button";
    made.className = className;
    made.textContent = text;
    made.addEventListener("click", click);
    return made;
  }

  // history is the order list's panel, core/walk.js's. The list says nothing
  // of how many copies an order holds or what it came to, so each order in
  // range is opened; it says how many orders it holds, so a walk short of
  // that fails.
  function history() {
    return BAN.walk({
      panel: HAB.panel(),
      hint: "Save your orders as CSV, one line per order; each order is opened for its items and totals",
      firstYear: FIRST_YEAR,
      recent: RECENT,
      stem: "hareruya-orders",
      net: HAB,
      first: function () {
        return HAB.listURL(1);
      },
      next: function (doc, href, n) {
        return HAB.listURL(n + 1);
      },
      readList: HAB.readList,
      counted: { none: HAB.NO_COUNT, short: HAB.SHORT },
      orderURL: function (o) {
        return HAB.orderURL(o.id);
      },
      readOrder: function (doc, o) {
        var order;
        try {
          order = HAB.orderIn(doc, o.number);
        } catch (err) {
          if (err.message !== HAB.NO_ORDER) {
            throw err;
          }
        }
        return order ? HAB.orderRow(order, o.date) : null;
      },
      csv: HAB.historyCSV,
    });
  }

  // order is one order's panel: Send to BAN and CSV, its cards read from the
  // page on the click and priced at the day's rate.
  function order() {
    var panel = HAB.panel();
    var run = null;
    var waiting = false;

    // read answers with the order's lines, or throws what stops it.
    function read(rate) {
      var found = HAB.orderIn(document);
      if (found.status === HAB.CANCELED) {
        throw new Error("This order was canceled; it has no cards to send");
      }
      return HAB.orderLines(found, rate);
    }

    function cards(r) {
      return r.lines.reduce(function (n, l) {
        return n + l.quantity;
      }, 0);
    }

    function left(r) {
      var out = [];
      if (r.left.none) {
        out.push(plural(r.left.none, "line", "lines") + " with no copies");
      }
      if (r.left.unreadable) {
        out.push(plural(r.left.unreadable, "unreadable line", "unreadable lines"));
      }
      return (out.length ? "; left out: " + out.join(", ") : "") +
        (r.unpriced ? "; no exchange rate, so " + plural(r.unpriced, "line", "lines") + " without a price" : "") +
        (r.unread ? "; " + plural(r.unread, "line carries", "lines carry") + " words BANner does not read" : "");
    }

    // got reads the order at rate, or answers null having said why there
    // is nothing to act on.
    function got(what, rate) {
      var r;
      try {
        r = read(rate);
      } catch (err) {
        panel.fail(saying(err));
        return null;
      }
      if (!r.lines.length) {
        panel.fail("No cards to " + what + left(r));
        return null;
      }
      return r;
    }

    function number() {
      try {
        return HAB.orderIn(document).number;
      } catch (err) {
        return "";
      }
    }

    function save() {
      panel.clear();
      waiting = false;
      var token = {};
      run = token;
      panel.busy(true);
      HAB.fetchRate().then(function (rate) {
        if (run !== token) {
          return;
        }
        run = null;
        panel.busy(false);
        var r = got("save", rate);
        if (!r) {
          return;
        }
        var name = "hareruya-order-" + number() + ".csv";
        HAB.download(HAB.orderCSV(r.lines), name);
        panel.word(plural(cards(r), "card", "cards"));
        panel.mark("done");
        panel.recap("Saved " + name + left(r));
      });
    }

    // send opens mtgban's tab on the click and gives it the lines once the
    // rate is in; another send takes over from one still waiting.
    function send() {
      panel.clear();
      var token = {};
      run = token;
      var r = null;
      var rows = HAB.fetchRate().then(function (rate) {
        if (run !== token) {
          return null;
        }
        r = got("send", rate);
        return r ? { csv: HAB.orderCSV(r.lines), rows: r.lines.length } : null;
      });
      panel.recap("Waiting for mtgban's upload page to take the order");
      waiting = true;
      HAB.handOff(rows, function (said) {
        if (run !== token) {
          return;
        }
        run = null;
        waiting = false;
        if (said === HAB.REPLACED || said === null) {
          return;
        }
        if (said) {
          panel.fail(said);
          return;
        }
        panel.word(plural(cards(r), "card", "cards"));
        panel.mark("done");
        panel.recap("Sent " + plural(cards(r), "card", "cards") + " to BAN" + left(r));
      });
    }

    panel.actions.appendChild(button("ban-go ban-send", "Send to BAN", send));
    panel.actions.appendChild(button("ban-go ban-csv", "CSV", save));
    panel.hint("Send this order's cards to BAN, or save them as CSV");

    return {
      panel: panel,
      cancel: function () {
        HAB.cancelSend();
        run = null;
        panel.busy(false);
        if (waiting) {
          waiting = false;
          panel.clear();
        }
      },
    };
  }

  var shown = null;
  if (path === "/en/mypage/shopping_history") {
    shown = history();
  } else if (/^\/en\/mypage\/shopping_history\/detail\/\d+$/.test(path)) {
    shown = order();
  }
  if (!shown) {
    return;
  }
  document.body.appendChild(shown.panel.root);
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      shown.cancel();
    }
  });
})(globalThis.HAB, globalThis.BAN);
