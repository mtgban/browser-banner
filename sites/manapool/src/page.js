// The panel on ManaPool (SPECIFICATIONS.md, section 4).
//
// ManaPool moves between its own pages without loading them, and a content
// script runs only when a page loads. So this runs on every page and follows
// the address: the order history, an order and the cart get their panels,
// and leaving one takes its panel away and stops what it started.

(function (MPB, BAN) {
  "use strict";

  // How often the address is looked at.
  var WATCH = 500;
  // ManaPool's first orders were placed in 2024.
  var FIRST_YEAR = 2024;
  var RECENT = [30, 90, 120];
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

  var shown = null;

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

  function day(date) {
    return date.year * 10000 + date.month * 100 + date.day;
  }

  // history is the order history's panel: a range and Download CSV.
  function history() {
    var panel = MPB.panel();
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
      var c = chosen();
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
            } else if (c.days ? day(r.date) >= day(since) : c.year === null || r.date.year === c.year) {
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
  }

  // cart is the cart's panel, two buttons in each seller's row, Remove
  // seller and Only this seller, which sets every other seller's items
  // aside for Put back or Clear, Remove above each item's Save for later,
  // and a reminder beside each Tracked shipping option.
  function cart() {
    var panel = MPB.panel();
    var run = null;

    var back = document.createElement("button");
    back.type = "button";
    back.className = "ban-go";
    back.textContent = "Put back";
    panel.actions.appendChild(back);

    var forget = document.createElement("button");
    forget.type = "button";
    forget.className = "ban-go ban-clear";
    forget.textContent = "Clear";
    panel.actions.appendChild(forget);

    function stashed() {
      return MPB.stash().items.length;
    }

    function idle() {
      var n = stashed();
      back.disabled = !n;
      forget.disabled = back.disabled;
      panel.word(n ? n + " in stash" : "");
      panel.hint(n
        ? "Put back what is in stash, from the sellers it came from; Clear forgets it"
        : "Beside each seller: Remove seller, or Only this seller to set the others aside; on each item: Remove");
    }

    function stop() {
      if (run) {
        run = null;
        panel.busy(false);
      }
    }

    function going(token) {
      return function () {
        return run === token;
      };
    }

    // take removes items one at a time, calling kept for each one taken.
    function take(items, what, kept, done) {
      if (run) {
        return;
      }
      var token = {};
      run = token;
      panel.clear();
      panel.word(what);
      panel.busy(true);
      var taken = 0;
      MPB.removeAll(items, function (li, gone) {
        taken++;
        kept(li, gone);
        panel.word(what + " " + taken + "/" + items.length);
      }, going(token))
        .then(function () {
          if (run !== token) {
            return;
          }
          stop();
          idle();
          panel.mark("done");
          panel.recap(done(taken));
        })
        .catch(function (err) {
          if (run !== token) {
            return;
          }
          stop();
          idle();
          panel.fail((err && err.message ? err.message : String(err)) + "; " + plural(taken, "item", "items") + " taken out before it");
        });
    }

    function removeSeller(seller) {
      // The items as the page shows them now: ManaPool may have redrawn
      // them since the button was.
      var now = MPB.sellers(document).filter(function (s) {
        return s.slug === seller.slug;
      })[0];
      take(now ? now.items : [], "removing", function () {}, function (n) {
        return "Removed " + plural(n, "item", "items") + " from " + seller.name;
      });
    }

    function removeOne(li) {
      var seller = MPB.sellers(document).filter(function (s) {
        return s.items.indexOf(li) >= 0;
      })[0];
      if (!seller) {
        return;
      }
      var name = MPB.itemOf(li).name;
      take([li], "removing", function () {}, function () {
        return "Removed " + name + " from " + seller.name;
      });
    }

    // One listener for every item's Remove: ManaPool may redraw an item by
    // copying it, and a copied button keeps no listener of its own.
    function clicked(event) {
      var button = event.target.closest && event.target.closest(".ban-item button");
      if (button) {
        removeOne(button.closest("li"));
      }
    }
    document.addEventListener("click", clicked);

    function onlySeller(seller) {
      var others = MPB.sellers(document).filter(function (s) {
        return s.slug !== seller.slug;
      });
      var items = [];
      var owners = [];
      others.forEach(function (s) {
        s.items.forEach(function (li) {
          items.push(li);
          owners.push(s);
        });
      });
      take(items, "setting aside", function (li, gone) {
        var owner = owners[items.indexOf(li)];
        var stash = MPB.stash();
        stash.items.push({ entry: gone[0], seller: { slug: owner.slug, name: owner.name }, item: MPB.itemOf(li) });
        MPB.keepStash(stash);
      }, function (n) {
        return "Set aside " + plural(n, "item", "items") + " from " + plural(others.length, "other seller", "other sellers") +
          "; only " + seller.name + " is left to check out";
      });
    }

    function putBack() {
      if (run) {
        return;
      }
      var stash = MPB.stash();
      var added;
      try {
        added = MPB.putBack(stash.items);
      } catch (err) {
        panel.fail(err.message);
        return;
      }
      var token = {};
      run = token;
      panel.clear();
      panel.word("putting back");
      panel.busy(true);
      // ManaPool's sync has run once the stored cart no longer carries the
      // changes written; whatever it then leaves out is no longer there to
      // buy. The set-aside list is kept until that is known.
      var written = stash.items.map(function (s) {
        return s.entry.inventoryId;
      });
      MPB.waitFor(function () {
        var cart = MPB.stored();
        return cart && !cart.changes.some(function (c) {
          return written.indexOf(c[0]) >= 0;
        }) ? cart : null;
      }, MPB.SYNC).then(function (cart) {
        if (run !== token) {
          return;
        }
        stop();
        if (!cart) {
          idle();
          panel.fail("ManaPool has not synced the cart yet; keep its tab in front, then Put back again");
          return;
        }
        var missing = stash.items.filter(function (s) {
          return !cart.cart.entries.some(function (e) {
            return e.inventoryId === s.entry.inventoryId;
          });
        });
        MPB.keepStash({ items: [] });
        idle();
        panel.mark(missing.length ? "failed" : "done");
        panel.recap("Put back " + plural(stash.items.length - missing.length, "item", "items") +
          (missing.length ? "; no longer listed: " + missing.map(function (s) {
            return s.item.name + " from " + s.seller.name;
          }).join(", ") : ""));
      });
    }

    // clearStash forgets what is set aside, once asked, and leaves the cart
    // as it is.
    function clearStash() {
      var n = stashed();
      if (!n || !window.confirm("Forget the " + plural(n, "item", "items") +
        " in stash? The cart is left as it is.")) {
        return;
      }
      MPB.keepStash({ items: [] });
      panel.clear();
      idle();
      panel.mark("done");
      panel.recap("Cleared " + plural(n, "item", "items") + " from stash");
    }

    back.addEventListener("click", putBack);
    forget.addEventListener("click", clearStash);
    idle();

    // saveOf is an item's own Save for later, or null.
    function saveOf(li) {
      var found = li.querySelectorAll("button");
      for (var i = 0; i < found.length; i++) {
        if (found[i].textContent.trim() === "Save for later") {
          return found[i];
        }
      }
      return null;
    }

    // tracked says whether a shipping option is Tracked: a span of its own
    // says so.
    function tracked(label) {
      var spans = label.querySelectorAll("span");
      for (var i = 0; i < spans.length; i++) {
        if (spans[i].textContent.trim() === "Tracked") {
          return true;
        }
      }
      return false;
    }

    // buttons puts Remove seller and Only this seller at the right of each
    // seller's row, Remove on a line of its own above each item's Save for
    // later, and the reminder in each Tracked option, where ManaPool's
    // redraw has not left them already.
    function buttons() {
      MPB.sellers(document).forEach(function (seller) {
        seller.items.forEach(function (li) {
          var save = saveOf(li);
          if (!save || li.querySelector(".ban-item")) {
            return;
          }
          var line = document.createElement("div");
          line.className = "ban-item";
          var remove = document.createElement("button");
          remove.type = "button";
          remove.textContent = "Remove";
          line.appendChild(remove);
          save.parentElement.parentElement.insertBefore(line, save.parentElement);
        });
        if (seller.header.querySelector(".ban-seller")) {
          return;
        }
        var row = document.createElement("div");
        row.className = "ban-seller";
        [["ban-remove", "Remove seller", removeSeller], ["ban-only", "Only this seller", onlySeller]].forEach(function (b) {
          var made = document.createElement("button");
          made.type = "button";
          made.className = b[0];
          made.textContent = b[1];
          made.addEventListener("click", function () {
            b[2](seller);
          });
          row.appendChild(made);
        });
        seller.header.appendChild(row);
      });
      // The option's last cell, its note where ManaPool offers a choice
      // and its price where Tracked is the only option.
      Array.prototype.forEach.call(document.querySelectorAll("label"), function (label) {
        if (label.querySelector(".ban-ship") || !tracked(label)) {
          return;
        }
        var note = document.createElement("span");
        note.className = "ban-ship";
        note.textContent = "picked for 15 or more cards";
        (label.lastElementChild || label).appendChild(note);
      });
    }

    return {
      panel: panel,
      refresh: buttons,
      cancel: function () {
        if (run) {
          stop();
          idle();
          panel.clear();
        }
      },
      leave: function () {
        stop();
        panel.root.remove();
        document.removeEventListener("click", clicked);
        Array.prototype.forEach.call(document.querySelectorAll(".ban-seller, .ban-item, .ban-ship"), function (row) {
          row.remove();
        });
      },
    };
  }

  // cardsPanel is one order's panel, or one package's: Send to BAN and CSV,
  // its cards read from the API on the click. what is "order" or "package".
  function cardsPanel(what, get) {
    var panel = MPB.panel();
    var run = null;
    var got = null;

    // read answers with the order and its lines, asking the API once.
    function read() {
      got = got || get().then(function (o) {
        return { number: o && o.order_number, lines: MPB.orderLines(o) };
      });
      got.catch(function () {
        got = null;
      });
      return got;
    }

    function left(read) {
      var l = read.lines.left;
      var out = [];
      if (l.refunded) {
        out.push(plural(l.refunded, "refunded card", "refunded cards"));
      }
      if (l.away) {
        out.push(plural(l.away, "card", "cards") + " replaced by another order");
      }
      if (l.unnamed) {
        out.push(plural(l.unnamed, "card", "cards") + " ManaPool replaced or refunded without saying which");
      }
      if (l.sealed) {
        out.push(plural(l.sealed, "sealed product", "sealed products"));
      }
      if (l.unreadable) {
        out.push(plural(l.unreadable, "unreadable line", "unreadable lines"));
      }
      return out.length ? "; left out: " + out.join(", ") : "";
    }

    function cards(read) {
      return read.lines.lines.reduce(function (n, l) {
        return n + l.quantity;
      }, 0);
    }

    function failed(token) {
      return function (err) {
        if (run !== token) {
          return;
        }
        run = null;
        panel.busy(false);
        panel.fail(err && err.message ? err.message : String(err));
      };
    }

    function save() {
      if (run) {
        return;
      }
      var token = {};
      run = token;
      panel.clear();
      panel.busy(true);
      read()
        .then(function (r) {
          if (run !== token) {
            return;
          }
          run = null;
          panel.busy(false);
          panel.word(plural(cards(r), "card", "cards"));
          if (!r.lines.lines.length) {
            panel.fail("No cards to save" + left(r));
            return;
          }
          var name = "mp-" + what + "-" + r.number + ".csv";
          MPB.download(MPB.orderCSV(r.lines.lines), name);
          panel.mark("done");
          panel.recap("Saved " + name + left(r));
        })
        .catch(failed(token));
    }

    // send opens mtgban's page with the cards once they are read. A read
    // that outlasts the click leaves them ready for a second one.
    function send() {
      if (run) {
        return;
      }
      var token = {};
      var clicked = Date.now();
      run = token;
      panel.clear();
      panel.busy(true);
      read()
        .then(function (r) {
          if (run !== token) {
            return;
          }
          run = null;
          panel.busy(false);
          panel.word(plural(cards(r), "card", "cards"));
          if (!r.lines.lines.length) {
            panel.fail("No cards to send" + left(r));
            return;
          }
          if (!MPB.mayOpen(clicked)) {
            panel.recap("Ready: press Send to BAN again");
            return;
          }
          try {
            MPB.sendLink({ csv: MPB.orderCSV(r.lines.lines), rows: r.lines.lines.length });
          } catch (err) {
            panel.fail(err.message);
            return;
          }
          panel.mark("done");
          panel.recap("Opened mtgban's upload with " + plural(cards(r), "card", "cards") + left(r));
        })
        .catch(failed(token));
    }

    [["ban-go ban-send", "Send to BAN", send], ["ban-go ban-csv", "CSV", save]].forEach(function (b) {
      var made = document.createElement("button");
      made.type = "button";
      made.className = b[0];
      made.textContent = b[1];
      made.addEventListener("click", b[2]);
      panel.actions.appendChild(made);
    });
    panel.hint("Send this " + what + "'s cards to BAN, or save them as CSV");

    return {
      panel: panel,
      cancel: function () {
        if (run) {
          run = null;
          panel.busy(false);
          panel.clear();
        }
      },
      leave: function () {
        run = null;
        panel.busy(false);
        panel.root.remove();
      },
    };
  }

  // order is an order's panel, by its id.
  function order(id) {
    return cardsPanel("order", function () {
      return MPB.getOrder(id);
    });
  }

  // pack is one package's panel, by its suborder's id: its cards are those
  // the order it is part of lists under it.
  function pack(id) {
    return cardsPanel("package", function () {
      var whole = MPB.orderLinked(document);
      if (!whole) {
        return Promise.reject(new Error("This page does not say which order the package is part of"));
      }
      return MPB.getOrder(whole).then(function (o) {
        return MPB.packageOf(o, id, MPB.packageNumber(document));
      });
    });
  }

  // route is the panel a path gets, or null.
  function route(path) {
    if (/^\/settings\/orders\/?$/.test(path)) {
      return history;
    }
    var id = /^\/settings\/orders\/(suborder\/)?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/?$/.exec(path);
    if (id) {
      return function () {
        return (id[1] ? pack : order)(id[2]);
      };
    }
    return /^\/cart\/?$/.test(path) ? cart : null;
  }

  function follow() {
    var path = location.pathname;
    var wanted = route(path);
    if (shown && (shown.path !== path || !wanted)) {
      shown.leave();
      shown = null;
    }
    if (wanted && !shown) {
      shown = wanted();
      shown.path = path;
    }
    // ManaPool redraws its page as it goes, so the panel is put back if a
    // redraw took it.
    if (shown && !shown.panel.root.isConnected) {
      document.body.appendChild(shown.panel.root);
    }
    if (shown && shown.refresh) {
      shown.refresh();
    }
  }

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && shown && !MPB.keying) {
      shown.cancel();
    }
  });
  follow();
  setInterval(follow, WATCH);
})(globalThis.MPB, globalThis.BAN);
