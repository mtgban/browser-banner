// A list's panel (SPECIFICATIONS.md, section 3): a range and Download CSV.
// The app draws a list fifteen orders a page, so the walk shows the first
// page, reads it, and presses the app's own NEXT until an order is older
// than the range or the list is done.

globalThis.ABUB = globalThis.ABUB || {};

(function (ABUB, BAN) {
  "use strict";

  // FIRST_YEAR is the oldest year offered, that of the oldest order seen.
  var FIRST_YEAR = 2018;
  var RECENT = [30, 90, 120];

  var plural = ABUB.plural;

  // WORDS are each list's: an order's name, the file's stem, the hint.
  var WORDS = {
    orders: { one: "order", many: "orders", stem: "abu-orders", hint: "Save your orders as CSV, one line per order" },
    buylist: { one: "buylist order", many: "buylist orders", stem: "abu-buylist", hint: "Save your buylist orders as CSV, one line per buylist order" },
  };

  // historyPanel makes the panel of the list of kind, and answers with it,
  // what cancels its work, and whether it is walking the list.
  ABUB.historyPanel = function (kind) {
    var k = ABUB.KINDS[kind];
    var w = WORDS[kind];
    var panel = ABUB.panel();
    var run = null;
    var picker = BAN.rangeSelect(RECENT, FIRST_YEAR);

    function look() {
      try {
        return ABUB.listIn(document, kind);
      } catch (err) {
        return null;
      }
    }

    // drawn is what tells one page from another.
    function drawn(l) {
      return l.sign;
    }

    function pager(text) {
      var input = document.querySelector("div.btn-group > input");
      var buttons = input ? input.parentElement.querySelectorAll("button") : [];
      for (var i = 0; i < buttons.length; i++) {
        if (buttons[i].textContent.trim() === text) {
          return buttons[i];
        }
      }
      return null;
    }

    // full says whether page n of a list of count holds the orders it must:
    // per of them, or what is left on the last. Until page 1 has said what
    // per is, null, a page with a next one is full with any order on it.
    function full(l, n, per, count) {
      if (per === null) {
        return l.next ? l.rows.length > 0 : l.rows.length === count;
      }
      return l.rows.length === Math.min(per, count - (n - 1) * per);
    }

    // settle waits for page n to be drawn full, its orders not those of
    // from. The app can move its pager, or blank the list, before the orders
    // come. A page still short when the wait is up is left for step to
    // refuse, as is one whose list has another count.
    function settle(n, per, count, from, alive) {
      function there() {
        var l = look();
        return l && l.page === n && l.rows.length && drawn(l) !== from ? l : null;
      }
      return ABUB.until(function () {
        var l = there();
        return !!l && (l.count !== count || full(l, n, per, count));
      }, ABUB.DRAW_WAIT, ABUB.SLOW, alive, k.path).catch(function (err) {
        if (err.message === ABUB.SLOW && there()) {
          return true;
        }
        throw err;
      });
    }

    // walk reads the list from its first page, newest first, and answers
    // { rows, unreadable }, or null once stopped.
    function walk(c, since, alive) {
      var start = ABUB.listIn(document, kind);
      var count = start.count;
      var per = null;
      var rows = [];
      var seen = Object.create(null);
      var read = 0;
      var unreadable = 0;
      var last = null;

      function short(found) {
        return "ABU's list holds " + plural(count, w.one, w.many) + ", and " + found + " could be found; nothing saved";
      }

      function step(n) {
        var l = ABUB.listIn(document, kind);
        if (l.page !== n || l.count !== count) {
          throw new Error(ABUB.MOVED);
        }
        if (!full(l, n, per, count)) {
          throw new Error(short(read + l.rows.length));
        }
        per = per || l.rows.length || 1;
        panel.word("page " + n + "/" + Math.max(n, Math.ceil(count / per)));
        for (var i = 0; i < l.rows.length; i++) {
          var r = l.rows[i];
          read++;
          if (!r) {
            unreadable++;
            continue;
          }
          if (seen[r.number]) {
            throw new Error(ABUB.MOVED);
          }
          seen[r.number] = true;
          if (last !== null && r.placed > last) {
            throw new Error(ABUB.NOT_NEWEST);
          }
          last = r.placed;
          if (BAN.before(r.date, c, since)) {
            return { rows: rows, unreadable: unreadable };
          }
          if (BAN.inRange(r.date, c, since)) {
            rows.push(r);
          }
        }
        if (!l.next || read >= count) {
          if (read !== count) {
            throw new Error(short(read));
          }
          return { rows: rows, unreadable: unreadable };
        }
        var from = drawn(l);
        return ABUB.after(ABUB.PACE)
          .then(function () {
            if (!alive()) {
              return false;
            }
            if (!k.path.test(location.pathname)) {
              throw new Error(ABUB.LEFT);
            }
            var next = ABUB.listIn(document, kind).next;
            if (!next) {
              throw new Error(ABUB.MOVED);
            }
            next.click();
            return settle(n + 1, per, count, from, alive);
          })
          .then(function (ok) {
            return ok ? step(n + 1) : null;
          });
      }

      var from = null;
      if (start.page !== null && start.page !== 1) {
        var one = pager("1");
        if (!one) {
          throw new Error(ABUB.MOVED);
        }
        from = drawn(start);
        one.click();
      }
      return settle(1, per, count, from, alive).then(function (ok) {
        return ok ? step(1) : null;
      });
    }

    function finish(token) {
      if (run !== token) {
        return false;
      }
      run = null;
      panel.busy(false);
      return true;
    }

    function save() {
      var token = {};
      run = token;
      function alive() {
        return run === token;
      }
      var c = BAN.rangeOf(picker);
      var today = BAN.today();
      var since = c.days ? BAN.daysBefore(today, c.days) : null;
      panel.clear();
      panel.word("reading");
      panel.busy(true);
      Promise.resolve()
        .then(function () {
          return walk(c, since, alive);
        })
        .then(function (done) {
          if (!done || !finish(token)) {
            return;
          }
          var out = done.unreadable ? "; " + plural(done.unreadable, w.one, w.many) + " unreadable, left out" : "";
          if (!done.rows.length) {
            if (done.unreadable) {
              panel.word(done.unreadable + " unreadable");
              panel.fail("Nothing saved: " + plural(done.unreadable, w.one, w.many) + " could not be read");
              return;
            }
            panel.word("no orders");
            panel.mark("done");
            panel.recap("No " + w.many + " in that range");
            return;
          }
          var name = BAN.rangeFile(w.stem, c, today);
          ABUB.download(ABUB.historyCSV(kind, done.rows), name);
          panel.word(plural(done.rows.length, w.one, w.many));
          panel.mark("done");
          panel.recap("Saved " + name + ": " + plural(done.rows.length, w.one, w.many) + out);
        })
        .catch(function (err) {
          if (!finish(token)) {
            return;
          }
          panel.word("");
          panel.fail(ABUB.saying(err));
        });
    }

    panel.actions.appendChild(picker);
    panel.actions.appendChild(ABUB.control("ban-go", "Download CSV", save));
    panel.hint(w.hint);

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
})(globalThis.ABUB, globalThis.BAN);
