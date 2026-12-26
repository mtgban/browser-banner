// An order's page and the store's catalogue (SPECIFICATIONS.md, sections 2
// and 3): the order's lines as the account page draws them, and each line's
// product as the storefront's API lists it.

globalThis.JEB = globalThis.JEB || {};

(function (JEB, BAN) {
  "use strict";

  var net = BAN.net("Journey's End Games");
  JEB.after = net.after;

  // STOREFRONT is the shop's Storefront API, which answers any origin with
  // no token; the account pages' own policy lets them ask it.
  JEB.STOREFRONT = "https://journey-s-end-cafe.myshopify.com/api/2026-07/graphql.json";

  // BATCH is how many products one query asks for.
  JEB.BATCH = 50;

  // MORE_WAIT bounds how long one "Show more" has to draw its lines, and
  // PACE how often the page is looked at meanwhile.
  JEB.MORE_WAIT = 10000;
  JEB.PACE = 200;

  JEB.NO_ORDER = "No order on this page yet; wait for it to load and try again";
  JEB.SHORT = function (read, said) {
    return "The page shows " + read + " of the order's " + said + " items; reload it and try again";
  };
  JEB.UNEVEN = "The order's lines do not come to its subtotal; nothing was read";
  JEB.NO_CATALOGUE = "Journey's End Games' catalogue did not answer; try again";

  function clean(text) {
    return String(text || "").replace(/\u200d/g, "").replace(/\s+/g, " ").trim();
  }
  JEB.clean = clean;

  // table is the table a heading names, by the heading's words.
  function table(doc, heading) {
    var all = doc.querySelectorAll('[role="table"][aria-labelledby]');
    for (var i = 0; i < all.length; i++) {
      var named = doc.getElementById(all[i].getAttribute("aria-labelledby"));
      if (named && clean(named.textContent) === heading) {
        return all[i];
      }
    }
    return null;
  }
  JEB.table = table;

  // button is the enabled button reading words, or null.
  JEB.button = function (doc, words) {
    var buttons = doc.querySelectorAll("button");
    for (var i = 0; i < buttons.length; i++) {
      if (clean(buttons[i].textContent) === words && !buttons[i].disabled) {
        return buttons[i];
      }
    }
    return null;
  };

  function more(doc) {
    return JEB.button(doc, "Show more");
  }

  // lineRows is a table's rows, without the row of column headers: it has
  // no cells.
  function lineRows(items) {
    return [].filter.call(items.querySelectorAll('[role="row"]'), function (row) {
      return row.querySelector('[role="cell"]');
    });
  }

  function lineCount(doc) {
    var items = table(doc, "Order items");
    return items ? lineRows(items).length : 0;
  }

  // allLoaded says whether the page already shows every line.
  JEB.allLoaded = function (doc) {
    return !more(doc);
  };

  // expand presses "Show more" until the page draws every line, and answers
  // once it has, or throws where a press draws nothing in MORE_WAIT. alive()
  // false stops it, answering false. progress(n), if given, is called after
  // each press with the number of lines loaded so far.
  JEB.expand = function (doc, alive, progress) {
    function press() {
      if (!alive()) {
        return Promise.resolve(false);
      }
      var button = more(doc);
      if (!button) {
        return Promise.resolve(true);
      }
      var before = lineCount(doc);
      var waited = 0;
      button.click();
      function look() {
        if (!alive()) {
          return false;
        }
        if (lineCount(doc) > before) {
          if (progress) {
            progress(lineCount(doc));
          }
          return press();
        }
        if (waited >= JEB.MORE_WAIT) {
          throw new Error("The order's other lines did not load; reload the page and try again");
        }
        waited += JEB.PACE;
        return JEB.after(JEB.PACE).then(look);
      }
      return JEB.after(JEB.PACE).then(look);
    }
    return press();
  };

  // number is the order's own, "123970", from its heading.
  function number(doc) {
    var heads = doc.querySelectorAll("h1, h2");
    for (var i = 0; i < heads.length; i++) {
      var m = /^Order #(\d+)$/.exec(clean(heads[i].textContent));
      if (m) {
        return m[1];
      }
    }
    return "";
  }
  JEB.number = number;


  // handle is a product link's last path segment, or "" for a line with no
  // link: a product the shop has no page for.
  function handle(link) {
    var m = /\/products\/([^/?#]+)/.exec((link && link.getAttribute("href")) || "");
    return m ? decodeURIComponent(m[1]) : "";
  }

  // line reads one row of the order's items into { title, handle, quantity,
  // each, total, paid }: each is a copy's price, null where the page does
  // not give it; total what the row came to before discounts, paid after.
  function line(row) {
    var cells = row.querySelectorAll('[role="cell"]');
    var link = row.querySelector('a[href*="/products/"]');
    if (cells.length !== 3) {
      return null;
    }
    var q = /^Quantity ?(\d+)$/.exec(clean(cells[0].textContent));
    var name = cells[1].querySelector("span");
    var prices = clean(cells[2].textContent).match(/\$[\d,]+\.\d{2}/g) || [];
    var struck = cells[2].querySelector("s");
    var total = BAN.cents(struck ? clean(struck.textContent) : prices[0]);
    var paid = BAN.cents(prices[prices.length - 1]);
    var ea = /^(\$[\d,]+\.\d{2})\/ea$/;
    var each = null;
    var smalls = cells[1].querySelectorAll("small");
    for (var i = 0; i < smalls.length; i++) {
      var m = ea.exec(clean(smalls[i].textContent));
      if (m) {
        each = BAN.cents(m[1]);
      }
    }
    var quantity = q ? Number(q[1]) : null;
    if (each === null && quantity === 1) {
      each = total;
    }
    return {
      title: name ? clean(name.textContent) : "",
      handle: handle(link),
      quantity: quantity,
      each: each,
      total: total,
      paid: paid,
    };
  }

  // orderIn reads the order drawn on doc into { number, lines, unreadable,
  // short }, having checked the lines against the subtotal: as many items,
  // and the same amount, so a list not wholly drawn is refused. Where a line
  // does not read, the others may come to less, and short is then { lines,
  // subtotal } in cents, or null.
  JEB.orderIn = function (doc) {
    var items = table(doc, "Order items");
    var totals = table(doc, "Order totals");
    if (!items || !totals) {
      throw new Error(JEB.NO_ORDER);
    }
    var lines = [];
    var unreadable = 0;
    // copies counts every row whose count reads, kept or not, so a row
    // priced "Free" still holds the rest to the subtotal's items.
    var copies = 0;
    var uncounted = false;
    var rows = lineRows(items);
    for (var i = 0; i < rows.length; i++) {
      var got = line(rows[i]);
      if (got && got.quantity) {
        copies += got.quantity;
      } else {
        uncounted = true;
      }
      if (got && got.quantity && got.title && got.total !== null && got.paid !== null) {
        lines.push(got);
      } else {
        unreadable++;
      }
    }
    var said = null;
    var subtotal = null;
    var heads = totals.querySelectorAll('[role="rowheader"]');
    for (var j = 0; j < heads.length; j++) {
      var m = /^Subtotal · (\d+) items?$/.exec(clean(heads[j].textContent));
      var cell = heads[j].parentNode.querySelector('[role="cell"]');
      if (m && cell) {
        said = Number(m[1]);
        subtotal = BAN.cents(clean(cell.textContent));
      }
    }
    var sum = lines.reduce(function (n, l) {
      return n + l.paid;
    }, 0);
    if (said === null || subtotal === null) {
      throw new Error(JEB.NO_ORDER);
    }
    if (!uncounted && copies !== said) {
      throw new Error(JEB.SHORT(copies, said));
    }
    if (unreadable ? sum > subtotal : sum !== subtotal) {
      throw new Error(JEB.UNEVEN);
    }
    return {
      number: number(doc),
      lines: lines,
      unreadable: unreadable,
      short: sum < subtotal ? { lines: sum, subtotal: subtotal } : null,
    };
  };

  // TID is the tag that carries a product's TCGplayer id.
  var TID = /^Link Product Tid: (\d+)$/;

  // products asks the catalogue for each handle, BATCH at a time, and
  // answers with { handle: { type, tid } }, a handle it does not list left
  // out. alive() false stops it, answering null.
  JEB.products = function (handles, alive) {
    var wanted = handles.filter(function (h, i) {
      return h && handles.indexOf(h) === i;
    });
    var found = Object.create(null);

    function ask(from) {
      if (!alive()) {
        return Promise.resolve(null);
      }
      if (from >= wanted.length) {
        return Promise.resolve(found);
      }
      var batch = wanted.slice(from, from + JEB.BATCH);
      var query = "{" + batch.map(function (h, i) {
        return "p" + i + ": product(handle: " + JSON.stringify(h) + ") { handle productType tags }";
      }).join(" ") + "}";
      return fetch(JEB.STOREFRONT, {
        method: "POST",
        credentials: "omit",
        signal: net.deadline(),
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query: query }),
      })
        .then(function (response) {
          if (!response.ok) {
            throw new Error(JEB.NO_CATALOGUE);
          }
          return response.json();
        })
        .then(function (body) {
          if (!body || !body.data || body.errors) {
            throw new Error(JEB.NO_CATALOGUE);
          }
          batch.forEach(function (h, i) {
            var p = body.data["p" + i];
            if (!p) {
              return;
            }
            var tid = "";
            (p.tags || []).forEach(function (tag) {
              var m = TID.exec(tag);
              if (m) {
                tid = m[1];
              }
            });
            found[h] = { type: p.productType || "", tid: tid };
          });
          return ask(from + JEB.BATCH);
        })
        .catch(net.timedOut);
    }

    return ask(0);
  };
})(globalThis.JEB, globalThis.BAN);
