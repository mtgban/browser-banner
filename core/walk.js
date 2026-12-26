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
// A new order pushes every older one down, so one already read turning up on
// a later page means the list moved while it was read, and the newest order
// is on a page already past. So does a count that changed. Either fails the
// walk. The first page is asked for afresh, since the one in front may have
// been open for hours.
//
// A factory and nothing else: each store makes its own panel from it.

globalThis.BAN = globalThis.BAN || {};

(function (BAN) {
  "use strict";

  BAN.MOVED = "The order list changed while it was read; nothing saved, try again";

  // walk makes the panel and answers { panel, cancel }. o says what is the
  // store's own:
  //
  //   panel        the store's panel, hint the panel's tooltip
  //   firstYear    the oldest year offered; recent the days ranges offered
  //   stem         the file's name, before its range
  //   net          the store's requests, read at each request: after(ms),
  //                PACE, and fetchPage(url), a page parsed
  //   first()      the list's first page, or "" when that is this page
  //   next(doc, href, n)  the page after page n, href, or "" for none
  //   readList(doc)  { orders: [{ id, date }], unreadable, count }, or a
  //                throw that says why for a page with no list on it
  //   key(order)   what tells one order from another, its id by default
  //   counted      for a list that says how many orders it holds, in count:
  //                { none: what a count that does not read says,
  //                  short(read, count): what a walk short of it says }
  //   orderURL(order)  where an order's page is
  //   readOrder(doc, order)  its line, or null for a page that does not read
  //   csv(rows)    the file's text
  BAN.walk = function (o) {
    var panel = o.panel;
    var run = null;
    // When the last request went out, whichever run asked for it.
    var last = -Infinity;

    var picker = BAN.rangeSelect(o.recent, o.firstYear);
    panel.actions.appendChild(picker);

    // reader asks for pages, PACE before each after the first, and answers
    // with null once the run is over. The first waits out what is left of
    // PACE since a run before it asked for a page.
    function reader(token) {
      var asked = 0;
      return function (url) {
        return o.net.after(asked++ ? o.net.PACE : Math.max(0, last + o.net.PACE - Date.now())).then(function () {
          if (run !== token) {
            return null;
          }
          last = Date.now();
          return o.net.fetchPage(url);
        });
      };
    }

    function key(order) {
      return o.key ? o.key(order) : order.id;
    }

    // list reads the order list newest first, and answers with the orders in
    // range, how many orders it read, and how many it could not.
    function list(c, since, get, token) {
      var orders = [];
      var seen = Object.create(null);
      var visited = Object.create(null);
      var read = 0;
      var unreadable = 0;
      var count = null;

      // moved says whether a later page shows the list is not the one the
      // pages before it were read from.
      function moved(got) {
        if (o.counted && got.count !== null && got.count !== count) {
          return true;
        }
        return got.orders.some(function (order) {
          return seen[key(order)];
        });
      }

      function step(doc, href, n) {
        if (!doc || run !== token) {
          return null;
        }
        visited[href] = true;
        var got = o.readList(doc);
        if (n > 1 && moved(got)) {
          throw new Error(BAN.MOVED);
        }
        count = got.count;
        unreadable += got.unreadable;
        var added = 0;
        var past = false;
        got.orders.forEach(function (order) {
          if (seen[key(order)]) {
            return;
          }
          seen[key(order)] = true;
          added++;
          read++;
          if (BAN.before(order.date, c, since)) {
            past = true;
          } else if (BAN.inRange(order.date, c, since)) {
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

      var first = o.first() || location.href;
      panel.word("page 1");
      return get(first).then(function (fetched) {
        return step(fetched, first, 1);
      });
    }

    // signedIn asks for the list again where an order's page did not read. A
    // session that ended leaves every later page unreadable, and there the
    // list says so by throwing; a list that reads vouches for the rest.
    function signedIn(done, get, token) {
      if (!done || !done.unreadable) {
        return done;
      }
      panel.word("checking");
      return get(o.first() || location.href).then(function (doc) {
        if (!doc || run !== token) {
          return null;
        }
        o.readList(doc);
        return done;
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
      var c = BAN.rangeOf(picker);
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
          return signedIn(done, get, token);
        })
        .then(function (done) {
          if (!done) {
            return;
          }
          // Written first, so a line that cannot be fails the run.
          var text = done.rows.length ? o.csv(done.rows) : "";
          var without = blank(done.rows);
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
          BAN.download(text, name);
          panel.word(BAN.plural(done.rows.length, "order", "orders"));
          panel.recap("Saved " + name + ": " + BAN.plural(done.rows.length, "order", "orders") + left + without);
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
