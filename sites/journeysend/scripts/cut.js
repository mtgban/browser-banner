// Cuts a fixture from an order's page on Journey's End Games' account site,
// given as a parsed document, and from the catalogue's answer for its
// products. The order's heading, renumbered, and its two tables stay, with
// the attributes the scripts read; the account's contact, address, payment
// and delivery go, with every picture and style. Plain script, so a page
// can run it as it is.

globalThis.JECUT = (function () {
  "use strict";

  // KEEP are the attributes the scripts read.
  var KEEP = ["role", "aria-labelledby", "aria-hidden", "id", "href"];

  function number(n) {
    return String(100001 + n);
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
    var out = ["<!doctype html>\n<html><head><title>Order</title></head><body>", "<h2>Order #" + number(n) + "</h2>"];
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

  return { number: number, order: order, products: products };
})();
