// Cuts a fixture from a saved Game Nerdz page: only what src/read.js reads,
// the order renumbered into a made-up range, and nothing of the account
// (the shipping address, the order's own line ids, the payment).

globalThis.GNCUT = (function () {
  "use strict";

  // id is the made-up number of the nth order cut, from 0.
  function id(n) {
    return String(1000001 + n);
  }

  function text(el) {
    return el ? el.textContent.replace(/\s+/g, " ").trim() : "";
  }

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  // product is the product id a line's picture carries, or "".
  function product(entry) {
    var img = entry.querySelector("img");
    var attrs = ["src", "data-src", "srcset", "data-srcset"];
    for (var i = 0; img && i < attrs.length; i++) {
      var m = /\/products\/(\d+)\//.exec(img.getAttribute(attrs[i]) || "");
      if (m) {
        return m[1];
      }
    }
    return "";
  }

  function pairs(dl, keep) {
    var out = "";
    var keys = dl ? dl.querySelectorAll("dt") : [];
    for (var i = 0; i < keys.length; i++) {
      var label = text(keys[i]);
      if (keep && keep.indexOf(label) < 0) {
        continue;
      }
      out += '<dt class="' + esc(keys[i].className) + '">' + esc(label) + '</dt><dd class="' + esc(keys[i].nextElementSibling.className) + '">' + esc(text(keys[i].nextElementSibling)) + "</dd>\n";
    }
    return out;
  }

  // order cuts an order's page as the nth order.
  function order(doc, n) {
    var lines = "";
    doc.querySelectorAll(".account-content .account-list > .account-listItem").forEach(function (entry) {
      var p = product(entry);
      lines += '<li class="account-listItem"><div class="account-product account-product--alignMiddle">' +
        '<figure class="account-product-figure">' + (p ? '<img src="/products/' + p + '/1/card.png" alt="">' : "") + "</figure>" +
        '<div class="account-product-body"><span class="account-product-price">' + esc(text(entry.querySelector(".account-product-price"))) + "</span>" +
        '<h5 class="account-product-title">' + esc(text(entry.querySelector(".account-product-title"))) + "</h5></div></div></li>\n";
    });
    return '<h2 class="page-heading title">Order #' + id(n) + "</h2>\n" +
      '<div class="account"><div class="account-body"><div class="account-content account-content--fixedSmall">\n' +
      '<h3 class="account-heading">Order Contents</h3>\n<ul class="account-list">\n' + lines + "</ul>\n" +
      '<dl class="account-orderTotal">\n' + pairs(doc.querySelector("dl.account-orderTotal")) + "</dl>\n</div>\n" +
      '<aside class="account-sidebar"><section class="account-sidebar-block"><h3 class="account-heading">Order Details</h3>\n' +
      '<dl class="definitionList">\n' + pairs(doc.querySelector(".account-sidebar dl"), ["Order status:", "Order date:", "Order total:"]) + "</dl>\n" +
      "</section></aside>\n</div></div>\n";
  }

  // catalogue cuts the catalogue's answers to what src/catalogue.js reads:
  // each product's id, SKU, card name and TCGplayer id.
  function catalogue(answers) {
    var products = [];
    answers.forEach(function (a) {
      (a.products || []).forEach(function (p) {
        var data = p.product_data || {};
        products.push({ product_id: p.product_id, sku: p.sku, product_data: { name: data.name, tcgplayer_productId: data.tcgplayer_productId } });
      });
    });
    return JSON.stringify({ products: products }, null, 1) + "\n";
  }

  return { id: id, order: order, catalogue: catalogue };
})();
