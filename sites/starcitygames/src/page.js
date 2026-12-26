// The panel on Star City Games' account pages (SPECIFICATIONS.md, section 5):
// a range and Download CSV on the order list, Send to BAN and CSV on an
// order.

(function (SCGB, BAN) {
  "use strict";

  // The year Star City Games opened, so no account's history is out of reach.
  var FIRST_YEAR = 1995;
  var RECENT = [30, 90, 120];

  var query = new URL(location.href).searchParams;
  var action = query.get("action");

  var plural = SCGB.plural;
  var saying = SCGB.saying;

  function button(className, text, click) {
    var made = document.createElement("button");
    made.type = "button";
    made.className = className;
    made.textContent = text;
    made.addEventListener("click", click);
    return made;
  }

  // history is the order list's panel, core/walk.js's. Its total for an
  // order is what the order came to after store credit, so each order in
  // range is opened. The list says nothing of how many orders it holds, so
  // the walk follows its next links to the last.
  function history() {
    return BAN.walk({
      panel: SCGB.panel(),
      hint: "Save your orders as CSV, one line per order; each order is opened for what it cost",
      firstYear: FIRST_YEAR,
      recent: RECENT,
      stem: "scg-orders",
      net: SCGB,
      first: function () {
        return SCGB.firstPage(location.href);
      },
      next: function (doc, href) {
        return SCGB.nextPage(doc, href);
      },
      readList: SCGB.readList,
      orderURL: function (o) {
        return SCGB.orderURL(o.id);
      },
      readOrder: function (doc, o) {
        return SCGB.orderRow(SCGB.orderIn(doc, o.id), o.date);
      },
      csv: SCGB.historyCSV,
    });
  }

  // order is one order's panel: Send to BAN and CSV, its cards read from the
  // page on the click.
  function order(id) {
    var panel = SCGB.panel();
    var run = null;
    var waiting = false;

    function read() {
      var found = SCGB.orderIn(document, id);
      if (!Array.isArray(found.items)) {
        throw new Error(SCGB.NO_ORDER);
      }
      return SCGB.orderLines(found, SCGB.printed(document));
    }

    function cards(r) {
      return r.lines.reduce(function (n, l) {
        return n + l.quantity;
      }, 0);
    }

    function left(r) {
      var l = r.left;
      var out = [];
      if (l.refunded) {
        out.push(plural(l.refunded, "refunded copy", "refunded copies"));
      }
      if (l.games) {
        out.push(plural(l.games, "card", "cards") + " of other games");
      }
      if (l.sealed) {
        out.push(plural(l.sealed, "product that is not a single", "products that are not singles"));
      }
      if (l.unreadable) {
        out.push(plural(l.unreadable, "unreadable line", "unreadable lines"));
      }
      return (out.length ? "; left out: " + out.join(", ") : "") +
        (r.unpriced ? "; " + plural(r.unpriced, "line", "lines") + " without a price" : "");
    }

    // got answers with the order's lines, or null having said why there is
    // nothing to act on.
    function got(what) {
      panel.clear();
      waiting = false;
      var r;
      try {
        r = read();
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

    // save answers while a send waits for its tab too: that tab has no
    // deadline, and the send speaks for itself once it hears.
    function save() {
      var r = got("save");
      if (!r) {
        return;
      }
      var name = "scg-order-" + id + ".csv";
      SCGB.download(SCGB.orderCSV(r.lines), name);
      panel.word(plural(cards(r), "card", "cards"));
      panel.mark("done");
      panel.recap("Saved " + name + left(r));
    }

    // send opens another tab even while one waits, which takes over from it.
    function send() {
      var r = got("send");
      if (!r) {
        return;
      }
      var token = {};
      run = token;
      panel.recap("Waiting for mtgban's upload page to take the order");
      waiting = true;
      SCGB.handOff({ csv: SCGB.orderCSV(r.lines), rows: r.lines.length }, function (said) {
        if (run !== token) {
          return;
        }
        run = null;
        waiting = false;
        if (said === SCGB.REPLACED) {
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
      // cancel withdraws the send, and clears the panel only while it still
      // says it is waiting: a CSV saved since keeps what it said.
      cancel: function () {
        SCGB.cancelSend();
        run = null;
        if (waiting) {
          waiting = false;
          panel.clear();
        }
      },
    };
  }

  var shown = null;
  if (action === "order_status") {
    shown = history();
  } else if (action === "view_order" && /^\d+$/.test(query.get("order_id") || "")) {
    shown = order(query.get("order_id"));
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
})(globalThis.SCGB, globalThis.BAN);
