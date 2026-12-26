// The panel an order and the cart share (SPECIFICATIONS.md, sections 6 and
// 7): Send to BAN and CSV for a list of Magic singles, read on each click.

globalThis.JEB = globalThis.JEB || {};

(function (JEB, BAN) {
  "use strict";

  var plural = JEB.plural;
  var saying = JEB.saying;

  JEB.AGAIN = "Every line is loaded; press Send to BAN again";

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
      (r.unpriced ? "; " + plural(r.unpriced, "line", "lines") + " without a price" + (r.why ? " (" + r.why + ")" : "") : "") +
      (r.short ? "; the lines that read come to " + BAN.dollars(r.short.lines) + " of the order's " + BAN.dollars(r.short.subtotal) : "");
  };

  // listPanel makes the panel, given o: read(alive, progress), answering what
  // JEB.orderLines does, or null once alive() is false; load(alive,
  // progress), for a page that shows its lines a few at a time, returning
  // null if they are all there; progress(n) is called with the number of
  // lines loaded so far; file(r), the CSV's
  // name; what, "order" or "cart"; none, said where no line is kept; and
  // hint. It answers with the panel, what cancels its work, and what starts
  // it afresh.
  JEB.listPanel = function (o) {
    var panel = JEB.panel();
    var run = null;
    var waiting = false;

    function progress(token) {
      return function (n) {
        if (run === token) {
          panel.word(plural(n, "line", "lines"));
        }
      };
    }

    function read(token) {
      return o.read(function () {
        return run === token;
      }, progress(token)).then(function (r) {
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
      if (run && !waiting) {
        return;
      }
      var token = {};
      run = token;
      waiting = false;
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

    // send loads every line before it opens mtgban's tab. The new tab hides
    // this one, and browsers slow down a hidden page's timers, so a long
    // order would take much longer to load behind it. A click may only open
    // a tab for a few seconds; if loading takes longer than that, the panel
    // asks for a second click.
    function send() {
      if (run && !waiting) {
        return;
      }
      var token = {};
      run = token;
      waiting = false;
      panel.clear();
      panel.busy(true);
      var loading = o.load && o.load(function () {
        return run === token;
      }, progress(token));
      if (!loading) {
        hand(token);
        return;
      }
      loading.then(function (done) {
        if (!done || run !== token) {
          return;
        }
        panel.word("");
        if (navigator.userActivation && !navigator.userActivation.isActive) {
          run = null;
          panel.busy(false);
          panel.word("press again");
          panel.recap(JEB.AGAIN);
          return;
        }
        hand(token);
      }).catch(function (err) {
        stopped(token, err);
      });
    }

    // hand opens mtgban's tab and gives it the lines once they are read;
    // another send takes over from one still waiting. A read that fails
    // hands over nothing, which closes the tab.
    function hand(token) {
      var r = null;
      var rows = read(token).then(function (got) {
        if (!got || run !== token) {
          return null;
        }
        r = got;
        waiting = true;
        panel.busy(false);
        panel.recap("Waiting for mtgban's upload page to take the " + o.what);
        return { csv: JEB.orderCSV(r.lines), rows: r.lines.length };
      }).catch(function (err) {
        stopped(token, err);
        return null;
      });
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
      cancel: function () {
        JEB.cancelSend();
        cancel();
      },
      // reset starts the panel afresh, for another order. A send that has
      // its lines and waits only for its tab still hands them over.
      reset: function () {
        cancel();
        panel.word("");
        panel.clear();
      },
    };
  };
})(globalThis.JEB, globalThis.BAN);
