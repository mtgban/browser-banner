// The account page's panel (SPECIFICATIONS.md, sections 4 and 6): a range
// and Download CSV for the order history, and on each order the account page
// draws, Send to BAN and CSV for its cards. Both read the order list as the
// server sends it, a page at a time, PACE apart, newest first.

globalThis.G4B = globalThis.G4B || {};

(function (G4B, BAN) {
  "use strict";

  // FIRST_YEAR is the oldest year offered: Shopify, which the store runs on,
  // opened in 2006, so no order on it is older.
  var FIRST_YEAR = 2006;
  var RECENT = [30, 90, 120];

  G4B.REPEATED = "401 Games' order list repeated an order; nothing saved";
  G4B.NOT_NEWEST = "401 Games' order list is not newest first; nothing saved";

  var plural = G4B.plural;

  function day(date) {
    return date.year * 10000 + date.month * 100 + date.day;
  }

  // walkList reads the order list from its first page, PACE before each page
  // after it, and hands each order to take(order), which answers true to
  // stop. A page with no order ends the list. It answers with { unreadable }
  // or null once alive() is false; read(n) hears each page asked for.
  G4B.walkList = function (take, alive, read) {
    var seen = Object.create(null);
    var last = null;
    var unreadable = 0;

    function page(n) {
      return (n > 1 ? G4B.after(G4B.PACE) : Promise.resolve())
        .then(function () {
          if (!alive()) {
            return null;
          }
          read(n);
          return G4B.getPage(n);
        })
        .then(function (doc) {
          if (!doc || !alive()) {
            return null;
          }
          var got = G4B.listIn(doc);
          unreadable += got.unreadable;
          if (!got.orders.length && !got.unreadable) {
            return { unreadable: unreadable };
          }
          for (var i = 0; i < got.orders.length; i++) {
            var order = got.orders[i];
            if (seen[order.number]) {
              throw new Error(G4B.REPEATED);
            }
            seen[order.number] = true;
            if (last && day(order.date) > day(last)) {
              throw new Error(G4B.NOT_NEWEST);
            }
            last = order.date;
            if (take(order)) {
              return { unreadable: unreadable };
            }
          }
          return page(n + 1);
        });
    }

    return page(1);
  };

  G4B.accountPanel = function () {
    var panel = G4B.panel();
    var actions = G4B.cardActions(panel);
    var picker = BAN.rangeSelect(RECENT, FIRST_YEAR);
    var walking = null;

    function stopped(token, err) {
      if (walking !== token) {
        return;
      }
      walking = null;
      panel.busy(false);
      panel.word("");
      panel.fail(G4B.saying(err));
    }

    // history saves the orders in range, one line each.
    function history() {
      if (walking || actions.running()) {
        return;
      }
      var token = {};
      walking = token;
      panel.clear();
      panel.busy(true);
      var c = BAN.rangeOf(picker);
      var today = BAN.today();
      var since = c.days ? BAN.daysBefore(today, c.days) : null;
      var rows = [];
      var unread = 0;
      G4B.walkList(function (order) {
        if (BAN.before(order.date, c, since)) {
          return true;
        }
        if (BAN.inRange(order.date, c, since)) {
          var row = G4B.historyRow(order);
          if (row) {
            rows.push(row);
          } else {
            unread++;
          }
        }
        return false;
      }, function () {
        return walking === token;
      }, function (n) {
        panel.word("page " + n);
      })
        .then(function (w) {
          if (!w || walking !== token) {
            return;
          }
          var name = BAN.rangeFile("401games-orders", c, today);
          var csv = rows.length ? G4B.historyCSV(rows) : "";
          walking = null;
          panel.busy(false);
          var missed = unread + w.unreadable;
          if (!rows.length) {
            if (missed) {
              panel.word(plural(missed, "unreadable", "unreadable"));
              panel.fail("Nothing saved: " + plural(missed, "order", "orders") + " could not be read");
              return;
            }
            panel.word("no orders");
            panel.mark("done");
            panel.recap("No orders in that range");
            return;
          }
          G4B.download(csv, name);
          panel.word(plural(rows.length, "order", "orders"));
          panel.mark("done");
          panel.recap("Saved " + name + ": " + plural(rows.length, "order", "orders") +
            (missed ? "; " + plural(missed, "order", "orders") + " unreadable, left out" : ""));
        })
        .catch(function (err) {
          stopped(token, err);
        });
    }

    // orderOf is what an order's Send to BAN and CSV read: the order of that
    // number on the list, read whole, its products and the day's rate.
    function orderOf(number) {
      return {
        what: "order",
        none: "No Magic singles in this order",
        file: function () {
          return "401games-order-" + number + ".csv";
        },
        read: function (alive) {
          var found = null;
          var products = null;
          return G4B.walkList(function (order) {
            if (order.number === number) {
              found = order;
              return true;
            }
            return false;
          }, alive, function () {})
            .then(function (w) {
              if (!w) {
                return null;
              }
              if (!found) {
                throw new Error("The order list does not hold " + number);
              }
              if (!G4B.whole(found)) {
                throw new Error(G4B.SHORT);
              }
              return G4B.products(found.lines.map(function (l) {
                return l.handle;
              }), alive);
            })
            .then(function (got) {
              products = got;
              return products && alive() ? G4B.fetchRate() : null;
            })
            .then(function (rate) {
              return products && alive() ? G4B.cardLines(found.lines, products, rate) : null;
            });
        },
      };
    }

    // numberOf is the number of the order a card is, or "".
    function numberOf(card) {
      var number = card ? card.querySelector(".flits-order-number") : null;
      var said = number ? number.textContent.trim() : "";
      return /^401-\d+$/.test(said) ? said : "";
    }

    // refresh gives each order the account page has drawn its Send to BAN
    // and CSV, in the order's own row of buttons, as the store's own. The
    // page keeps copies of its cards to draw from, which are passed over.
    function refresh() {
      document.querySelectorAll(".flits-order-card").forEach(function (card) {
        var group = card.querySelector(".flits-order-button-grp");
        if (card.classList.contains("flits-skeleton-order-card") || card.closest(".flits-hidden-divs") || !group || !numberOf(card) || group.querySelector(".ban-order")) {
          return;
        }
        group.appendChild(G4B.control("flits-button flits-secondary-btn flits-mx-15 flits-my-10 ban-order ban-order-send", "Send to BAN", function () {}));
        group.appendChild(G4B.control("flits-button flits-secondary-btn flits-mx-15 flits-my-10 ban-order ban-order-csv", "CSV", function () {}));
      });
    }

    // One listener hears every order's buttons, so a card the page copies,
    // buttons and all, still works; the click stops here, so the page does
    // not take it for one on the card.
    document.addEventListener("click", function (event) {
      var button = event.target && event.target.closest ? event.target.closest(".ban-order") : null;
      if (!button) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      var number = numberOf(button.closest(".flits-order-card"));
      if (!number || walking) {
        return;
      }
      (button.classList.contains("ban-order-send") ? actions.send : actions.save)(orderOf(number));
    }, true);

    panel.actions.appendChild(picker);
    panel.actions.appendChild(G4B.control("ban-go", "Download CSV", history));
    panel.hint("Save your orders as CSV, one line per order; each order's own Send to BAN and CSV give its cards");

    return {
      panel: panel,
      refresh: refresh,
      cancel: function () {
        if (walking) {
          walking = null;
          panel.busy(false);
          panel.word("");
          panel.clear();
        }
        actions.cancel();
      },
    };
  };
})(globalThis.G4B, globalThis.BAN);
