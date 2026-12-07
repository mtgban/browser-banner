// An order's panel, or a package's (SPECIFICATIONS.md, section 6): Send to
// BAN and CSV, the cards read from the API on the click.

globalThis.MPB = globalThis.MPB || {};

(function (MPB) {
  "use strict";

  var plural = MPB.plural;

  // cardsPanel is one order's panel, or one package's: Send to BAN and CSV,
  // its cards read from the API on the click. what is "order" or "package".
  function cardsPanel(what, get) {
    var panel = MPB.panel();
    var run = null;
    var got = null;

    // read answers with the order and its lines, asking the API once.
    function read() {
      got = got || get().then(function (o) {
        return { number: o && o.order_number, lines: MPB.orderLines(o) };
      });
      got.catch(function () {
        got = null;
      });
      return got;
    }

    function left(read) {
      var l = read.lines.left;
      var out = [];
      if (l.refunded) {
        out.push(plural(l.refunded, "refunded card", "refunded cards"));
      }
      if (l.away) {
        out.push(plural(l.away, "card", "cards") + " replaced by another order");
      }
      if (l.unnamed) {
        out.push(plural(l.unnamed, "card", "cards") + " ManaPool replaced or refunded without saying which");
      }
      if (l.sealed) {
        out.push(plural(l.sealed, "sealed product", "sealed products"));
      }
      if (l.unreadable) {
        out.push(plural(l.unreadable, "unreadable line", "unreadable lines"));
      }
      return out.length ? "; left out: " + out.join(", ") : "";
    }

    function cards(read) {
      return read.lines.lines.reduce(function (n, l) {
        return n + l.quantity;
      }, 0);
    }

    function failed(token) {
      return function (err) {
        if (run !== token) {
          return;
        }
        run = null;
        panel.busy(false);
        panel.fail(err && err.message ? err.message : String(err));
      };
    }

    function save() {
      if (run) {
        return;
      }
      var token = {};
      run = token;
      panel.clear();
      panel.busy(true);
      read()
        .then(function (r) {
          if (run !== token) {
            return;
          }
          run = null;
          panel.busy(false);
          panel.word(plural(cards(r), "card", "cards"));
          if (!r.lines.lines.length) {
            panel.fail("No cards to save" + left(r));
            return;
          }
          var name = "mp-" + what + "-" + r.number + ".csv";
          MPB.download(MPB.orderCSV(r.lines.lines), name);
          panel.mark("done");
          panel.recap("Saved " + name + left(r));
        })
        .catch(failed(token));
    }

    // send opens mtgban's page with the cards once they are read. A read
    // that outlasts the click leaves them ready for a second one.
    function send() {
      if (run) {
        return;
      }
      var token = {};
      var clicked = Date.now();
      run = token;
      panel.clear();
      panel.busy(true);
      read()
        .then(function (r) {
          if (run !== token) {
            return;
          }
          run = null;
          panel.busy(false);
          panel.word(plural(cards(r), "card", "cards"));
          if (!r.lines.lines.length) {
            panel.fail("No cards to send" + left(r));
            return;
          }
          if (!MPB.mayOpen(clicked)) {
            panel.recap("Ready: press Send to BAN again");
            return;
          }
          try {
            MPB.sendLink({ csv: MPB.orderCSV(r.lines.lines), rows: r.lines.lines.length });
          } catch (err) {
            panel.fail(err.message);
            return;
          }
          panel.mark("done");
          panel.recap("Opened mtgban's upload with " + plural(cards(r), "card", "cards") + left(r));
        })
        .catch(failed(token));
    }

    [["ban-go ban-send", "Send to BAN", send], ["ban-go ban-csv", "CSV", save]].forEach(function (b) {
      var made = document.createElement("button");
      made.type = "button";
      made.className = b[0];
      made.textContent = b[1];
      made.addEventListener("click", b[2]);
      panel.actions.appendChild(made);
    });
    panel.hint("Send this " + what + "'s cards to BAN, or save them as CSV");

    return {
      panel: panel,
      cancel: function () {
        if (run) {
          run = null;
          panel.busy(false);
          panel.clear();
        }
      },
      leave: function () {
        run = null;
        panel.busy(false);
        panel.root.remove();
      },
    };
  }

  // orderPanel is an order's panel, by its id.
  MPB.orderPanel = function (id) {
    return cardsPanel("order", function () {
      return MPB.getOrder(id);
    });
  };

  // packagePanel is one package's panel, by its suborder's id: its cards
  // are those the order it is part of lists under it, or, for a replacement
  // sent on its own, those its page lists (MPB.getReplacement).
  MPB.packagePanel = function (id) {
    return cardsPanel("package", function () {
      var whole = MPB.orderLinked(document);
      if (whole) {
        return MPB.getOrder(whole).then(function (o) {
          return MPB.packageOf(o, id, MPB.packageNumber(document));
        });
      }
      var replaced = MPB.replaced(document, id);
      if (replaced) {
        return MPB.getReplacement(id, replaced);
      }
      return Promise.reject(new Error("This page does not say which order the package is part of"));
    });
  };
})(globalThis.MPB);
