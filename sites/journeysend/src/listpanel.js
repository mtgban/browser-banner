// The panel an order and the cart share (SPECIFICATIONS.md, sections 6 and
// 7): Send to BAN and CSV for a list of Magic singles, read on each click.

globalThis.JEB = globalThis.JEB || {};

(function (JEB, BAN) {
  "use strict";

  var plural = JEB.plural;
  var saying = JEB.saying;

  function cards(r) {
    return r.lines.reduce(function (n, l) {
      return n + l.quantity;
    }, 0);
  }

  // left says what was left out, and what a kept line lacks, and why.
  JEB.left = function (r) {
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
      (r.unpriced ? "; " + plural(r.unpriced, "line", "lines") + " without a price" + (r.why ? " (" + r.why + ")" : "") : "");
  };

  // listPanel makes the panel, given o: read(alive), answering what
  // JEB.orderLines does, or null once alive() is false; file(r), the CSV's
  // name; what, "order" or "cart"; none, said where no line is kept; and
  // hint. It answers with the panel, what cancels its work, and what starts
  // it afresh.
  JEB.listPanel = function (o) {
    var panel = JEB.panel();
    var run = null;
    var waiting = false;

    function read(token) {
      return o.read(function () {
        return run === token;
      }).then(function (r) {
        if (r && !r.lines.length) {
          throw new Error(o.none + JEB.left(r));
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
          var name = o.file(r);
          JEB.download(JEB.orderCSV(r.lines), name);
          panel.word(plural(cards(r), "card", "cards"));
          panel.mark("done");
          panel.recap("Saved " + name + JEB.left(r));
        })
        .catch(function (err) {
          stopped(token, err);
        });
    }

    // send opens mtgban's tab on the click and gives it the lines once they
    // are read; another send takes over from one still waiting. A read
    // that fails hands over nothing, which closes the tab.
    function send() {
      if (run && !waiting) {
        return;
      }
      var token = {};
      run = token;
      panel.clear();
      panel.busy(true);
      var r = null;
      var rows = read(token).then(function (got) {
        if (!got || run !== token) {
          return null;
        }
        r = got;
        panel.busy(false);
        panel.recap("Waiting for mtgban's upload page to take the " + o.what);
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
        panel.recap("Sent " + plural(cards(r), "card", "cards") + " to BAN" + JEB.left(r));
      });
    }

    panel.actions.appendChild(JEB.control("ban-go ban-send", "Send to BAN", send));
    panel.actions.appendChild(JEB.control("ban-go ban-csv", "CSV", save));
    panel.hint(o.hint);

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
