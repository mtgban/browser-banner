// The panel for a list of cards read whole, the account's items or its cart
// (SPECIFICATIONS.md, sections 7 and 8): Load ids, Send to BAN and CSV.

globalThis.CTB = globalThis.CTB || {};

(function (CTB, BAN) {
  "use strict";

  // LEFT says what each count of r.left is, for the panel's recap.
  var LEFT = {
    games: ["line of other games", "lines of other games"],
    graded: ["graded", "graded"],
    nogame: ["line naming no game", "lines naming no game"],
  };

  function plural(n, one, many) {
    return n + " " + (n === 1 ? one : many);
  }

  function saying(err) {
    return err && err.message ? err.message : String(err);
  }

  function button(className, text, click) {
    var made = document.createElement("button");
    made.type = "button";
    made.className = className;
    made.textContent = text;
    made.addEventListener("click", click);
    return made;
  }

  function cards(r) {
    return r.lines.reduce(function (n, l) {
      return n + l.quantity;
    }, 0);
  }

  // leftOut says which lines were left out of r, and why.
  CTB.leftOut = function (r) {
    var out = [];
    Object.keys(LEFT).forEach(function (k) {
      if (r.left[k]) {
        out.push(plural(r.left[k], LEFT[k][0], LEFT[k][1]));
      }
    });
    return out.length ? "; left out: " + out.join(", ") : "";
  };

  // listPanel puts the panel up for o: read() answers with the lines, as
  // CTB.orderLines does, or refuses; forIds(), read() where not given,
  // answers with them ready for CTB.loadIds; file() names the CSV; hint
  // is what the panel offers; and what names the list to mtgban's tab.
  CTB.listPanel = function (o) {
    var locale = CTB.locale(location.pathname);
    var panel = CTB.panel();
    var run = null;
    var waiting = false;
    var load = button("ban-go ban-ids", CTB.LOAD, loadAll);

    // counted sets the lines' kept ids, and says on Load ids whether a
    // click would load them or refresh them.
    function counted(r) {
      r.ids = CTB.keptIds(r.lines);
      load.textContent = r.ids.unloaded ? CTB.LOAD : CTB.REFRESH;
      return r;
    }

    function stop() {
      run = null;
      panel.busy(false);
      idle();
    }

    function idle() {
      if (!run) {
        panel.hint(o.hint);
      }
    }

    // ids says which lines go without an id: none loaded yet, a set the
    // API does not list, or none at CardTrader.
    function ids(r) {
      return (r.unnamed ? "; " + plural(r.unnamed, "line", "lines") + " whose set CardTrader's API does not list" : "") +
        (r.ids.unloaded > (r.unnamed || 0) ? "; " + plural(r.ids.unloaded - (r.unnamed || 0), "line", "lines") + " without ids loaded: Load ids first" : "") +
        (r.ids.none ? "; " + plural(r.ids.none, "line", "lines") + " CardTrader names no id for" : "");
    }

    function left(r) {
      return CTB.leftOut(r) + (r.why ? "; no dollar prices, since " + r.why : "") + ids(r);
    }

    function failing(token) {
      return function (err) {
        if (run !== token) {
          return;
        }
        stop();
        panel.word("");
        panel.fail(saying(err));
      };
    }

    function begin() {
      var token = {};
      run = token;
      panel.clear();
      panel.word("reading");
      panel.busy(true);
      return token;
    }

    // loadAll asks for the ids of the lines whose blueprints are not kept,
    // or again for all of them where every one is.
    function loadAll() {
      if (run) {
        return;
      }
      var token = begin();
      var r = null;
      var refresh = false;
      (o.forIds || o.read)()
        .then(function (got) {
          r = counted(got);
          refresh = !r.ids.unloaded;
          return CTB.loadIds(r.lines, locale, function (done, of) {
            panel.word("ids " + done + "/" + of);
          }, function () {
            return run === token;
          });
        })
        .then(function (loaded) {
          if (run !== token) {
            return;
          }
          stop();
          counted(r);
          var have = r.lines.filter(function (l) {
            return l.id;
          }).length;
          panel.word(have + "/" + plural(r.lines.length, "id", "ids"));
          if (loaded.why) {
            panel.fail((loaded.asked ? "Stopped after " + loaded.asked + " of " + plural(loaded.of, "expansion", "expansions")
              : "No ids loaded") + ": " + loaded.why + ids(r));
            return;
          }
          panel.mark("done");
          panel.recap((refresh ? "Refreshed" : "Loaded") + " ids from " + plural(loaded.asked, "expansion", "expansions") +
            ": " + have + " of " + plural(r.lines.length, "line", "lines") + " have one" + ids(r));
        })
        .catch(failing(token));
    }

    function save() {
      if (run) {
        return;
      }
      var token = begin();
      o.read()
        .then(function (r) {
          if (run !== token) {
            return;
          }
          counted(r);
          stop();
          var name = o.file();
          CTB.download(CTB.orderCSV(r), name);
          panel.word(plural(cards(r), "card", "cards"));
          panel.mark("done");
          panel.recap("Saved " + name + ": " + plural(r.lines.length, "line", "lines") + left(r));
        })
        .catch(failing(token));
    }

    // sendAll opens mtgban's tab on the click and gives it the lines once
    // they are read; another send takes over from one still waiting.
    function sendAll() {
      if (run && !waiting) {
        return;
      }
      panel.clear();
      var token = {};
      run = token;
      waiting = true;
      var r = null;
      var failed = "";
      var rows = o.read().then(function (got) {
        r = counted(got);
        return { csv: CTB.orderCSV(got), rows: got.lines.length };
      }, function (err) {
        failed = saying(err);
        return null;
      });
      panel.word("");
      panel.recap("Waiting for mtgban's upload page to take " + o.what);
      CTB.handOff(rows, function (said) {
        if (run !== token) {
          return;
        }
        run = null;
        waiting = false;
        idle();
        if (said === CTB.REPLACED) {
          return;
        }
        if (said === null) {
          panel.fail(failed || "Nothing to send");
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

    panel.actions.appendChild(load);
    panel.actions.appendChild(button("ban-go ban-send", "Send to BAN", sendAll));
    panel.actions.appendChild(button("ban-go ban-csv", "CSV", save));

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && run) {
        waiting = false;
        stop();
        panel.word("");
        panel.clear();
      }
    });

    idle();
    document.body.appendChild(panel.root);
  };
})(globalThis.CTB, globalThis.BAN);
