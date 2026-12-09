// Cuts a fixture from a saved 401 Games answer: only what src/ reads. An
// order list page keeps each order's date, labels, lines and amounts, the
// order renumbered into a made-up range, and nothing of the account (the
// addresses, the store's own order and customer ids, the tracking link). A
// product keeps its title, type, tags of an id or a language, and variants;
// the cart, its currency and lines.

globalThis.CUT = (function () {
  "use strict";

  // number is the made-up number of the nth order cut, from 0.
  function number(n) {
    return "401-" + (1000001 + n);
  }

  function text(el) {
    return el ? el.textContent.replace(/\s+/g, " ").trim() : "";
  }

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function label(key, value) {
    return '<div><span class="flits-order-label" data-flits-lang="' + esc(key) + '">' + esc(key) + '</span> <span class="flits-order-value">' + esc(value) + "</span></div>";
  }

  // card cuts the nth order of a list page.
  function card(el, n) {
    var values = {};
    el.querySelectorAll(".flits-order-label").forEach(function (l) {
      var key = l.getAttribute("data-flits-lang");
      if (key && !(key in values) && l.nextElementSibling) {
        values[key] = text(l.nextElementSibling);
      }
    });
    var out = '<div class="flits-order-card">\n<div class="flits-order-information">' +
      '<span class="flits-order-date">' + esc(text(el.querySelector(".flits-order-date"))) + "</span>" +
      label("order_page.order_number", number(n)).replace('"flits-order-value"', '"flits-order-number flits-order-value"') +
      ["order_page.total_items", "order_page.payment_status", "order_page.fulfillment_status"].filter(function (k) {
        return k in values;
      }).map(function (k) {
        return label(k, values[k]);
      }).join("") +
      '</div>\n<div class="flits-order-button-grp"><button type="button" class="flits-button flits-invoice-btn">Invoice</button></div>\n<div class="flits-line-items">\n';
    el.querySelectorAll(".flits-line-items .flits-order-item").forEach(function (item) {
      var a = item.querySelector('a[href^="/products/"]');
      out += '<div class="flits-order-item" data-flits-variant-id="' + esc(item.getAttribute("data-flits-variant-id") || "") + '">' +
        '<span class="flits-product-quantity-badge">' + esc(text(item.querySelector(".flits-product-quantity-badge"))) + "</span>" +
        '<a href="' + esc(a ? a.getAttribute("href") : "") + '"><p class="flits-product-name">' + esc(text(item.querySelector(".flits-product-name"))) + "</p></a>" +
        '<p class="flits-product-price">' + esc(text(item.querySelector(".flits-product-price"))) + "</p></div>\n";
    });
    out += '</div>\n<div class="flits-order-price-breakdown">\n';
    el.querySelectorAll(".flits-order-price-breakdown .flits-price-row").forEach(function (row) {
      var key = row.querySelector("[data-flits-lang]");
      out += '<div class="flits-price-row"><p data-flits-lang="' + esc(key ? key.getAttribute("data-flits-lang") : "") + '">' + esc(text(key)) + '</p><p class="flits-strong">' + esc(text(row.querySelector(".flits-strong"))) + "</p></div>\n";
    });
    out += '</div>\n<div class="flits-grand-total"><p>Grand Total</p><p class="flits-strong">' + esc(text(el.querySelector(".flits-grand-total .flits-strong"))) + "</p></div>\n</div>\n";
    return out;
  }

  // list cuts a page of the order list, its orders numbered from first.
  function list(doc, first) {
    var out = "";
    doc.querySelectorAll(".flits-desktop-content .flits-order-card:not(.flits-skeleton-order-card)").forEach(function (el, i) {
      out += card(el, (first || 0) + i);
    });
    return '<div class="flits-desktop-content">\n<div class="flits-order-list">\n' + out + "</div>\n</div>\n";
  }

  // product cuts a product's answer.
  function product(p) {
    return {
      id: p.id,
      title: p.title,
      handle: p.handle,
      type: p.type,
      tags: p.tags.filter(function (t) {
        return /^(TCG|Language)_/.test(t);
      }),
      variants: p.variants.map(function (v) {
        return { id: v.id, title: v.title, sku: v.sku };
      }),
    };
  }

  // products cuts answers into one file, by handle.
  function products(answers) {
    var out = {};
    answers.forEach(function (p) {
      out[p.handle] = product(p);
    });
    return JSON.stringify(out, null, 1) + "\n";
  }

  // cart cuts the cart's answer.
  function cart(c) {
    return JSON.stringify({
      currency: c.currency,
      item_count: c.item_count,
      cart_level_discount_applications: c.cart_level_discount_applications,
      items: c.items.map(function (i) {
        return {
          handle: i.handle,
          variant_id: i.variant_id,
          product_title: i.product_title,
          variant_title: i.variant_title,
          product_type: i.product_type,
          quantity: i.quantity,
          final_price: i.final_price,
        };
      }),
    }, null, 1) + "\n";
  }

  return { number: number, list: list, products: products, cart: cart };
})();
