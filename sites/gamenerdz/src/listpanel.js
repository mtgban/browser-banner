// The panel an order and the cart share (SPECIFICATIONS.md, section 6):
// Send to BAN and CSV for a list of Magic singles, read on each click.

globalThis.GNB = globalThis.GNB || {};

(function (GNB) {
  "use strict";

  var plural = GNB.plural;
  var saying = GNB.saying;

  function cards(r) {
    return r.lines.reduce(function (n, l) {
      return n + l.quantity;
    }, 0);
  }

  // left says what was left out, and what a kept line lacks, and why.
  GNB.left = function (r) {
    var out = [];
    if (r.left.other) {
      out.push(plural(r.left.other, "line", "lines") + " of other games");
    }
    if (r.left.unlisted) {
      out.push(plural(r.left.unlisted, "line", "lines") + " the store no longer lists");
    }
    if (r.left.unreadable) {
      out.push(plural(r.left.unreadable, "unreadable line", "unreadable lines"));
    }
    return (out.length ? "; left out: " + out.join(", ") : "") +
      (r.unpriced ? "; " + plural(r.unpriced, "line", "lines") + " without a price" + (r.why ? " (" + r.why + ")" : "") : "") +
      (r.unnamed ? "; " + plural(r.unnamed, "line", "lines") + " without a TCGplayer id" : "") +
      (r.untold ? "; " + plural(r.untold, "line", "lines") + " read from the title alone (no longer listed)" : "");
  };

  // listPanel makes the panel, given o: read(alive), answering what
  // GNB.orderLines does, or null once alive() is false; file(r), the CSV's
  // name; what, "order" or "cart"; none, said where no line is kept; and
  // hint. It answers with the panel and what cancels its work.
  GNB.listPanel = function (o) {
    var panel = GNB.panel();
    var run = null;
    var waiting = false;

    function read(token) {
      return o.read(function () {
        return run === token;
      }).then(function (r) {
        if (r && !r.lines.length) {
          throw new Error(o.none + GNB.left(r));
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
          // Named and written before the run ends, so a throw is said.
          var name = o.file(r);
          var csv = GNB.orderCSV(r.lines);
          run = null;
          panel.busy(false);
          GNB.download(csv, name);
          panel.word(plural(cards(r), "card", "cards"));
          panel.mark("done");
          panel.recap("Saved " + name + GNB.left(r));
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
      waiting = false;
      panel.clear();
      panel.busy(true);
      var r = null;
      var rows = read(token).then(function (got) {
        if (!got || run !== token) {
          return null;
        }
        r = got;
        waiting = true;
        panel.busy(false);
        panel.recap("Waiting for mtgban's upload page to take the " + o.what);
        return { csv: GNB.orderCSV(r.lines), rows: r.lines.length };
      }).catch(function (err) {
        stopped(token, err);
        return null;
      });
      GNB.handOff(rows, function (said) {
        if (run !== token) {
          return;
        }
        run = null;
        waiting = false;
        panel.busy(false);
        if (said === GNB.REPLACED || said === null) {
          return;
        }
        if (said) {
          panel.fail(said);
          return;
        }
        panel.word(plural(cards(r), "card", "cards"));
        panel.mark("done");
        panel.recap("Sent " + plural(cards(r), "card", "cards") + " to BAN" + GNB.left(r));
      });
    }

    panel.actions.appendChild(GNB.control("ban-go ban-send", "Send to BAN", send));
    panel.actions.appendChild(GNB.control("ban-go ban-csv", "CSV", save));
    panel.hint(o.hint);

    return {
      panel: panel,
      cancel: function () {
        GNB.cancelSend();
        if (!run) {
          return;
        }
        run = null;
        waiting = false;
        panel.busy(false);
        panel.word("");
        panel.clear();
      },
    };
  };
})(globalThis.GNB);
