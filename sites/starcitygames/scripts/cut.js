// Cuts a fixture from one of Star City Games' pages: the order list, given
// as a parsed document, or an order, given as its page's text. The list
// keeps its markup with made-up order numbers and dates, and no pictures.
// An order keeps what the scripts read and nothing else of what the page
// boots with: its items, totals and status, renumbered, with the coupon's
// code replaced. Every address, name, token and comment goes. Plain script,
// so a page can run it as it is.

globalThis.CUT = (function () {
  "use strict";

  // The made-up dates, newest first, as Star City Games prints them.
  var DATES = [
    "Nov 19th 2026", "Nov 2nd 2026", "Oct 23rd 2026", "Aug 2nd 2026", "Jul 20th 2026",
    "Jan 1st 2026", "Dec 31st 2025", "May 20th 2025", "Feb 11th 2024", "Mar 12th 2023",
  ];

  function id(n) {
    return String(1000001 + n);
  }

  // list keeps the list, every order renumbered and redated.
  function list(doc) {
    var inner = doc.querySelector(".account-inner");
    inner.querySelectorAll("script, .order-image").forEach(function (e) {
      e.remove();
    });
    inner.querySelectorAll(".orders-list > .account-listItem").forEach(function (entry, i) {
      entry.querySelectorAll("a[href]").forEach(function (a) {
        a.setAttribute("href", a.getAttribute("href").replace(/order_id=\d+/, "order_id=" + id(i)));
      });
      entry.querySelector(".order-title a").textContent = "Order #" + id(i);
      entry.querySelector(".order-description").textContent = i + 1 + " products totaling $0.00";
      entry.querySelector(".order-date p").textContent = DATES[i];
      entry.querySelector(".order-update p").textContent = DATES[i];
    });
    return inner.outerHTML.replace(/\n\s*\n+/g, "\n") + "\n";
  }

  // order keeps, as order n, what the scripts read of the order its page's
  // text boots with.
  function order(text, n) {
    var boot = /stencilBootstrap\("account_order", ("(?:[^"\\]|\\.)*")/.exec(text);
    var from = JSON.parse(JSON.parse(boot[1])).order;
    var out = {
      id: 1000001 + n,
      status: from.status,
      status_text: from.status_text,
      date: DATES[n],
      payment_method: from.payment_method,
      total: from.total,
      total_rows: from.total_rows.map(function (r) {
        return { label: r.label.replace(/\(.*\)/, "(EXAMPLE)"), value: r.value };
      }),
      items: from.items.map(function (it, i) {
        return {
          order_product_id: String(2000001 + n * 100 + i),
          quantity: it.quantity,
          name: it.name,
          sku: it.sku,
          refunded: it.refunded,
          refunded_qty: it.refunded_qty,
          price: it.price,
          total: it.total,
          options: it.options,
          type: it.type,
          image: { alt: it.image.alt },
        };
      }),
    };
    return '<h2 class="page-heading">Order #' + out.id + "</h2>\n<script>\n            function onThemeBundleMain() {\n" +
      '                window.stencilBootstrap("account_order", ' + JSON.stringify(JSON.stringify({ pageType: "account_order", order: out })) + ").load();\n" +
      "            }\n</script>\n";
  }

  return { id: id, list: list, order: order };
})();
