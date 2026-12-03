// The order history's panel of a store whose order list is pages of a few
// orders each, every order opened for its line: a range, Download CSV, and
// the walk behind it.
//
// The walk reads the list newest first until an order is older than the
// range, or the list is done. When it is done is the store's to say, one of
// two ways. A list that says how many orders it holds (counted) is done once
// that many are read, and a walk that stops short of it fails. A list that
// does not is done when it has no next page, or one already read.
//
// A factory and nothing else: each store makes its own panel from it.

globalThis.BAN = globalThis.BAN || {};

(function (BAN) {
  "use strict";

  function day(date) {
    return date.year * 10000 + date.month * 100 + date.day;
  }

  // walk makes the panel and answers { panel, cancel }. o says what is the
  // store's own:
  //
  //   panel        the store's panel, hint the panel's tooltip
  //   firstYear    the oldest year offered; recent the days ranges offered
  //   stem         the file's name, before its range
  //   net          the store's requests, read at each request: after(ms),
  //                PACE, and fetchPage(url), a page parsed
  //   first()      the list's first page, or "" for the page in front
  //   next(doc, href, n)  the page after page n, href, or "" for none
  //   readList(doc)  { orders: [{ id, date }], unreadable, count }
  //   counted      for a list that says how many orders it holds, in count:
  //                { none: what a count that does not read says,
  //                  short(read, count): what a walk short of it says }
  //   orderURL(order)  where an order's page is
  //   readOrder(doc, order)  its line, or null for a page that does not read
  //   csv(rows)    the file's text
  BAN.walk = function (o) {
    var panel = o.panel;
    var run = null;

    var now = new Date().getFullYear();
    var choices = o.recent.map(function (days) {
      return ["days:" + days, days + " days"];
    });
    choices.push(["all", "All years"]);
    for (var y = now; y >= o.firstYear; y--) {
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
        return (asked++ ? o.net.after(o.net.PACE) : Promise.resolve()).then(function () {
          return run === token ? o.net.fetchPage(url) : null;
        });
      };
    }

    // list reads the order list newest first, and answers with the orders in
    // range, how many orders it read, and how many it could not.
    function list(c, since, get, token) {
      var orders = [];
      var seen = Object.create(null);
      var visited = Object.create(null);
      var read = 0;
      var unreadable = 0;

      function step(doc, href, n) {
        if (!doc || run !== token) {
          return null;
        }
        visited[href] = true;
        var got = o.readList(doc);
        unreadable += got.unreadable;
        var added = 0;
        var past = false;
        got.orders.forEach(function (order) {
          if (seen[order.id]) {
            return;
          }
          seen[order.id] = true;
          added++;
          read++;
          if (c.days ? day(order.date) < day(since) : c.year !== null && order.date.year < c.year) {
            past = true;
          } else if (c.year === null || order.date.year === c.year) {
            orders.push(order);
          }
        });
        var found = { orders: orders, unreadable: unreadable, read: read };
        if (past) {
          return found;
        }
        var next = o.next(doc, href, n);
        var more = !!next && !visited[next];
        if (o.counted) {
          var short = got.count === null || read + unreadable < got.count;
          if (!short) {
            return found;
          }
          // A walk that ends before the range does must have every order
          // the list counts, or what it saved would pass for the history.
          if (!more || !added) {
            throw new Error(got.count === null ? o.counted.none : o.counted.short(read + unreadable, got.count));
          }
        } else if (!more) {
          return found;
        }
        panel.word("page " + (n + 1));
        return get(next).then(function (fetched) {
          return step(fetched, next, n + 1);
        });
      }

      var first = o.first();
      if (!first) {
        return Promise.resolve().then(function () {
          return step(document, location.href, 1);
        });
      }
      panel.word("page 1");
      return get(first).then(function (fetched) {
        return step(fetched, first, 1);
      });
    }

    // open reads each order in turn into a line.
    function open(orders, get, token) {
      var rows = [];
      var unreadable = 0;

      function next(i) {
        if (run !== token) {
          return null;
        }
        if (i === orders.length) {
          return { rows: rows, unreadable: unreadable };
        }
        panel.word("order " + (i + 1) + "/" + orders.length);
        return get(o.orderURL(orders[i])).then(function (doc) {
          if (!doc) {
            return null;
          }
          var row = o.readOrder(doc, orders[i]);
          if (row) {
            rows.push(row);
          } else {
            unreadable++;
          }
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
        .then(function (done) {
          if (!done) {
            return;
          }
          run = null;
          panel.busy(false);
          panel.mark("done");
          var n = listed + done.unreadable;
          var left = n ? "; " + BAN.plural(n, "order", "orders") + " unreadable, left out" : "";
          // An order the list read is in range; one it did not has no date.
          if (!done.rows.length && (done.unreadable || (n && !read))) {
            panel.word(n + " unreadable");
            panel.fail("Nothing saved: " + BAN.plural(n, "order", "orders") + " could not be read");
            return;
          }
          if (!done.rows.length) {
            panel.word("no orders");
            panel.recap("No orders in that range" + left);
            return;
          }
          var name = BAN.rangeFile(o.stem, c, today);
          BAN.download(o.csv(done.rows), name);
          panel.word(BAN.plural(done.rows.length, "order", "orders"));
          panel.recap("Saved " + name + ": " + BAN.plural(done.rows.length, "order", "orders") + left + blank(done.rows));
        })
        .catch(function (err) {
          if (run !== token) {
            return;
          }
          run = null;
          panel.busy(false);
          panel.word("");
          panel.fail(BAN.saying(err));
        });
    }

    var go = document.createElement("button");
    go.type = "button";
    go.className = "ban-go";
    go.textContent = "Download CSV";
    go.addEventListener("click", save);
    panel.actions.appendChild(go);
    panel.hint(o.hint);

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
})(globalThis.BAN);
