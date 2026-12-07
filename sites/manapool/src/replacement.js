// A replacement package (SPECIFICATIONS.md, section 6): one a seller sent on
// its own to replace cards of another package. The buyer API lists it only
// under the items it replaces, so its cards are read from its page's data and
// their price from those items.

globalThis.MPB = globalThis.MPB || {};

(function (MPB) {
  "use strict";

  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  var PACKAGE = /\/settings\/orders\/suborder\/([0-9a-f-]{36})\/?$/;

  MPB.REPLACEMENT_UNREAD = "ManaPool's page for this package did not read";
  MPB.REPLACED_UNREAD = "ManaPool's page for the package this one replaces did not read";
  MPB.REPORTED = "This package has a report of its own; its cards are not read";
  MPB.NOT_NAMED = "ManaPool's order does not say what this package replaces";
  MPB.NOT_ADDING_UP = "This package's cards do not add up to what it replaces";

  function count(n) {
    return typeof n === "number" && isFinite(n) && Math.floor(n) === n && n >= 0;
  }

  // replaced is the package a replacement's page says it replaces, the one
  // other package its alert links, or null.
  MPB.replaced = function (doc, id) {
    var ids = [];
    Array.prototype.forEach.call(doc.querySelectorAll('[role="alert"] a[href]'), function (a) {
      var m = PACKAGE.exec(a.getAttribute("href"));
      if (m && UUID.test(m[1]) && m[1] !== id && ids.indexOf(m[1]) < 0) {
        ids.push(m[1]);
      }
    });
    return ids.length === 1 ? ids[0] : null;
  };

  // packageNode is a package's page data, by its id: { top, at, order },
  // null where it is another package's or does not read, or "signed out".
  function packageNode(text, id) {
    var page = MPB.pageNode(text, function (top) {
      return "order" in top && "orderItems" in top && "remediates" in top;
    });
    if (page === null || page === "signed out") {
      return page;
    }
    try {
      page.order = page.at(page.top.order);
    } catch (e) {
      return null;
    }
    return page.order && page.order.id === id ? page : null;
  }

  // orderOfPackage is the id of the order a package's page data says it is
  // part of, null where it does not read, or "signed out".
  MPB.orderOfPackage = function (text, id) {
    var page = packageNode(text, id);
    if (page === null || page === "signed out") {
      return page;
    }
    return UUID.test(page.order.buyerOrderId || "") ? page.order.buyerOrderId : null;
  };

  // replacementOf reads a replacement's page data, by its id and the id of
  // the package it replaces: { items, status, reports }, the cards it sent,
  // its last fulfillment's status and how many reports it has of its own;
  // null where it does not read, or "signed out".
  MPB.replacementOf = function (text, id, replaced) {
    var page = packageNode(text, id);
    if (page === null || page === "signed out") {
      return page;
    }
    try {
      var items = page.at(page.top.orderItems);
      var reports = page.at(page.top.orderReports);
      var shipped = Array.isArray(page.order.fulfillments) ? page.order.fulfillments : [];
      if (page.at(page.top.remediates) !== replaced || !Array.isArray(items) || !Array.isArray(reports)) {
        return null;
      }
      return {
        items: items,
        status: shipped.length && shipped[shipped.length - 1] ? shipped[shipped.length - 1].status : null,
        reports: reports.length,
      };
    } catch (e) {
      return null;
    }
  };

  // priceOf is what was paid for a card the replacement sent: the price of
  // the item it replaces, where all of them cost one price or one card of
  // that Scryfall id was replaced; else null.
  function priceOf(named, scryfall) {
    function one(list) {
      var prices = [];
      list.forEach(function (n) {
        if (prices.indexOf(n.price) < 0) {
          prices.push(n.price);
        }
      });
      return prices.length === 1 ? prices[0] : null;
    }
    var price = one(named);
    return price !== null ? price : one(named.filter(function (n) {
      return n.scryfall === scryfall;
    }));
  }

  // replacementOrder makes a replacement's page data and the API's answer
  // for the order of the package it replaces into an order as the API
  // writes one, its one seller the replacement (MPB.orderLines reads it):
  // each card at the price paid for what it replaces, the package numbered
  // as that order names it. An order that does not name the replacement, or
  // whose quantity disagrees with the cards sent, is refused.
  MPB.replacementOrder = function (page, order, id, replaced) {
    var sellers = order && Array.isArray(order.order_seller_details) ? order.order_seller_details : [];
    var own = sellers.filter(function (s) {
      return s && s.id === replaced;
    });
    if (own.length !== 1) {
      throw new Error(MPB.NOT_NAMED);
    }
    var named = [];
    (Array.isArray(own[0].items) ? own[0].items : []).forEach(function (it) {
      var swap = it && it.replacement;
      var sent = swap && swap.same_package === false && Array.isArray(swap.separate_shipments) ? swap.separate_shipments : [];
      sent.forEach(function (s) {
        if (s && s.seller_order_id === id) {
          var single = it.product && it.product.single;
          named.push({ price: it.price_cents, quantity: s.quantity, number: s.order_number, scryfall: single ? single.scryfall_id : null });
        }
      });
    });
    var number = named.length ? named[0].number : null;
    var wanted = 0;
    named.forEach(function (n) {
      if (n.number !== number || !count(n.quantity) || !count(n.price)) {
        number = null;
      }
      wanted += n.quantity;
    });
    if (typeof number !== "string" || !/^\d+-\d+$/.test(number)) {
      throw new Error(MPB.NOT_NAMED);
    }
    var sent = 0;
    var whole = true;
    var items = page.items.map(function (it) {
      var single = it && it.single;
      var card = single && single.item;
      var quantity = it && it.quantityOverride == null ? it.quantitySelected : null;
      if (count(quantity)) {
        sent += quantity;
      } else {
        whole = false;
      }
      return {
        order_item_id: it && it.id,
        quantity: quantity,
        price_cents: priceOf(named, card ? card.scryfallId : null),
        product: {
          product_type: it && it.productType,
          sealed: it && it.sealed,
          single: card ? {
            scryfall_id: card.scryfallId,
            name: card.name,
            set: card.set && card.set.code,
            number: card.number,
            finish_id: single.finish_id,
            condition_id: single.condition_id,
            language_id: single.language_id,
          } : null,
        },
      };
    });
    if (whole && sent !== wanted) {
      throw new Error(MPB.NOT_ADDING_UP);
    }
    return {
      order_number: number,
      order_seller_details: [{
        id: id,
        order_number: number,
        fulfillments: [{ status: page.status }],
        items: items,
        refunded_items: [],
      }],
    };
  };

  // getReplacement reads a replacement package's cards, by its id and the
  // id of the package it replaces: its page's data, then the replaced
  // package's page for its order, then that order, PACE apart.
  MPB.getReplacement = function (id, replaced) {
    var page = null;
    return MPB.getPage("/settings/orders/suborder/" + id, function (text) {
      return MPB.replacementOf(text, id, replaced);
    })
      .then(function (got) {
        if (!got) {
          throw new Error(MPB.REPLACEMENT_UNREAD);
        }
        if (got.reports) {
          throw new Error(MPB.REPORTED);
        }
        page = got;
        return MPB.after(MPB.PACE);
      })
      .then(function () {
        return MPB.getPage("/settings/orders/suborder/" + replaced, function (text) {
          return MPB.orderOfPackage(text, replaced);
        });
      })
      .then(function (whole) {
        if (!whole) {
          throw new Error(MPB.REPLACED_UNREAD);
        }
        return MPB.after(MPB.PACE).then(function () {
          return MPB.getOrder(whole);
        });
      })
      .then(function (order) {
        return MPB.replacementOrder(page, order, id, replaced);
      });
  };
})(globalThis.MPB);
