// The panel on an order (SPECIFICATIONS.md, section 6): Send to BAN and
// CSV for the order's Magic singles.

globalThis.JEB = globalThis.JEB || {};

(function (JEB, BAN) {
  "use strict";

  var plural = JEB.plural;
  var saying = JEB.saying;
  var button = JEB.control;

  // orderPanel makes the panel, and answers with it and what cancels its
  // work.
  JEB.orderPanel = function () {
    var panel = JEB.panel();
    var run = null;
    var waiting = false;

    function cards(r) {
      return r.lines.reduce(function (n, l) {
        return n + l.quantity;
      }, 0);
    }

    // left says what was left out, and what a kept line lacks.
    function left(r) {
      var out = [];
      if (r.left.other) {
        out.push(plural(r.left.other, "line", "lines") + " not a Magic single");
      }
      if (r.left.unlisted) {
        out.push(plural(r.left.unlisted, "line", "lines") + " the store no longer lists");
      }
      if (r.left.unreadable) {
        out.push(plural(r.left.unreadable, "unreadable line", "unreadable lines"));
      }
      return (out.length ? "; left out: " + out.join(", ") : "") +
        (r.unpriced ? "; " + plural(r.unpriced, "line", "lines") + " without a price" : "");
    }

    // read expands the order, reads it and asks the catalogue for its
    // products, answering { lines, left, unpriced, number }, or null once
    // token's run is over.
    function read(token) {
      function alive() {
        return run === token;
      }
      var order;
      return JEB.expand(document, alive)
        .then(function (drawn) {
          if (!drawn) {
            return null;
          }
          order = JEB.orderIn(document);
          return JEB.products(order.lines.map(function (l) {
            return l.handle;
          }), alive);
        })
        .then(function (products) {
          if (!products || !alive()) {
            return null;
          }
          var r = JEB.orderLines(order, products);
          r.number = order.number;
          if (!r.lines.length) {
            throw new Error("No Magic singles in this order" + left(r));
          }
          return r;
        });
    }

    function stopped(token, err) {
      if (run !== token) {
        return;
      }
      run = null;
      waiting = false;
      panel.busy(false);
      panel.word("");
      panel.fail(saying(err));
    }

    function save() {
      if (run) {
        return;
      }
      var token = {};
      run = token;
      panel.clear();
      panel.busy(true);
      read(token)
        .then(function (r) {
          if (!r || run !== token) {
            return;
          }
          run = null;
          panel.busy(false);
          var name = "journeysend-order-" + r.number + ".csv";
          JEB.download(JEB.orderCSV(r.lines), name);
          panel.word(plural(cards(r), "card", "cards"));
          panel.mark("done");
          panel.recap("Saved " + name + left(r));
        })
        .catch(function (err) {
          stopped(token, err);
        });
    }

    // send opens mtgban's tab on the click and gives it the lines once they
    // are read; another send takes over from one still waiting.
    function send() {
      if (run && !waiting) {
        return;
      }
      var token = {};
      run = token;
      panel.clear();
      panel.busy(true);
      var r = null;
      // A read that fails hands over nothing, which closes the tab.
      var rows = read(token).then(function (got) {
        if (!got || run !== token) {
          return null;
        }
        r = got;
        panel.busy(false);
        panel.recap("Waiting for mtgban's upload page to take the order");
        return { csv: JEB.orderCSV(r.lines), rows: r.lines.length };
      }).catch(function (err) {
        stopped(token, err);
        return null;
      });
      waiting = true;
      JEB.handOff(rows, function (said) {
        if (run !== token) {
          return;
        }
        run = null;
        waiting = false;
        panel.busy(false);
        if (said === JEB.REPLACED || said === null) {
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
    panel.hint("Send this order's Magic singles to BAN, or save them as CSV");

    function cancel() {
      if (!run) {
        return;
      }
      run = null;
      waiting = false;
      panel.busy(false);
      panel.word("");
      panel.clear();
    }

    return {
      panel: panel,
      cancel: cancel,
      // reset starts the panel afresh, for another order.
      reset: function () {
        cancel();
        panel.word("");
        panel.clear();
      },
    };
  };
})(globalThis.JEB, globalThis.BAN);
