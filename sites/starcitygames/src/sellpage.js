// The panel on Sell Your Cards (SPECIFICATIONS.md, section 7): a range and
// Download CSV on the requests, Send to BAN and CSV on one request.
//
// Sell Your Cards moves between its own pages without loading them, and a
// content script runs only when a page loads. So this runs on every page and
// follows the address: leaving a panel's page takes it away and stops what it
// started.

(function (SCGB, BAN) {
  "use strict";

  // How often the address is looked at.
  var WATCH = 500;
  // The requests the API lists begin on January 24, 2023; older ones are
  // only on the store's archive page.
  var FIRST_YEAR = 2023;
  var RECENT = [30, 90, 120];

  var plural = SCGB.plural;
  var saying = SCGB.saying;

  function button(className, text, click) {
    var made = document.createElement("button");
    made.type = "button";
    made.className = className;
    made.textContent = text;
    made.addEventListener("click", click);
    return made;
  }

  function left(r) {
    var l = r.left;
    var out = [];
    if (l.games) {
      out.push(plural(l.games, "card", "cards") + " of other games");
    }
    if (l.sealed) {
      out.push(plural(l.sealed, "product that is not a single", "products that are not singles"));
    }
    if (l.unreadable) {
      out.push(plural(l.unreadable, "unreadable line", "unreadable lines"));
    }
    if (l.bulk) {
      out.push(plural(l.bulk, "card", "cards") + " sold in bulk, which name no card");
    }
    return out.length ? "; left out: " + out.join(", ") : "";
  }

  // short says what a paid request's cards come to where it is not what was
  // paid: a card the request does not name.
  function short(r) {
    return r.short ? "; the cards come to " + BAN.dollars(r.short.cards) + " of the " + BAN.dollars(r.short.paid) + " paid" : "";
  }

  function cards(r) {
    return r.lines.reduce(function (n, l) {
      return n + l.quantity;
    }, 0);
  }

  // history is the requests' panel: each request in range opened in turn,
  // PACE apart, for what was offered and paid.
  function history() {
    var panel = SCGB.panel();
    var run = null;
    var picker = BAN.rangeSelect(RECENT, FIRST_YEAR);
    panel.actions.appendChild(picker);

    function stop() {
      if (run) {
        run = null;
        panel.busy(false);
      }
    }

    function open(token, wanted) {
      var rows = [];
      var unreadable = 0;

      function next(i) {
        if (i === wanted.length) {
          return Promise.resolve({ rows: rows, unreadable: unreadable });
        }
        panel.word("request " + (i + 1) + "/" + wanted.length);
        return (i ? SCGB.after(SCGB.PACE) : Promise.resolve())
          .then(function () {
            return run === token ? SCGB.getRequest(wanted[i].entry.id) : null;
          })
          .then(function (data) {
            if (run !== token) {
              return null;
            }
            var row = SCGB.requestRow(wanted[i].entry, wanted[i].date, data);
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

    function save() {
      if (run) {
        return;
      }
      var token = {};
      run = token;
      var c = BAN.rangeOf(picker);
      var today = BAN.today();
      var since = c.days ? BAN.daysBefore(today, c.days) : null;
      var unlisted = 0;
      panel.clear();
      panel.word("reading");
      panel.busy(true);
      SCGB.listRequests()
        .then(function (entries) {
          if (run !== token) {
            return null;
          }
          var wanted = [];
          entries.forEach(function (entry) {
            var date = entry && /^\d+$/.test(String(entry.id)) ? SCGB.sellDate(entry.request_placed) : null;
            if (!date) {
              unlisted++;
            } else if (BAN.inRange(date, c, since)) {
              wanted.push({ entry: entry, date: date });
            }
          });
          if (unlisted && unlisted === entries.length) {
            throw new Error("Nothing saved: " + plural(unlisted, "request", "requests") + " could not be read");
          }
          return open(token, wanted);
        })
        .then(function (done) {
          if (run !== token || !done) {
            return;
          }
          stop();
          panel.mark("done");
          var n = unlisted + done.unreadable;
          var out = n ? "; " + plural(n, "request", "requests") + " unreadable, left out" : "";
          if (!done.rows.length) {
            panel.word(done.unreadable ? n + " unreadable" : "no requests");
            if (done.unreadable) {
              panel.fail("Nothing saved: " + plural(n, "request", "requests") + " could not be read");
            } else {
              panel.recap("No requests in that range" + out);
            }
            return;
          }
          var name = BAN.rangeFile("scg-sales", c, today);
          SCGB.download(SCGB.requestsCSV(done.rows), name);
          panel.word(plural(done.rows.length, "request", "requests"));
          panel.recap("Saved " + name + ": " + plural(done.rows.length, "request", "requests") + out);
        })
        .catch(function (err) {
          if (run !== token) {
            return;
          }
          stop();
          panel.word("");
          panel.fail(saying(err));
        });
    }

    panel.actions.appendChild(button("ban-go", "Download CSV", save));
    panel.hint("Save your sell requests as CSV, one line per request; each request is opened for what was offered and paid");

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

  // request is one request's panel: Send to BAN and CSV, its cards read on
  // the click.
  function request(id) {
    var panel = SCGB.panel();
    var run = null;
    var waiting = false;
    // Whether the send that waits has its cards, and so wants only its tab.
    var held = false;

    // read answers with the request's lines, or null having said why there
    // is nothing to act on. A read that fails rejects.
    function read(what, token) {
      return SCGB.getRequest(id).then(function (data) {
        if (run !== token) {
          return null;
        }
        var r = SCGB.requestLines(data);
        r.short = SCGB.requestShort(data);
        if (!r.lines.length) {
          panel.fail("No cards to " + what + left(r) + short(r));
          return null;
        }
        return r;
      });
    }

    // save answers while a send waits for its tab too: that tab has no
    // deadline, and the send goes on without the panel.
    function save() {
      if (run && !held) {
        return;
      }
      var token = {};
      run = token;
      waiting = false;
      held = false;
      panel.clear();
      panel.word("reading");
      panel.busy(true);
      read("save", token)
        .then(function (r) {
          if (run !== token) {
            return;
          }
          run = null;
          panel.busy(false);
          panel.word(r ? plural(cards(r), "card", "cards") : "");
          if (!r) {
            return;
          }
          var name = "scg-sale-" + id + ".csv";
          SCGB.download(SCGB.orderCSV(r.lines), name);
          panel.mark("done");
          panel.recap("Saved " + name + left(r) + short(r));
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

    // send opens mtgban's tab on the click, then reads the request; another
    // send closes that tab and opens its own.
    function send() {
      var token = {};
      run = token;
      waiting = true;
      held = false;
      panel.clear();
      panel.word("");
      panel.recap("Waiting for mtgban's upload page to take the request");
      var got = null;
      var rows = read("send", token).then(function (r) {
        got = r;
        if (run === token) {
          held = !!r;
        }
        return r ? { csv: SCGB.orderCSV(r.lines), rows: r.lines.length } : null;
      });
      SCGB.handOff(rows, function (said) {
        if (run !== token) {
          return;
        }
        run = null;
        waiting = false;
        held = false;
        if (said === SCGB.REPLACED || said === null) {
          return;
        }
        if (said) {
          panel.fail(said);
          return;
        }
        panel.word(plural(cards(got), "card", "cards"));
        panel.mark("done");
        panel.recap("Sent " + plural(cards(got), "card", "cards") + " to BAN" + left(got) + short(got));
      });
    }

    panel.actions.appendChild(button("ban-go ban-send", "Send to BAN", send));
    panel.actions.appendChild(button("ban-go ban-csv", "CSV", save));
    panel.hint("Send this request's cards to BAN, or save them as CSV");

    return {
      panel: panel,
      cancel: function () {
        SCGB.cancelSend();
        held = false;
        if (run && !waiting) {
          run = null;
          panel.busy(false);
          panel.word("");
          panel.clear();
        } else if (waiting) {
          run = null;
          waiting = false;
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

  var shown = null;

  // route is the panel a path gets, or null.
  function route(path) {
    if (/^\/requests\/?$/.test(path)) {
      return history;
    }
    var id = /^\/requests\/(\d+)\/?$/.exec(path);
    return id
      ? function () {
          return request(id[1]);
        }
      : null;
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
    // The page is drawn by its own script, which can take the panel with a
    // redraw; it is put back.
    if (shown && !shown.panel.root.isConnected) {
      document.body.appendChild(shown.panel.root);
    }
  }

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && shown) {
      shown.cancel();
    }
  });
  follow();
  setInterval(follow, WATCH);
})(globalThis.SCGB, globalThis.BAN);
