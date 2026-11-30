// Cuts a fixture from a page of Journey's End Games' account site, given as
// a parsed document: an order, with the catalogue's answer for its
// products, or the order list. An order keeps its heading, renumbered, its
// date line and fulfillment status, and its two tables, with the attributes
// the scripts read; the list keeps each order's link, renumbered, status
// and total. The account's contact, address, payment and delivery go, with
// every picture and style. Plain script, so a page can run it as it is.

globalThis.JECUT = (function () {
  "use strict";

  // KEEP are the attributes the scripts read.
  var KEEP = ["role", "aria-labelledby", "aria-hidden", "id", "href"];

  function number(n) {
    return String(100001 + n);
  }

  // id is the made-up id of the n-th order, in its page's address.
  function id(n) {
    return String(9000000000001 + n);
  }

  var DATED = /^.+? (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{1,2}(, \d{4})?$/;

  function text(el) {
    return el.textContent.replace(/\s+/g, " ").trim();
  }

  // dated is the order's date line and fulfillment status, as plain markup.
  function dated(doc) {
    var heading = [].filter.call(doc.querySelectorAll("h1, h2"), function (h) {
      return /^Order #\d+$/.test(text(h));
    })[0];
    var out = [];
    var line = [].filter.call(doc.querySelectorAll("span, p"), function (e) {
      return !e.children.length && heading && heading.compareDocumentPosition(e) & 4 && DATED.test(text(e));
    })[0];
    if (line) {
      out.push("<span>" + text(line) + "</span>");
    }
    [].forEach.call(doc.querySelectorAll("h2"), function (h) {
      if (/^Fulfillment status: /.test(text(h))) {
        out.push("<h2>" + text(h) + "</h2>");
      }
    });
    return out;
  }

  // strip keeps only what KEEP names, and a product link without its query.
  function strip(node) {
    node.querySelectorAll("img, svg, picture, use").forEach(function (gone) {
      gone.remove();
    });
    [node].concat([].slice.call(node.querySelectorAll("*"))).forEach(function (el) {
      [].slice.call(el.attributes).forEach(function (a) {
        if (KEEP.indexOf(a.name) < 0) {
          el.removeAttribute(a.name);
        }
      });
      if (el.hasAttribute("href")) {
        el.setAttribute("href", el.getAttribute("href").replace(/[?#].*$/, ""));
      }
    });
    return node;
  }

  function tidy(html) {
    return html.replace(/>\s+</g, "><").replace(/></g, ">\n<");
  }

  // table is the table a heading names, with that heading.
  function table(doc, heading) {
    var all = doc.querySelectorAll('[role="table"][aria-labelledby]');
    for (var i = 0; i < all.length; i++) {
      var named = doc.getElementById(all[i].getAttribute("aria-labelledby"));
      if (named && named.textContent.replace(/\s+/g, " ").trim() === heading) {
        return [named, all[i]];
      }
    }
    throw new Error("no table headed " + heading);
  }

  // order is the fixture: the n-th order's heading and its tables.
  function order(doc, n) {
    var out = ["<!doctype html>\n<html><head><title>Order</title></head><body>", "<h1>Order #" + number(n) + "</h1>"].concat(dated(doc));
    ["Order items", "Order totals"].forEach(function (heading) {
      table(doc, heading).forEach(function (node) {
        out.push(strip(node.cloneNode(true)).outerHTML);
      });
    });
    out.push("</body></html>\n");
    return tidy(out.join("\n"));
  }

  // products keeps what the scripts read of the catalogue's answer: each
  // product's handle, type and tags, the account having none of it.
  function products(answer) {
    var data = {};
    Object.keys(answer.data).forEach(function (key) {
      var p = answer.data[key];
      data[key] = p && { handle: p.handle, productType: p.productType, tags: p.tags };
    });
    return JSON.stringify({ data: data }, null, 1) + "\n";
  }

  // list is the order list: each order's link, its status and its total,
  // numbers the made-up ones of the orders given as { real number: n }.
  function list(doc, numbers) {
    var out = ["<!doctype html>\n<html><head><title>Orders</title></head><body>", "<h1>Orders</h1>"];
    [].forEach.call(doc.querySelectorAll('a[href^="/orders/"]'), function (a) {
      var real = /^#(\d+)$/.exec(text(a));
      if (!real || !(real[1] in numbers)) {
        return;
      }
      var n = numbers[real[1]];
      var label = (a.getAttribute("aria-label") || "").replace(/#\d+/, "#" + number(n));
      var status = label.split(", ")[1] || "";
      var total = label.split(", ")[2] || "";
      out.push("<div><h2>Order #" + number(n) + "</h2><span>" + status + '</span><a href="/orders/' + id(n) + '" aria-label="' + label + '">#' + number(n) + "</a><span>" + total + "</span></div>");
    });
    out.push("</body></html>\n");
    return out.join("\n");
  }

  return { number: number, id: id, order: order, products: products, list: list };
})();
