// Cuts a fixture from a saved Game Nerdz page: only what src/read.js reads,
// the order renumbered into a made-up range, and nothing of the account
// (the shipping address, the order's own line ids, the payment).

globalThis.CUT = (function () {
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

  // img keeps of a saved page's picture the product it shows, as a path.
  function img(tag) {
    var m = /\/products\/(\d+)\//.exec(tag);
    return m ? '<img data-src="/products/' + m[1] + '/1/card.png">' : "<img>";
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

  // invoice cuts an order's invoice to its lines: each one's count, SKU,
  // title and prices, and nothing of the addresses or the payment.
  function invoice(doc) {
    var rows = "";
    doc.querySelectorAll("table.InvoiceTable tr").forEach(function (tr) {
      var cell = function (name) {
        var td = tr.querySelector("td." + name);
        if (!td) {
          return "";
        }
        var own = td.cloneNode(true);
        own.querySelectorAll("div").forEach(function (div) {
          div.remove();
        });
        return esc(text(own));
      };
      if (!tr.querySelector("td.ProductSku")) {
        return;
      }
      rows += '<tr><td class="ProductQuantity">' + cell("ProductQuantity") + '</td><td class="ProductSku">' + cell("ProductSku") +
        '</td><td class="ProductDetails">' + cell("ProductDetails") + '<div class="ProductAttributes"></div></td><td class="ProductCost">' +
        cell("ProductCost") + '</td><td class="ProductTotal">' + cell("ProductTotal") + "</td></tr>\n";
    });
    return '<table class="InvoiceTable">\n<tr><th class="ProductQuantity">Qty</th><th class="ProductSku">Code/SKU</th><th class="ProductDetails">Product Name</th>' +
      '<th class="ProductCost">Price</th><th class="ProductTotal">Total</th></tr>\n' + rows + "</table>\n";
  }

  // list cuts a page of the order list: each order renumbered in turn, its
  // status, the line under its number and its dates, and the pager.
  function list(doc) {
    var entries = "";
    doc.querySelectorAll("section.account-content > .account-list > .account-listItem").forEach(function (entry, n) {
      var details = "";
      entry.querySelectorAll(".account-product-detail").forEach(function (d) {
        details += '<div class="account-product-detail"><h6 class="account-product-detail-heading">' + esc(text(d.querySelector(".account-product-detail-heading"))) +
          "</h6><span>" + esc(text(d.querySelector("span"))) + "</span></div>";
      });
      entries += '<li class="account-listItem"><div class="account-product"><div class="account-product-body">' +
        '<div class="account-orderStatus"><h6 class="account-orderStatus-label">' + esc(text(entry.querySelector(".account-orderStatus-label"))) + "</h6></div>" +
        '<h5 class="account-product-title"><a href="/account.php?action=view_order&amp;order_id=' + id(n) + '">Order #' + id(n) + "</a></h5>" +
        '<p class="account-product-description">' + esc(text(entry.querySelector(".account-product-description"))) + "</p>" +
        '<div class="account-product-details">' + details + "</div></div></div></li>\n";
    });
    var pager = doc.querySelector(".pagination");
    return '<h1 class="page-heading">Orders</h1>\n<div class="account account--fixed"><div class="account-body">\n' +
      '<section class="account-content"><h3 class="account-heading">Orders</h3>\n<ul class="account-list">\n' + entries + "</ul>\n" +
      (pager ? '<div class="pagination"><ul class="pagination-list pagination-list--small">' + pager.querySelector("ul").innerHTML.trim() + "</ul></div>\n" : "") +
      "</section></div></div>\n";
  }

  return { id: id, order: order, invoice: invoice, catalogue: catalogue, list: list, img: img };
})();
