// Cuts a fixture from CardTrader's JSON: a page of the Done tab, an order
// with its items, or the API's export of the account's products and its
// expansions, or the cart page's props. What the scripts read stays,
// renumbered and redated; the account, addresses, tracking, chat, feedback,
// payment methods and a product's own notes go.
// Plain script, so a page can run it as it is.

globalThis.CUT = (function () {
  "use strict";

  var SELLERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

  // DATES are made up, newest first, two to a year, and one more in 2026.
  var DATES = ["2026-11-05", "2026-10-05", "2026-05-21", "2025-12-30", "2025-03-11", "2024-11-02", "2024-01-15", "2023-07-20", "2023-02-01", "2019-06-30", "2018-03-28", "2018-01-02"];

  function id(n) {
    return 1000001 + n;
  }

  // code is how CardTrader writes an order's code: its date, then six
  // letters and digits.
  function code(date, n) {
    return date.replace(/-/g, "") + "test" + String(n).padStart(2, "0");
  }

  var HEAD = ["state", "size", "subtotal_cents", "subtotal_currency", "total_cents", "total_currency",
    "buyer_subtotal_cents", "buyer_subtotal_currency", "buyer_total_cents", "buyer_total_currency",
    "buyer_safeguard_fee_amount_cents", "buyer_safeguard_fee_amount_currency",
    "buyer_ct_zero_fee_amount_cents", "buyer_ct_zero_fee_amount_currency"];

  // head keeps an order's own fields, as order n created on date.
  function head(o, n, date) {
    var out = { id: id(n), code: code(date, n), created_at: date + "T12:00:00.000+01:00" };
    HEAD.forEach(function (k) {
      out[k] = o[k];
    });
    var ship = o.order_shipping_method || {};
    out.order_shipping_method = { buyer_price_cents: ship.buyer_price_cents, buyer_price_currency: ship.buyer_price_currency };
    out.other_user = { username: "Seller " + SELLERS[n % SELLERS.length] };
    return out;
  }

  // item keeps what a line is read from; the blueprint is CardTrader's
  // catalogue, the same for every buyer.
  function item(i, n) {
    var bp = i.blueprint || {};
    var ex = bp.expansion || {};
    return {
      id: 5000001 + n,
      game_id: i.game_id,
      quantity: i.quantity,
      deleted_at: i.deleted_at,
      free_from_order_item_id: i.free_from_order_item_id ? 5000001 : null,
      buyer_unit_price_cents: i.buyer_unit_price_cents,
      buyer_unit_price_currency: i.buyer_unit_price_currency,
      properties_hash: i.properties_hash,
      blueprint: {
        id: bp.id,
        name: bp.name,
        version: bp.version,
        category_id: bp.category_id,
        expansion: { id: ex.id, code: ex.code, name: ex.name },
      },
    };
  }

  // order keeps order n, created on date, with the items picked, its
  // amounts made again from them at the order's own rate.
  function order(o, n, date, picks) {
    var out = head(o, n, date);
    out.order_items = picks.map(item);
    var paid = out.order_items.reduce(function (s, i) {
      return s + i.quantity * i.buyer_unit_price_cents;
    }, 0);
    var ship = out.order_shipping_method.buyer_price_cents || 0;
    out.size = out.order_items.reduce(function (s, i) {
      return s + i.quantity;
    }, 0);
    out.subtotal_cents = Math.round(paid * o.subtotal_cents / o.buyer_subtotal_cents);
    out.buyer_subtotal_cents = paid;
    out.buyer_total_cents = paid + ship;
    out.total_cents = Math.round(out.buyer_total_cents * o.subtotal_cents / o.buyer_subtotal_cents);
    return out;
  }

  // list keeps a page's orders, redated to dates, newest first, and counts
  // them.
  function list(page, dates) {
    var orders = page.orders.slice(0, dates.length).map(function (o, n) {
      return head(o, n, dates[n]);
    });
    return { orders: orders, order_counts: { buyer_done: orders.length } };
  }

  // product keeps what a line of the inventory is read from, as product n;
  // the seller's description, tag and notes go with the account's id.
  function product(p, n) {
    return {
      id: 7000001 + n,
      name_en: p.name_en,
      quantity: p.quantity,
      price_cents: p.price_cents,
      price_currency: p.price_currency,
      game_id: p.game_id,
      category_id: p.category_id,
      blueprint_id: p.blueprint_id,
      expansion: { id: p.expansion && p.expansion.id },
      properties_hash: p.properties_hash,
      graded: p.graded,
    };
  }

  function inventory(picks) {
    return picks.map(product);
  }

  // expansions keeps the expansions products name, and the Magic ones of
  // sets, by name: CardTrader's catalogue.
  function expansions(all, products, sets) {
    var named = products.map(function (p) {
      return p.expansion.id;
    });
    return all.filter(function (e) {
      return named.indexOf(e.id) >= 0 || (e.game_id === 1 && (sets || []).indexOf(e.name) >= 0);
    }).map(function (e) {
      return { id: e.id, game_id: e.game_id, code: e.code, name: e.name };
    });
  }

  // cart keeps what the cart's lines are read from: each subcart's items,
  // renumbered, its seller made up; the account and its payment go.
  function cart(props) {
    var n = 0;
    return {
      currency: props.currency,
      subcarts: props.subcarts.map(function (sub, s) {
        return {
          id: 8000001 + s,
          seller: { username: "Seller " + SELLERS[s % SELLERS.length] },
          cart_items: sub.cart_items.map(function (i) {
            return {
              id: 9000001 + n++,
              blueprint_id: i.blueprint_id,
              translated_name: i.translated_name,
              expansion_translated_name: i.expansion_translated_name,
              version: i.version,
              quantity: i.quantity,
              price_cents: i.price_cents,
              properties: i.properties.map(function (x) {
                return { property: { name: x.property.name }, value: x.value };
              }),
            };
          }),
        };
      }),
    };
  }

  return { DATES: DATES, id: id, code: code, order: order, list: list, inventory: inventory, expansions: expansions, cart: cart };
})();
