// The panel on CardTrader's orders (SPECIFICATIONS.md, section 5): a range
// and Download CSV for the Done tab, and Send to BAN and CSV for the order
// the page shows, whichever tab it is on.
//
// The orders are one app that changes its address without a load, so the
// panel looks again every WATCH for the order shown.

(function (CTB, BAN) {
  "use strict";

  // FIRST_YEAR is the oldest year offered: CardTrader's oldest orders seen
  // are from 2018.
  var FIRST_YEAR = 2018;
  var RECENT = [30, 90, 120];
  var WATCH = 500;

  CTB.SHORT = function (read, count) {
    return "CardTrader listed " + read + " of the " + count + " orders it counts; nothing saved";
  };
  CTB.CANCELLED = "This order was cancelled; it has no cards to send";

  var ORDERS = /^(\/[a-z]{2}-[A-Z]{2})?\/orders(\/|$)/;
  var locale = CTB.locale(location.pathname);

  var plural = CTB.plural;
  var saying = CTB.saying;

  function button(className, text, click) {
    var made = document.createElement("button");
    made.type = "button";
    made.className = className;
    made.textContent = text;
    made.addEventListener("click", click);
    return made;
  }

  // shownOrder is the id of the order the page shows: the one its address
  // names, or else the list's highlighted row; "" where it shows none.
  CTB.shownOrder = function (doc, path) {
    var named = /\/orders\/(\d+)\/?$/.exec(path);
    if (named) {
      return named[1];
    }
    var row = doc.querySelector("tr.orders__row--active[id^='order-']");
    var id = row && /^order-(\d+)$/.exec(row.id);
    return id ? id[1] : "";
  };

  var panel = CTB.panel();
  var run = null;
  var waiting = false;
  var shown = "";

  // full is the orders read whose ids were all kept, by id: Load ids says
  // Refresh ids on them, as Card Kingdom's Load prices says Refresh.
  var full = Object.create(null);

  // counted sets the lines' kept ids, and says on Load ids whether a
  // click would load them or refresh them.
  function counted(r) {
    r.ids = CTB.keptIds(r.lines);
    full[r.id] = !r.ids.unloaded;
    labelled();
  }

  function labelled() {
    load.textContent = full[shown] ? CTB.REFRESH : CTB.LOAD;
  }

  var picker = BAN.rangeSelect(RECENT, FIRST_YEAR);

  function stop() {
    run = null;
    panel.busy(false);
    idle();
  }

  function idle() {
    if (run) {
      return;
    }
    load.disabled = send.disabled = csv.disabled = !shown;
    panel.hint(shown
      ? "Load ids, once, for the order shown, then Send to BAN or save its cards as CSV; Download CSV saves your Done orders in range"
      : "Download CSV saves your Done orders in range, one line each; open an order to send it to BAN");
  }

  // reader asks for pages, PACE before each after the first, and answers
  // with null once the run is over.
  function reader(token) {
    var asked = 0;
    return function (url) {
      return (asked++ ? CTB.after(CTB.PACE) : Promise.resolve()).then(function () {
        return run === token ? CTB.fetchJSON(url) : null;
      });
    };
  }

  // list reads the Done tab newest first from since, CardTrader's only
  // bound, keeping the orders of the year chosen; it ends at a short page
  // and must then have read every order the tab counts. It answers with
  // { rows, undated }, undated the orders left out for want of a date.
  function list(c, since, get, token) {
    var rows = [];
    var seen = Object.create(null);
    var read = 0;
    var undated = 0;

    function step(page) {
      panel.word("page " + page);
      return get(CTB.listURL(locale, page, since)).then(function (got) {
        if (run !== token) {
          return null;
        }
        var answer = CTB.listIn(got);
        var orders = answer.orders;
        var count = answer.count;
        orders.forEach(function (o) {
          if (seen[o.id]) {
            return;
          }
          seen[o.id] = true;
          read++;
          var row = CTB.orderRow(o);
          if (!row.date) {
            undated++;
            return;
          }
          if (c.year === null || Number(row.date.slice(0, 4)) === c.year) {
            rows.push(row);
          }
        });
        if (orders.length >= CTB.PER_PAGE && read < count) {
          return step(page + 1);
        }
        if (read !== count) {
          throw new Error(CTB.SHORT(read, count));
        }
        return { rows: rows, undated: undated };
      });
    }

    return step(1);
  }

  // blank says which lines have no amounts, and why.
  function blank(rows) {
    var without = rows.filter(function (r) {
      return r.cost.why;
    });
    if (!without.length) {
      return "";
    }
    return "; no amounts for " + without.map(function (r) {
      return r.code + " (" + r.cost.why + ")";
    }).join(", ");
  }

  function history() {
    if (run) {
      return;
    }
    var token = {};
    run = token;
    var c = BAN.rangeOf(picker);
    var today = BAN.today();
    var since = c.days ? BAN.ymd(BAN.daysBefore(today, c.days)) : c.year === null ? "" : c.year + "-01-01";
    panel.clear();
    panel.busy(true);
    list(c, since, reader(token), token)
      .then(function (found) {
        if (!found) {
          return;
        }
        var rows = found.rows;
        var undated = plural(found.undated, "order", "orders") + " with no date that reads";
        stop();
        if (!rows.length && found.undated) {
          panel.word("");
          panel.fail("Nothing saved: " + undated);
          return;
        }
        panel.mark("done");
        if (!rows.length) {
          panel.word("no orders");
          panel.recap("No Done orders in that range");
          return;
        }
        var name = BAN.rangeFile("cardtrader-orders", c, today);
        CTB.download(CTB.historyCSV(rows), name);
        panel.word(plural(rows.length, "order", "orders"));
        panel.recap("Saved " + name + ": " + plural(rows.length, "order", "orders") +
          (found.undated ? "; left out: " + undated : "") + blank(rows));
      })
      .catch(function (err) {
        if (run !== token) {
          return;
        }
        stop();
        panel.word("");
        panel.fail(saying(err));
      });
  }

  function cards(r) {
    return r.lines.reduce(function (n, l) {
      return n + l.quantity;
    }, 0);
  }

  // leftOut says which lines were left out, and left adds why the lines
  // carry no price, where they carry none.
  function leftOut(r) {
    var out = [];
    if (r.left.games) {
      out.push(plural(r.left.games, "line", "lines") + " of other games");
    }
    if (r.left.removed) {
      out.push(plural(r.left.removed, "removed line", "removed lines"));
    }
    return out.length ? "; left out: " + out.join(", ") : "";
  }

  // ids says which lines go without an id: none loaded yet, or none at
  // CardTrader.
  function ids(r) {
    return (r.ids.unloaded ? "; " + plural(r.ids.unloaded, "line", "lines") + " without ids loaded: Load ids first" : "") +
      (r.ids.none ? "; " + plural(r.ids.none, "line", "lines") + " CardTrader names no id for" : "");
  }

  function left(r) {
    return leftOut(r) + (r.why ? "; no prices, since " + r.why : "") + CTB.unwritten(r) + ids(r);
  }

  // readShown fetches the order shown and reads its cards, with the ids
  // kept, refusing an order with none to act on.
  function readShown(id, what) {
    return CTB.fetchJSON(CTB.orderURL(locale, id)).then(function (got) {
      var order = CTB.orderIn(got);
      if (order.state === "cancelled") {
        throw new Error(CTB.CANCELLED);
      }
      var r = CTB.orderLines(order);
      if (!r.lines.length) {
        throw new Error("No Magic cards to " + what + leftOut(r));
      }
      r.code = order.code;
      r.id = id;
      counted(r);
      return r;
    });
  }

  // loadShown asks CardTrader's API for the ids of the order shown that are
  // not kept, or again for all of them where every one is.
  function loadShown() {
    if (run || !shown) {
      return;
    }
    var token = {};
    run = token;
    panel.clear();
    panel.word("reading");
    panel.busy(true);
    var r = null;
    var refresh = false;
    readShown(shown, "load ids for")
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
      .catch(function (err) {
        if (run !== token) {
          return;
        }
        stop();
        panel.word("");
        panel.fail(saying(err));
      });
  }

  function save() {
    if (run || !shown) {
      return;
    }
    var token = {};
    run = token;
    panel.clear();
    panel.word("reading");
    panel.busy(true);
    readShown(shown, "save")
      .then(function (r) {
        if (run !== token) {
          return;
        }
        stop();
        var name = "cardtrader-order-" + r.code + ".csv";
        CTB.download(CTB.orderCSV(r), name);
        panel.word(plural(cards(r), "card", "cards"));
        panel.mark("done");
        panel.recap("Saved " + name + left(r));
      })
      .catch(function (err) {
        if (run !== token) {
          return;
        }
        stop();
        panel.word("");
        panel.fail(saying(err));
      });
  }

  // sendShown opens mtgban's tab on the click and gives it the lines once
  // the order is read; another send takes over from one still waiting.
  function sendShown() {
    if (!shown || (run && !waiting)) {
      return;
    }
    panel.clear();
    var token = {};
    run = token;
    waiting = true;
    var r = null;
    var failed = "";
    var rows = readShown(shown, "send").then(function (got) {
      r = got;
      return { csv: CTB.orderCSV(got), rows: got.lines.length };
    }, function (err) {
      failed = saying(err);
      return null;
    });
    panel.word("");
    panel.recap("Waiting for mtgban's upload page to take the order");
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

  var load = button("ban-go ban-ids", CTB.LOAD, loadShown);
  var send = button("ban-go ban-send", "Send to BAN", sendShown);
  var csv = button("ban-go ban-csv", "CSV", save);
  panel.actions.appendChild(picker);
  panel.actions.appendChild(button("ban-go ban-history", "Download CSV", history));
  var row = document.createElement("span");
  row.className = "ban-break";
  panel.actions.appendChild(row);
  panel.actions.appendChild(load);
  panel.actions.appendChild(send);
  panel.actions.appendChild(csv);

  var attached = false;

  // follow puts the panel up on the orders and takes it down off them, and
  // keeps Send to BAN and CSV on the order shown.
  function follow() {
    var on = ORDERS.test(location.pathname);
    if (on && !attached) {
      document.body.appendChild(panel.root);
      attached = true;
    } else if (!on && attached) {
      panel.root.remove();
      attached = false;
    }
    var id = on ? CTB.shownOrder(document, location.pathname) : "";
    if (id !== shown) {
      shown = id;
      labelled();
      idle();
    }
  }

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && run) {
      CTB.cancelSend();
      waiting = false;
      stop();
      panel.word("");
      panel.clear();
    }
  });

  idle();
  follow();
  setInterval(follow, WATCH);
})(globalThis.CTB, globalThis.BAN);
