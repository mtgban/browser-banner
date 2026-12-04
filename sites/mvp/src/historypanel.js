// The order list's panel (SPECIFICATIONS.md, section 5): a range and
// Download CSV. The list gives each order's date, status and amounts, so no
// order is opened.

globalThis.MVPB = globalThis.MVPB || {};

(function (MVPB, BAN) {
  "use strict";

  // FIRST_YEAR is the oldest year the picker offers, that of the oldest
  // order seen; All years reads every order the list holds, whatever its
  // year.
  var FIRST_YEAR = 2019;
  var RECENT = [30, 90, 120];

  var plural = MVPB.plural;

  MVPB.historyPanel = function () {
    var panel = MVPB.panel();
    var run = null;
    var picker = BAN.rangeSelect(RECENT, FIRST_YEAR);

    function stop() {
      run = null;
      panel.busy(false);
    }

    function save() {
      var token = {};
      run = token;
      var c = BAN.rangeOf(picker);
      var today = BAN.today();
      var since = c.days ? BAN.daysBefore(today, c.days) : null;
      panel.clear();
      panel.word("reading");
      panel.busy(true);
      MVPB.listOrders(function () {
        return run === token;
      })
        .then(function (entries) {
          if (!entries || run !== token) {
            return;
          }
          stop();
          var rows = [];
          var unreadable = 0;
          entries.forEach(function (entry) {
            var row = MVPB.orderRow(entry);
            if (!row) {
              unreadable++;
            } else if (BAN.inRange(row.date, c, since)) {
              rows.push(row);
            }
          });
          var out = unreadable ? "; " + plural(unreadable, "order", "orders") + " unreadable, left out" : "";
          if (!rows.length) {
            if (unreadable && unreadable === entries.length) {
              panel.word(unreadable + " unreadable");
              panel.fail("Nothing saved: " + plural(unreadable, "order", "orders") + " could not be read");
              return;
            }
            panel.word("no orders");
            panel.mark("done");
            panel.recap("No orders in that range" + out);
            return;
          }
          var name = BAN.rangeFile("mvp-orders", c, today);
          MVPB.download(MVPB.historyCSV(rows), name);
          panel.word(plural(rows.length, "order", "orders"));
          panel.mark("done");
          panel.recap("Saved " + name + ": " + plural(rows.length, "order", "orders") + out);
        })
        .catch(function (err) {
          if (run !== token) {
            return;
          }
          stop();
          panel.word("");
          panel.fail(MVPB.saying(err));
        });
    }

    panel.actions.appendChild(picker);
    panel.actions.appendChild(MVPB.control("ban-go", "Download CSV", save));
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
    };
  };
})(globalThis.MVPB, globalThis.BAN);
