// The order list's panel (SPECIFICATIONS.md, sections 5 and 6): a range and
// Download CSV. The list's total for an order is what was left to pay after
// store credit, so each order in range is opened.

globalThis.GNB = globalThis.GNB || {};

(function (GNB, BAN) {
  "use strict";

  // FIRST_YEAR is the oldest year offered: BigCommerce, which the store runs
  // on, opened in 2009, so no order on it is older.
  var FIRST_YEAR = 2009;
  var RECENT = [30, 90, 120];

  var plural = GNB.plural;
  var saying = GNB.saying;

  function day(date) {
    return date.year * 10000 + date.month * 100 + date.day;
  }

  GNB.historyPanel = function () {
    var panel = GNB.panel();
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

    // chosen is the picker's choice, { year, days }: a year, or both null
    // for every year, or a number of recent days.
    function chosen() {
      var days = /^days:(\d+)$/.exec(picker.value);
      if (days) {
        return { year: null, days: Number(days[1]) };
      }
      return { year: picker.value === "all" ? null : Number(picker.value), days: null };
    }

    // reader asks for pages, PACE before each after the first, and answers
    // with null once the run is over.
    function reader(token) {
      var asked = 0;
      return function (url) {
        return (asked++ ? GNB.after(GNB.PACE) : Promise.resolve()).then(function () {
          return run === token ? GNB.fetchPage(url) : null;
        });
      };
    }

    // list reads the order list newest first, until it ends or an order is
    // older than the range, and answers with the orders in range.
    function list(c, since, get, token) {
      var orders = [];
      var seen = Object.create(null);
      var visited = Object.create(null);
      var unreadable = 0;
      var pages = 0;

      function take(doc) {
        pages++;
        var read = GNB.readList(doc);
        unreadable += read.unreadable;
        var past = false;
        read.orders.forEach(function (o) {
          if (seen[o.id]) {
            return;
          }
          seen[o.id] = true;
          if (c.days ? day(o.date) < day(since) : c.year !== null && o.date.year < c.year) {
            past = true;
          } else if (c.year === null || o.date.year === c.year) {
            orders.push(o);
          }
        });
        return past;
      }

      function step(doc, href) {
        if (!doc || run !== token) {
          return null;
        }
        visited[href] = true;
        var past = take(doc);
        var next = past ? "" : GNB.nextPage(doc, href);
        if (!next || visited[next]) {
          return { orders: orders, unreadable: unreadable, read: Object.keys(seen).length };
        }
        panel.word("page " + (pages + 1));
        return get(next).then(function (fetched) {
          return step(fetched, next);
        });
      }

      var first = GNB.firstPage(location.href);
      if (!first) {
        return Promise.resolve().then(function () {
          return step(document, location.href);
        });
      }
      panel.word("page 1");
      return get(first).then(function (fetched) {
        return step(fetched, first);
      });
    }

    // open reads each order in turn into a line.
    function open(orders, get, token) {
      var rows = [];

      function next(i) {
        if (run !== token) {
          return null;
        }
        if (i === orders.length) {
          return rows;
        }
        panel.word("order " + (i + 1) + "/" + orders.length);
        return get(GNB.orderURL(orders[i].id)).then(function (doc) {
          if (!doc) {
            return null;
          }
          rows.push(GNB.orderRow(GNB.orderIn(doc, orders[i].id), orders[i]));
          return next(i + 1);
        });
      }

      return next(0);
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
        return r.number + " (" + r.cost.why + ")";
      }).join(", ");
    }

    function save() {
      if (run) {
        return;
      }
      var token = {};
      run = token;
      var c = chosen();
      var today = BAN.today();
      var since = c.days ? BAN.daysBefore(today, c.days) : null;
      var get = reader(token);
      var listed = 0;
      var read = 0;
      panel.clear();
      panel.word("reading");
      panel.busy(true);
      list(c, since, get, token)
        .then(function (found) {
          if (!found) {
            return null;
          }
          listed = found.unreadable;
          read = found.read;
          return open(found.orders, get, token);
        })
        .then(function (rows) {
          if (!rows) {
            return;
          }
          run = null;
          panel.busy(false);
          panel.mark("done");
          var left = listed ? "; " + plural(listed, "order", "orders") + " unreadable, left out" : "";
          if (!rows.length && listed && !read) {
            panel.word(listed + " unreadable");
            panel.fail("Nothing saved: " + plural(listed, "order", "orders") + " could not be read");
            return;
          }
          if (!rows.length) {
            panel.word("no orders");
            panel.recap("No orders in that range" + left);
            return;
          }
          var name = BAN.rangeFile("gamenerdz-orders", c, today);
          GNB.download(GNB.historyCSV(rows), name);
          panel.word(plural(rows.length, "order", "orders"));
          panel.recap("Saved " + name + ": " + plural(rows.length, "order", "orders") + left + blank(rows));
        })
        .catch(function (err) {
          if (run !== token) {
            return;
          }
          run = null;
          panel.busy(false);
          panel.word("");
          panel.fail(saying(err));
        });
    }

    panel.actions.appendChild(GNB.control("ban-go", "Download CSV", save));
    panel.hint("Save your orders as CSV, one line per order; each order is opened for what it came to");

    return {
      panel: panel,
      cancel: function () {
        if (run) {
          run = null;
          panel.busy(false);
          panel.word("");
          panel.clear();
        }
      },
    };
  };
})(globalThis.GNB, globalThis.BAN);
