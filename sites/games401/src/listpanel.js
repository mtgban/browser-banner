// What Send to BAN and CSV do, for an order or the cart (SPECIFICATIONS.md,
// section 7): read the lines on the click, then save them or hand them to
// mtgban's upload, the panel saying how it went.

globalThis.G4B = globalThis.G4B || {};

(function (G4B) {
  "use strict";

  var plural = G4B.plural;
  var saying = G4B.saying;

  function cards(r) {
    return r.lines.reduce(function (n, l) {
      return n + l.quantity;
    }, 0);
  }

  // left says what was left out, and what a kept line lacks.
  G4B.left = function (r) {
    var out = [];
    if (r.left.other) {
      out.push(plural(r.left.other, "line", "lines") + " of other products");
    }
    if (r.left.unlisted) {
      out.push(plural(r.left.unlisted, "line", "lines") + " the store no longer lists");
    }
    if (r.left.oneoff) {
      out.push(plural(r.left.oneoff, "one-off listing", "one-off listings"));
    }
    if (r.left.unreadable) {
      out.push(plural(r.left.unreadable, "unreadable line", "unreadable lines"));
    }
    return (out.length ? "; left out: " + out.join(", ") : "") +
      (r.unpriced ? "; " + plural(r.unpriced, "line", "lines") + " without a price (" + r.why + ")" : "") +
      (r.unnamed ? "; " + plural(r.unnamed, "line", "lines") + " without a TCGplayer id" : "");
  };

  // cardActions answers with what a panel's Send to BAN and CSV do, each
  // given o: read(alive), answering what G4B.cardLines does, or null once
  // alive() is false; file(), the CSV's name; what, "order" or "cart"; and
  // none, said where no line is kept. One runs at a time.
  G4B.cardActions = function (panel) {
    var run = null;
    var waiting = false;

    function read(o, token) {
      return o.read(function () {
        return run === token;
      }).then(function (r) {
        if (r && !r.lines.length) {
          throw new Error(o.none + G4B.left(r));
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

    function save(o) {
      if (run && !waiting) {
        return;
      }
      var token = {};
      run = token;
      waiting = false;
      panel.clear();
      panel.busy(true);
      read(o, token)
        .then(function (r) {
          if (!r || run !== token) {
            return;
          }
          // Named and written before the run ends, so a throw is said.
          var name = o.file();
          var csv = G4B.orderCSV(r.lines);
          run = null;
          panel.busy(false);
          G4B.download(csv, name);
          panel.word(plural(cards(r), "card", "cards"));
          panel.mark("done");
          panel.recap("Saved " + name + G4B.left(r));
        })
        .catch(function (err) {
          stopped(token, err);
        });
    }

    // send opens mtgban's tab on the click and gives it the lines once they
    // are read; another send takes over from one still waiting. A read
    // that fails hands over nothing, which closes the tab.
    function send(o) {
      if (run && !waiting) {
        return;
      }
      var token = {};
      run = token;
      waiting = false;
      panel.clear();
      panel.busy(true);
      var r = null;
      var rows = read(o, token).then(function (got) {
        if (!got || run !== token) {
          return null;
        }
        r = got;
        waiting = true;
        panel.busy(false);
        panel.recap("Waiting for mtgban's upload page to take the " + o.what);
        return { csv: G4B.orderCSV(r.lines), rows: r.lines.length };
      }).catch(function (err) {
        stopped(token, err);
        return null;
      });
      G4B.handOff(rows, function (said) {
        if (run !== token) {
          return;
        }
        run = null;
        waiting = false;
        panel.busy(false);
        if (said === G4B.REPLACED || said === null) {
          return;
        }
        if (said) {
          panel.fail(said);
          return;
        }
        panel.word(plural(cards(r), "card", "cards"));
        panel.mark("done");
        panel.recap("Sent " + plural(cards(r), "card", "cards") + " to BAN" + G4B.left(r));
      });
    }

    return {
      save: save,
      send: send,
      running: function () {
        return !!run;
      },
      cancel: function () {
        G4B.cancelSend();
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
})(globalThis.G4B);
