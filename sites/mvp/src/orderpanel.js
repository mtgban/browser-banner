// An order's panel (SPECIFICATIONS.md, section 4): Send to BAN and CSV for
// the order's Magic sealed products, read off the page on each click.

globalThis.MVPB = globalThis.MVPB || {};

(function (MVPB, BAN) {
  "use strict";

  var plural = MVPB.plural;

  function count(r) {
    return r.lines.reduce(function (n, l) {
      return n + l.quantity;
    }, 0);
  }

  // left says what was left out, and where the lines do not come to the
  // order's total.
  MVPB.left = function (r) {
    var out = [];
    if (r.left.singles) {
      out.push(plural(r.left.singles, "single, which names no set", "singles, which name no set"));
    }
    if (r.left.other) {
      out.push(plural(r.left.other, "product of other games", "products of other games"));
    }
    if (r.left.unreadable) {
      out.push(plural(r.left.unreadable, "unreadable line", "unreadable lines"));
    }
    return (out.length ? "; left out: " + out.join(", ") : "") +
      (r.short ? "; the lines come to " + BAN.dollars(r.short.lines) + " of the order's " + BAN.dollars(r.short.total) : "");
  };

  // orderPanel makes the panel for order id, and answers with it and what
  // cancels its work.
  MVPB.orderPanel = function (id) {
    var panel = MVPB.panel();
    var waiting = false;
    var sent = null;

    // read reads the page, throwing where there is nothing to act on.
    function read() {
      var r = MVPB.orderLines(MVPB.orderIn(document, id));
      if (!r.lines.length) {
        throw new Error("No Magic sealed products in this order" + MVPB.left(r));
      }
      return r;
    }

    function save() {
      panel.clear();
      var r;
      try {
        r = read();
      } catch (err) {
        panel.word("");
        panel.fail(MVPB.saying(err));
        return;
      }
      var name = "mvp-order-" + id + ".csv";
      MVPB.download(MVPB.orderCSV(r.lines), name);
      panel.word(plural(count(r), "product", "products"));
      panel.mark("done");
      panel.recap("Saved " + name + MVPB.left(r));
    }

    // send opens mtgban's tab on the click and hands it the lines; another
    // send takes over from one still waiting.
    function send() {
      var token = {};
      sent = token;
      panel.clear();
      var r;
      try {
        r = read();
      } catch (err) {
        waiting = false;
        panel.word("");
        panel.fail(MVPB.saying(err));
        return;
      }
      waiting = true;
      panel.recap("Waiting for mtgban's upload page to take the order");
      MVPB.handOff({ csv: MVPB.orderCSV(r.lines), rows: r.lines.length }, function (said) {
        if (sent !== token) {
          return;
        }
        sent = null;
        waiting = false;
        if (said === MVPB.REPLACED || said === null) {
          return;
        }
        if (said) {
          panel.fail(said);
          return;
        }
        panel.word(plural(count(r), "product", "products"));
        panel.mark("done");
        panel.recap("Sent " + plural(count(r), "product", "products") + " to BAN" + MVPB.left(r));
      });
    }

    panel.actions.appendChild(MVPB.control("ban-go ban-send", "Send to BAN", send));
    panel.actions.appendChild(MVPB.control("ban-go ban-csv", "CSV", save));
    panel.hint("Send this order's Magic sealed products to BAN, or save them as CSV");

    return {
      panel: panel,
      cancel: function () {
        MVPB.cancelSend();
        if (waiting) {
          sent = null;
          waiting = false;
          panel.clear();
        }
      },
    };
  };
})(globalThis.MVPB, globalThis.BAN);
