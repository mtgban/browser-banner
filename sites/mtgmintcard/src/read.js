// Reads MTGMintCard's account pages (SPECIFICATIONS.md, section 2): the
// order history, which lists purchases and buylist sales together, a
// purchase's page and a sale's page. Every one is drawn on the server.

globalThis.MMCB = globalThis.MMCB || {};

(function (MMCB, BAN) {
  "use strict";

  // PACE is the pause before each request after the first.
  MMCB.PACE = 1500;

  var net = BAN.net("MTGMintCard");
  MMCB.fetchPage = net.fetchPage;
  MMCB.after = net.after;
  MMCB.NO_LIST = "MTGMintCard answered with no order history; sign in and try again";
  MMCB.NO_PAGER = "MTGMintCard's order history does not say where its next page is; nothing saved";
  MMCB.NO_ORDER = "MTGMintCard answered with no order; sign in and try again";

  MMCB.PURCHASE = "Purchase";
  MMCB.BUYLIST = "Buylist";

  var PATHS = {
    Purchase: "/account-history-info",
    Buylist: "/buylist-account-history-info",
  };

  MMCB.listURL = function (page) {
    return "/account-order-history?page=" + page;
  };

  // orderURL is where a record of the history is, by its type and number.
  MMCB.orderURL = function (type, id) {
    return PATHS[type] + "?order_id=" + id;
  };

  function text(el) {
    return el ? el.textContent.replace(/\s+/g, " ").trim() : "";
  }

  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  // date reads "Mar 02, 2026" as {year, month, day}, or null.
  MMCB.date = function (s) {
    var m = /^([A-Z][a-z]{2}) (\d{2}), (\d{4})$/.exec(String(s).trim());
    var month = m ? MONTHS.indexOf(m[1]) + 1 : 0;
    if (!month) {
      return null;
    }
    var date = { year: Number(m[3]), month: month, day: Number(m[2]) };
    return date.day >= 1 && date.day <= BAN.daysIn(date.year, month) ? date : null;
  };

  // money reads "$1,234.56", or "-$17.98", in cents, or null for any other
  // shape.
  MMCB.money = function (s) {
    var m = /^(-?)(\$.*)$/.exec(String(s).trim());
    var cents = m ? BAN.cents(m[2]) : null;
    return cents === null ? null : m[1] ? -cents : cents;
  };

  // whole reads a count, "24", or null.
  function whole(s) {
    return /^\d+$/.test(s) ? Number(s) : null;
  }

  // table is the account page's own table, the one headed by first, or null.
  function table(doc, first) {
    var main = doc.querySelector(".col-md-9");
    var all = main ? main.querySelectorAll("table") : [];
    for (var i = 0; i < all.length; i++) {
      var head = all[i].rows[0];
      if (head && text(head.cells[0]) === first) {
        return all[i];
      }
    }
    return null;
  }

  function headings(t) {
    return Array.prototype.map.call(t.rows[0].cells, text).join("|");
  }

  var LIST_HEAD = "Order Date|Type|Record #|Description|Status|Total";

  // readList reads a page of the history, { orders: [{ id, type, date }],
  // unreadable, count }, and refuses a page with no history on it. The
  // history does not say how many records it holds, so count is null.
  MMCB.readList = function (doc) {
    var t = table(doc, "Order Date");
    if (!t || headings(t) !== LIST_HEAD) {
      throw new Error(MMCB.NO_LIST);
    }
    var read = { orders: [], unreadable: 0, count: null };
    Array.prototype.slice.call(t.rows, 1).forEach(function (tr) {
      var c = tr.cells;
      var type = text(c[1]);
      var id = text(c[2]);
      var link = c.length === 6 && c[3].querySelector("a[href]");
      var href = link ? new URL(link.getAttribute("href"), location.href) : null;
      var date = c.length === 6 ? MMCB.date(text(c[0])) : null;
      if (!PATHS.hasOwnProperty(type) || !/^\d+$/.test(id) || !href || href.pathname !== PATHS[type] || href.searchParams.get("order_id") !== id || !date) {
        read.unreadable++;
        return;
      }
      read.orders.push({ id: id, type: type, date: date });
    });
    return read;
  };

  // nextURL is the history's next page after doc, or "" on its last. The
  // page writes the link's name in its title, which its own script moves
  // to data-original-title once it runs. The last page's pager ends in a
  // disabled link in its place; a pager with neither is refused.
  MMCB.nextURL = function (doc) {
    var links = doc.querySelectorAll(".pagination a[href]");
    for (var i = 0; i < links.length; i++) {
      var name = links[i].getAttribute("title") || links[i].getAttribute("data-original-title") || "";
      if (name.trim() === "Next Page") {
        var to = new URL(links[i].getAttribute("href"), location.href);
        return to.pathname + to.search;
      }
    }
    if (doc.querySelector(".pagination") && !doc.querySelector(".pagination > li.disabled:last-child")) {
      throw new Error(MMCB.NO_PAGER);
    }
    return "";
  };

  // record is what a record's page says of itself, by the label each line
  // is headed with: its number, date and status, nothing of the account.
  // A status drops the tracking number the page prints after it.
  function record(doc) {
    var said = {};
    doc.querySelectorAll(".col-md-9 dl").forEach(function (dl) {
      var label = text(dl.querySelector("dt"));
      if (label === "Sales Record" || label === "Order Date" || label === "Date") {
        said[label] = text(dl.querySelector("dd"));
      } else if (label === "Status") {
        said.Status = text(dl.querySelector("dd")).replace(/\s*\[.*$/, "");
      }
    });
    return said;
  }

  // cells is a row's cells' text, the first marked by how many columns it
  // spans.
  function cells(tr) {
    var out = Array.prototype.map.call(tr.cells, text);
    return { span: tr.cells[0] ? tr.cells[0].colSpan || 1 : 1, c: out };
  }

  var ORDER_HEAD = "Product ID|Product Name|Edition|Language|Material|Condition|Unit Price|Qty.|Total";
  var SALE_HEAD = "Product ID|Product Name|Edition|Language|Material|We Offer|Qty.|Condition|Graded Price";
  var PRODUCT = /^P\d+$/;

  // orderIn reads a purchase's page into { number, date, status, lines,
  // totals, why }. A line is { product, title, edition, language, material,
  // condition, unit, quantity, total }, its money in cents; totals are
  // { subtotal, copies, discount, percent, shipping, total, earned }, each
  // present only where the page has it; why says what in the totals did
  // not read, or is "". It refuses a page with no purchase, or another than
  // id when one is given.
  MMCB.orderIn = function (doc, id) {
    var said = record(doc);
    var t = table(doc, "Product ID");
    if (!t || headings(t) !== ORDER_HEAD || !/^\d+$/.test(said["Sales Record"] || "") || (id && said["Sales Record"] !== id)) {
      throw new Error(MMCB.NO_ORDER);
    }
    var order = { number: said["Sales Record"], date: MMCB.date(said["Order Date"] || ""), status: said.Status || "", lines: [], totals: {}, why: "" };
    var t2 = order.totals;
    function wrong(why) {
      order.why = order.why || why;
    }
    Array.prototype.slice.call(t.rows, 1).forEach(function (tr) {
      var r = cells(tr);
      var c = r.c;
      if (PRODUCT.test(c[0]) && c.length === 9) {
        order.lines.push({
          product: c[0].slice(1),
          title: c[1],
          edition: c[2],
          language: c[3],
          material: c[4],
          condition: c[5],
          unit: MMCB.money(c[6]),
          quantity: whole(c[7]),
          total: MMCB.money(c[8]),
        });
      } else if (c.length === 9 && c[6] === "Sub Total") {
        t2.subtotal = MMCB.money(c[8]);
        t2.copies = whole(c[7]);
        if (t2.subtotal === null || t2.copies === null) {
          wrong("Sub Total does not read");
        }
      } else if (r.span === 8 && c.length === 2) {
        var amount = MMCB.money(c[1]);
        var label = c[0];
        if (amount === null) {
          wrong(label + " does not read");
        } else if (label === "Total:") {
          t2.total = amount;
        } else if (label === "Store Credit you earned:") {
          t2.earned = amount;
        } else if (/^Coupon Code .*:$/.test(label) && amount <= 0) {
          var percent = /\b(\d{1,2})% off\b/.exec(label);
          t2.discount = (t2.discount || 0) - amount;
          t2.percent = percent && t2.percent === undefined ? Number(percent[1]) : null;
        } else if (/ \d+ g\(s\):$/.test(label) || /^Local Pickup\b.*:$/.test(label)) {
          t2.shipping = (t2.shipping || 0) + amount;
        } else {
          wrong("a total headed " + label);
        }
      } else if (c.join("")) {
        wrong("a row that does not read");
      }
    });
    return order;
  };

  // saleIn reads a buylist sale's page into { number, date, status, lines,
  // offer, graded, why }. A line is { product, title, edition, language,
  // material, offer, quantity, grades }, grades one { grade, price } per
  // copy as the store graded it; offer and graded are each { subtotal,
  // total, bonus, credit } as the page prints them, in cents. It refuses a
  // page with no sale, or another than id when one is given.
  MMCB.saleIn = function (doc, id) {
    var said = record(doc);
    var t = table(doc, "Product ID");
    if (!t || headings(t) !== SALE_HEAD || !/^\d+$/.test(said["Sales Record"] || "") || (id && said["Sales Record"] !== id)) {
      throw new Error(MMCB.NO_ORDER);
    }
    var sale = { number: said["Sales Record"], date: MMCB.date(said.Date || ""), status: said.Status || "", lines: [], offer: {}, graded: {}, why: "" };
    function wrong(why) {
      sale.why = sale.why || why;
    }
    function both(name, offer, graded) {
      sale.offer[name] = MMCB.money(offer);
      sale.graded[name] = MMCB.money(graded);
      if (sale.offer[name] === null || sale.graded[name] === null) {
        wrong(name + " does not read");
      }
    }
    var line = null;
    Array.prototype.slice.call(t.rows, 1).forEach(function (tr) {
      var r = cells(tr);
      var c = r.c;
      if (PRODUCT.test(c[0]) && c.length === 9) {
        line = {
          product: c[0].slice(1),
          title: c[1],
          edition: c[2],
          language: c[3],
          material: c[4],
          offer: MMCB.money(c[5]),
          quantity: whole(c[6]),
          grades: [{ grade: c[7], price: MMCB.money(c[8]) }],
        };
        sale.lines.push(line);
      } else if (r.span === 7 && c.length === 3 && line) {
        line.grades.push({ grade: c[1], price: MMCB.money(c[2]) });
      } else if (r.span === 4 && c.length === 6 && c[1] === "Sub Total:") {
        both("subtotal", c[2], c[5]);
      } else if (r.span === 4 && c.length === 6 && c[1] === "Total:") {
        both("total", c[2], c[5]);
      } else if (r.span === 5 && c.length === 5 && /^\d+% Store Credit Bonus:$/.test(c[0])) {
        both("bonus", c[1], c[4]);
      } else if (r.span === 5 && c.length === 5 && c[0] === "Total Store Credit:") {
        both("credit", c[1], c[4]);
      } else {
        wrong("a row that does not read");
      }
    });
    return sale;
  };
})(globalThis.MMCB, globalThis.BAN);
