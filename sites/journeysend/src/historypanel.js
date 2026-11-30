// The panel on the order list (SPECIFICATIONS.md, section 5): a range and
// Download CSV. The list shows no dates and no totals, and the app draws an
// order only when it is shown, so each order in range is shown in turn, the
// app moved to it as its own links move it, and read as drawn. The app is
// taken back to the list between orders: moved from one order straight to
// another, it keeps drawing the first one's lines under the second's
// heading for a moment.

globalThis.JEB = globalThis.JEB || {};

(function (JEB, BAN) {
  "use strict";

  var plural = JEB.plural;
  var saying = JEB.saying;

  // FIRST_YEAR is the oldest year offered.
  var FIRST_YEAR = 2015;
  var RECENT = [30, 90, 120];

  // WALK is the wait before showing each order after the first, DRAW_WAIT
  // how long the app has to draw one.
  JEB.WALK = 1200;
  JEB.DRAW_WAIT = 15000;

  JEB.NOT_NEWEST = "Sort the list newest first and try again";

  var LIST = /^\/orders\/?$/;

  function day(date) {
    return date.year * 10000 + date.month * 100 + date.day;
  }

  // go moves the app to path as its own links do, the address changed and
  // the app told, but in place: a walk through every order leaves the tab's
  // Back where it was.
  JEB.go = function (path) {
    history.replaceState(history.state, "", path);
    window.dispatchEvent(new PopStateEvent("popstate"));
  };

  // until answers once ready() holds, or throws said after ms; alive()
  // false answers false.
  JEB.until = function (ready, ms, said, alive) {
    var waited = 0;
    function look() {
      if (!alive()) {
        return false;
      }
      if (ready()) {
        return true;
      }
      if (waited >= ms) {
        throw new Error(said);
      }
      waited += JEB.PACE;
      return JEB.after(JEB.PACE).then(look);
    }
    return Promise.resolve().then(look);
  };

  // listing says whether the list is drawn, and no order.
  function listing() {
    return JEB.listed(document).length > 0 && !JEB.table(document, "Order totals");
  }

  // drawn says whether the order numbered n is drawn, totals and all.
  function drawn(n) {
    if (JEB.number(document) !== n) {
      return false;
    }
    var totals = JEB.table(document, "Order totals");
    return !!totals && /Subtotal · \d+ item/.test(JEB.clean(totals.textContent));
  }

  // historyPanel makes the panel, and answers with it, what cancels its
  // work, and whether it is walking the orders.
  JEB.historyPanel = function () {
    var panel = JEB.panel();
    var run = null;

    var now = new Date().getFullYear();
    var choices = RECENT.map(function (days) {
      return ["days:" + days, days + " days"];
    });
    choices.push(["all", "All years"]);
    for (var y = now; y >= FIRST_YEAR; y--) {
      choices.push([String(y), String(y)]);
    }
    var picker = BAN.rangePicker(choices, String(now));
    panel.actions.appendChild(picker);

    function chosen() {
      var days = /^days:(\d+)$/.exec(picker.value);
      if (days) {
        return { year: null, days: Number(days[1]) };
      }
      return { year: picker.value === "all" ? null : Number(picker.value), days: null };
    }

    // all presses Load more until the list holds every order.
    function all(alive) {
      var button = JEB.button(document, "Load more");
      if (!button) {
        return Promise.resolve(true);
      }
      var before = JEB.listed(document).length;
      button.click();
      return JEB.until(function () {
        return JEB.listed(document).length > before;
      }, JEB.DRAW_WAIT, "The list's other orders did not load; reload the page and try again", alive).then(function (ok) {
        return ok && all(alive);
      });
    }

    // walk shows each order in turn, newest first, until one is older than
    // the range, and answers { rows, undated }.
    function walk(orders, c, since, today, alive) {
      var rows = [];
      var undated = 0;

      function step(i) {
        if (!alive()) {
          return null;
        }
        if (i === orders.length) {
          return { rows: rows, undated: undated };
        }
        panel.word("order " + (i + 1) + "/" + orders.length);
        var o = orders[i];
        return (i ? JEB.after(JEB.WALK) : Promise.resolve())
          .then(function () {
            if (!alive() || LIST.test(location.pathname)) {
              return alive();
            }
            JEB.go("/orders");
            return JEB.until(listing, JEB.DRAW_WAIT, "The order list did not load; try again", alive);
          })
          .then(function (ok) {
            if (!ok) {
              return false;
            }
            JEB.go("/orders/" + o.id);
            return JEB.until(function () {
              return drawn(o.number);
            }, JEB.DRAW_WAIT, "Order #" + o.number + " did not load; try again", alive);
          })
          .then(function (ok) {
            // The items are the copies the page has drawn, so every line
            // is drawn before they are counted.
            return ok && JEB.expand(document, alive);
          })
          .then(function (ok) {
            if (!ok) {
              return null;
            }
            var r = JEB.summary(document, today);
            try {
              JEB.orderIn(document);
            } catch (err) {
              r.cost = { why: err.message === JEB.UNEVEN ? "its lines do not come to its subtotal" : "its lines do not read" };
            }
            if (!r.date) {
              undated++;
              return step(i + 1);
            }
            var older = c.days ? day(r.date) < day(since) : c.year !== null && r.date.year < c.year;
            if (older) {
              return { rows: rows, undated: undated };
            }
            if (c.year === null || r.date.year === c.year) {
              rows.push(r);
            }
            return step(i + 1);
          });
      }

      return step(0);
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
        return "#" + r.number + " (" + r.cost.why + ")";
      }).join(", ");
    }

    function finish(token) {
      if (run !== token) {
        return false;
      }
      run = null;
      panel.busy(false);
      JEB.go("/orders");
      return true;
    }

    function save() {
      if (run) {
        return;
      }
      var token = {};
      run = token;
      function alive() {
        return run === token;
      }
      var c = chosen();
      var today = BAN.today();
      var since = c.days ? BAN.daysBefore(today, c.days) : null;
      panel.clear();
      panel.word("reading");
      panel.busy(true);
      all(alive)
        .then(function (ok) {
          if (!ok) {
            return null;
          }
          var orders = JEB.listed(document);
          if (!orders.length) {
            throw new Error(JEB.NO_LIST);
          }
          for (var i = 1; i < orders.length; i++) {
            if (Number(orders[i].number) > Number(orders[i - 1].number)) {
              throw new Error(JEB.NOT_NEWEST);
            }
          }
          return walk(orders, c, since, today, alive);
        })
        .then(function (done) {
          if (!done || !finish(token)) {
            return;
          }
          panel.mark("done");
          var left = done.undated ? "; " + plural(done.undated, "order", "orders") + " with no date that reads, left out" : "";
          if (!done.rows.length) {
            panel.word("no orders");
            panel.recap("No orders in that range" + left);
            return;
          }
          var name = BAN.rangeFile("journeysend-orders", c, today);
          JEB.download(JEB.historyCSV(done.rows), name);
          panel.word(plural(done.rows.length, "order", "orders"));
          panel.recap("Saved " + name + ": " + plural(done.rows.length, "order", "orders") + left + blank(done.rows));
        })
        .catch(function (err) {
          if (!finish(token)) {
            return;
          }
          panel.word("");
          panel.fail(saying(err));
        });
    }

    panel.actions.appendChild(JEB.control("ban-go", "Download CSV", save));
    panel.hint("Save your orders as CSV, one line per order; each order is opened in turn for its date and totals");

    return {
      panel: panel,
      walking: function () {
        return run !== null;
      },
      cancel: function () {
        if (run && finish(run)) {
          panel.word("");
          panel.clear();
        }
      },
    };
  };
})(globalThis.JEB, globalThis.BAN);
