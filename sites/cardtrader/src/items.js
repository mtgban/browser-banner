// The panel on the account's own items (SPECIFICATIONS.md, section 7):
// Load ids, Send to BAN and CSV for every product it lists, whatever the
// page's filters show.

(function (CTB, BAN) {
  "use strict";

  CTB.NO_ITEMS = "You list no Magic items";

  var locale = CTB.locale(location.pathname);

  // ownItems says whether path is the visitor's own items: the profile,
  // /en-EU/users/<name>, that the account menu links to as theirs. The
  // menu's Log out, /users/sign_out, is a link sent with data-method.
  CTB.ownItems = function (doc, path) {
    var bare = path.replace(/\/$/, "");
    return [].some.call(doc.querySelectorAll(".dropdown-menu a[href]:not([data-method]), .mobile-side-menu__item a[href]:not([data-method])"), function (a) {
      return a.getAttribute("href") === bare;
    });
  };

  if (!CTB.ownItems(document, location.pathname)) {
    return;
  }

  var panel = CTB.panel();
  var run = null;
  var waiting = false;
  var load = button("ban-go ban-ids", CTB.LOAD, loadAll);

  // counted sets the lines' kept ids, and says on Load ids whether a
  // click would load them or refresh them.
  function counted(r) {
    r.ids = CTB.keptIds(r.lines);
    load.textContent = r.ids.unloaded ? CTB.LOAD : CTB.REFRESH;
  }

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

  function stop() {
    run = null;
    panel.busy(false);
    idle();
  }

  function idle() {
    if (!run) {
      panel.hint("Load ids, once, for everything you list, then Send to BAN or save it as CSV");
    }
  }

  // ids says which lines go without an id: none loaded yet, or none at
  // CardTrader.
  function ids(r) {
    return (r.ids.unloaded ? "; " + plural(r.ids.unloaded, "line", "lines") + " without ids loaded: Load ids first" : "") +
      (r.ids.none ? "; " + plural(r.ids.none, "line", "lines") + " CardTrader names no id for" : "");
  }

  function leftOut(r) {
    var out = [];
    if (r.left.games) {
      out.push(plural(r.left.games, "line", "lines") + " of other games");
    }
    if (r.left.graded) {
      out.push(r.left.graded + " graded");
    }
    return out.length ? "; left out: " + out.join(", ") : "";
  }

  function left(r) {
    return leftOut(r) + (r.why ? "; no dollar prices, since " + r.why : "") + ids(r);
  }

  // read asks the API for the inventory and sets each line's kept id,
  // refusing an inventory with no Magic to act on.
  function read() {
    return CTB.readInventory(locale).then(function (r) {
      if (!r.lines.length) {
        throw new Error(CTB.NO_ITEMS + leftOut(r));
      }
      counted(r);
      return r;
    });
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

  // loadAll asks for the ids of the products whose blueprints are not
  // kept, or again for all of them where every one is.
  function loadAll() {
    if (run) {
      return;
    }
    var token = begin();
    var r = null;
    var refresh = false;
    read()
      .then(function (got) {
        r = got;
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
    read()
      .then(function (r) {
        if (run !== token) {
          return;
        }
        stop();
        var name = "cardtrader-inventory-" + BAN.ymd(BAN.today()) + ".csv";
        CTB.download(CTB.orderCSV(r), name);
        panel.word(plural(cards(r), "card", "cards"));
        panel.mark("done");
        panel.recap("Saved " + name + ": " + plural(r.lines.length, "line", "lines") + left(r));
      })
      .catch(failing(token));
  }

  // sendAll opens mtgban's tab on the click and gives it the lines once
  // the inventory is read; another send takes over from one still waiting.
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
    var rows = read().then(function (got) {
      r = got;
      return { csv: CTB.orderCSV(got), rows: got.lines.length };
    }, function (err) {
      failed = saying(err);
      return null;
    });
    panel.word("");
    panel.recap("Waiting for mtgban's upload page to take your items");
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
})(globalThis.CTB, globalThis.BAN);
