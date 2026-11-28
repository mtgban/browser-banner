// The panel on Hareruya's order pages (SPECIFICATIONS.md, section 5): a
// range and Download CSV on the order history, Send to BAN and CSV on an
// order.

(function (HAB, BAN) {
  "use strict";

  // FIRST_YEAR is the oldest year offered, well before the oldest order
  // seen, from 2019.
  var FIRST_YEAR = 2008;
  var RECENT = [30, 90, 120];

  var path = location.pathname.replace(/\/+$/, "");

  function plural(n, one, many) {
    return n + " " + (n === 1 ? one : many);
  }

  function day(date) {
    return date.year * 10000 + date.month * 100 + date.day;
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

  // history is the order list's panel. The list says nothing of how many
  // copies an order holds or what it came to, so each order in range is
  // opened.
  function history() {
    var panel = HAB.panel();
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

    // reader asks for pages, PACE before each after the first, and answers
    // with null once the run is over.
    function reader(token) {
      var asked = 0;
      return function (url) {
        return (asked++ ? HAB.after(HAB.PACE) : Promise.resolve()).then(function () {
          return run === token ? HAB.fetchPage(url) : null;
        });
      };
    }

    // list reads the order list newest first, until it has every order it
    // says it holds or an order is older than the range, and refuses to end
    // anywhere else.
    function list(c, since, get, token) {
      var orders = [];
      var seen = Object.create(null);
      var read = 0;
      var unreadable = 0;

      function step(page) {
        if (page > 1) {
          panel.word("page " + page);
        }
        return get(HAB.listURL(page)).then(function (doc) {
          if (!doc || run !== token) {
            return null;
          }
          var got = HAB.readList(doc);
          unreadable += got.unreadable;
          var added = 0;
          var past = false;
          got.orders.forEach(function (o) {
            if (seen[o.id]) {
              return;
            }
            seen[o.id] = true;
            added++;
            read++;
            if (c.days ? day(o.date) < day(since) : c.year !== null && o.date.year < c.year) {
              past = true;
            } else if (c.year === null || o.date.year === c.year) {
              orders.push(o);
            }
          });
          var short = got.count === null || read + unreadable < got.count;
          if (!past && short && added > 0) {
            return step(page + 1);
          }
          // A walk that ends before the range does must have every order
          // the list counts, or what it saved would pass for the history.
          if (!past && short) {
            throw new Error(got.count === null ? HAB.NO_COUNT : HAB.SHORT(read + unreadable, got.count));
          }
          return { orders: orders, unreadable: unreadable, read: read };
        });
      }

      panel.word("page 1");
      return step(1);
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
        return get(HAB.orderURL(orders[i].id)).then(function (doc) {
          if (!doc) {
            return null;
          }
          var order;
          try {
            order = HAB.orderIn(doc, orders[i].number);
          } catch (err) {
            if (err.message !== HAB.NO_ORDER) {
              throw err;
            }
          }
          if (order) {
            rows.push(HAB.orderRow(order, orders[i].date));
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
          var left = n ? "; " + plural(n, "order", "orders") + " unreadable, left out" : "";
          if (!done.rows.length && (done.unreadable || (n && !read))) {
            panel.word(n + " unreadable");
            panel.fail("Nothing saved: " + plural(n, "order", "orders") + " could not be read");
            return;
          }
          if (!done.rows.length) {
            panel.word("no orders");
            panel.recap("No orders in that range" + left);
            return;
          }
          var name = BAN.rangeFile("hareruya-orders", c, today);
          HAB.download(HAB.historyCSV(done.rows), name);
          panel.word(plural(done.rows.length, "order", "orders"));
          panel.recap("Saved " + name + ": " + plural(done.rows.length, "order", "orders") + left + blank(done.rows));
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

    panel.actions.appendChild(button("ban-go", "Download CSV", save));
    panel.hint("Save your orders as CSV, one line per order; each order is opened for its items and totals");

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
  }

  // order is one order's panel: Send to BAN and CSV, its cards read from the
  // page on the click and priced at the day's rate.
  function order() {
    var panel = HAB.panel();
    var run = null;
    var waiting = false;

    // read answers with the order's lines, or throws what stops it.
    function read(rate) {
      var found = HAB.orderIn(document);
      if (found.status === HAB.CANCELED) {
        throw new Error("This order was canceled; it has no cards to send");
      }
      return HAB.orderLines(found, rate);
    }

    function cards(r) {
      return r.lines.reduce(function (n, l) {
        return n + l.quantity;
      }, 0);
    }

    function left(r) {
      var out = [];
      if (r.left.none) {
        out.push(plural(r.left.none, "line", "lines") + " with no copies");
      }
      if (r.left.unreadable) {
        out.push(plural(r.left.unreadable, "unreadable line", "unreadable lines"));
      }
      return (out.length ? "; left out: " + out.join(", ") : "") +
        (r.unpriced ? "; no exchange rate, so " + plural(r.unpriced, "line", "lines") + " without a price" : "") +
        (r.unread ? "; " + plural(r.unread, "line carries", "lines carry") + " words BANner does not read" : "");
    }

    // got reads the order at rate, or answers null having said why there
    // is nothing to act on.
    function got(what, rate) {
      var r;
      try {
        r = read(rate);
      } catch (err) {
        panel.fail(saying(err));
        return null;
      }
      if (!r.lines.length) {
        panel.fail("No cards to " + what + left(r));
        return null;
      }
      return r;
    }

    function number() {
      try {
        return HAB.orderIn(document).number;
      } catch (err) {
        return "";
      }
    }

    function save() {
      panel.clear();
      waiting = false;
      var token = {};
      run = token;
      panel.busy(true);
      HAB.fetchRate().then(function (rate) {
        if (run !== token) {
          return;
        }
        run = null;
        panel.busy(false);
        var r = got("save", rate);
        if (!r) {
          return;
        }
        var name = "hareruya-order-" + number() + ".csv";
        HAB.download(HAB.orderCSV(r.lines), name);
        panel.word(plural(cards(r), "card", "cards"));
        panel.mark("done");
        panel.recap("Saved " + name + left(r));
      });
    }

    // send opens mtgban's tab on the click and gives it the lines once the
    // rate is in; another send takes over from one still waiting.
    function send() {
      panel.clear();
      var token = {};
      run = token;
      var r = null;
      var rows = HAB.fetchRate().then(function (rate) {
        if (run !== token) {
          return null;
        }
        r = got("send", rate);
        return r ? { csv: HAB.orderCSV(r.lines), rows: r.lines.length } : null;
      });
      panel.recap("Waiting for mtgban's upload page to take the order");
      waiting = true;
      HAB.handOff(rows, function (said) {
        if (run !== token) {
          return;
        }
        run = null;
        waiting = false;
        if (said === HAB.REPLACED || said === null) {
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

    panel.actions.appendChild(button("ban-go ban-send", "Send to BAN", send));
    panel.actions.appendChild(button("ban-go ban-csv", "CSV", save));
    panel.hint("Send this order's cards to BAN, or save them as CSV");

    return {
      panel: panel,
      cancel: function () {
        run = null;
        panel.busy(false);
        if (waiting) {
          waiting = false;
          panel.clear();
        }
      },
    };
  }

  var shown = null;
  if (path === "/en/mypage/shopping_history") {
    shown = history();
  } else if (/^\/en\/mypage\/shopping_history\/detail\/\d+$/.test(path)) {
    shown = order();
  }
  if (!shown) {
    return;
  }
  document.body.appendChild(shown.panel.root);
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      shown.cancel();
    }
  });
})(globalThis.HAB, globalThis.BAN);
