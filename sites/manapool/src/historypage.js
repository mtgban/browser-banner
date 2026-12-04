// The order history's panel (SPECIFICATIONS.md, section 3): a range and
// Download CSV, each order in range opened for its fees and refunds.

globalThis.MPB = globalThis.MPB || {};

(function (MPB, BAN) {
  "use strict";

  // ManaPool's first orders were placed in 2024.
  var FIRST_YEAR = 2024;
  var RECENT = [30, 90, 120];
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

  // What the order history has read, kept until the page loads again:
  // listings, each by the time it was asked from (null for every order),
  // and the charges of each order whose page read whole, by its id.
  var kept = { lists: [], charges: Object.create(null) };

  // keptList is a kept listing that reaches back to from, a Date or null
  // for every order, or null when none does.
  function keptList(from) {
    for (var i = 0; i < kept.lists.length; i++) {
      var since = kept.lists[i].since;
      if (since === null || (from !== null && since <= from.getTime())) {
        return kept.lists[i].orders;
      }
    }
    return null;
  }

  // listed answers with the orders placed at or after from, as kept or
  // asked of the API, or null once going stops the walk.
  function listed(from, going) {
    var orders = keptList(from);
    if (orders) {
      return Promise.resolve(orders);
    }
    return MPB.listOrders(from ? from.toISOString() : "", going).then(function (got) {
      if (got) {
        kept.lists.push({ since: from ? from.getTime() : null, orders: got });
      }
      return got;
    });
  }
  var plural = MPB.plural;

  // historyPanel is the order history's panel: a range and Download CSV.
  MPB.historyPanel = function () {
    var panel = MPB.panel();
    var run = null;

    var picker = BAN.rangeSelect(RECENT, FIRST_YEAR);
    panel.actions.appendChild(picker);

    function stop() {
      if (run) {
        run = null;
        panel.busy(false);
      }
    }

    // charge gives each line its order's fees and refunds, kept or read
    // from its page, one page at a time, PACE apart, and answers how many
    // could not be read and how many have a refund not stated, or null once
    // the run is stopped.
    function charge(token, rows) {
      var counts = { unread: 0, unstated: 0 };

      function apply(row, charges) {
        MPB.charged(row, charges);
        if (charges.unstated) {
          counts.unstated++;
        }
      }

      function next(i) {
        if (run !== token) {
          return Promise.resolve(null);
        }
        if (i === rows.length) {
          return Promise.resolve(counts);
        }
        if (!UUID.test(rows[i].id)) {
          counts.unread++;
          return next(i + 1);
        }
        var have = kept.charges[rows[i].id];
        if (have) {
          apply(rows[i], have);
          return next(i + 1);
        }
        panel.word("order " + (i + 1) + " of " + rows.length);
        return MPB.after(MPB.PACE)
          .then(function () {
            return run === token ? MPB.getCharges(rows[i].id) : null;
          })
          .then(function (charges) {
            if (run !== token) {
              return null;
            }
            if (!charges) {
              counts.unread++;
            } else {
              kept.charges[rows[i].id] = charges;
              apply(rows[i], charges);
            }
            return next(i + 1);
          });
      }

      return next(0);
    }

    function save() {
      if (run) {
        return;
      }
      var token = {};
      run = token;
      var c = BAN.rangeOf(picker);
      var today = BAN.today();
      var since = c.days ? BAN.daysBefore(today, c.days) : null;
      // The API is asked from the range's first day, in the browser's time.
      var from = since
        ? new Date(since.year, since.month - 1, since.day)
        : c.year !== null ? new Date(c.year, 0, 1) : null;
      panel.clear();
      panel.word("reading");
      panel.busy(true);
      listed(from, function (n) {
        if (run !== token) {
          return false;
        }
        if (n > 1) {
          panel.word("page " + n);
        }
        return true;
      })
        .then(function (orders) {
          if (run !== token || !orders) {
            return;
          }
          var rows = [];
          var unreadable = 0;
          for (var i = 0; i < orders.length; i++) {
            var r = MPB.orderRow(orders[i]);
            if (!r) {
              unreadable++;
            } else if (BAN.inRange(r.date, c, since)) {
              rows.push(r);
            }
          }
          rows.sort(function (a, b) {
            return b.placed - a.placed;
          });
          var left = unreadable ? "; " + plural(unreadable, "order", "orders") + " unreadable, left out" : "";
          if (unreadable && unreadable === orders.length) {
            stop();
            panel.mark("done");
            panel.word(unreadable + " unreadable");
            panel.fail("Nothing saved: " + plural(unreadable, "order", "orders") + " could not be read");
            return;
          }
          if (!rows.length) {
            stop();
            panel.mark("done");
            panel.word("no orders");
            panel.recap("No orders in that range" + left);
            return;
          }
          return charge(token, rows).then(function (counts) {
            if (run !== token || !counts) {
              return;
            }
            stop();
            panel.mark("done");
            var name = BAN.rangeFile("mp-orders", c, today);
            MPB.download(MPB.historyCSV(rows), name);
            panel.word(plural(rows.length, "order", "orders"));
            panel.recap("Saved " + name + ": " + plural(rows.length, "order", "orders") + left +
              (counts.unstated ? "; " + plural(counts.unstated, "order has", "orders have") + " a refund ManaPool does not state, left empty" : "") +
              (counts.unread ? "; the charges of " + plural(counts.unread, "order", "orders") + " could not be read, left empty" : ""));
          });
        })
        .catch(function (err) {
          if (run !== token) {
            return;
          }
          stop();
          panel.word("");
          panel.fail(err && err.message ? err.message : String(err));
        });
    }

    var go = document.createElement("button");
    go.type = "button";
    go.className = "ban-go";
    go.textContent = "Download CSV";
    go.addEventListener("click", save);
    panel.actions.appendChild(go);
    panel.hint("Save your orders as CSV, one line per order");

    return {
      panel: panel,
      cancel: function () {
        if (run) {
          stop();
          panel.word("");
          panel.clear();
        }
      },
      leave: function () {
        stop();
        panel.root.remove();
      },
    };
  };
})(globalThis.MPB, globalThis.BAN);
