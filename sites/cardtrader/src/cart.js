// The cart (SPECIFICATIONS.md, section 8): its page, /en-EU/cart/edit, is
// an app whose props hold every item, a subcart to a seller. The page is
// read again on each click, the app changing the cart without a load.

globalThis.CTB = globalThis.CTB || {};

(function (CTB) {
  "use strict";

  CTB.CART = "/cart/edit";
  CTB.NO_CART = "CardTrader's cart page holds no cart";

  // LANGUAGE is the property naming an item's game, mtg_language or
  // pokemon_language: an item carries no game id, and every item seen but
  // an accessory has one.
  var LANGUAGE = /^([a-z]+)_language$/;

  CTB.cartPath = function (locale) {
    return locale + CTB.CART;
  };

  // cartProps reads the app's props off a cart page, or null.
  CTB.cartProps = function (doc) {
    var app = doc.querySelector("[data-react-class='EditCartApp'][data-react-props]");
    try {
      var props = app && JSON.parse(app.getAttribute("data-react-props"));
      return props && Array.isArray(props.subcarts) ? props : null;
    } catch (err) {
      return null;
    }
  };

  // game names an item's game from its properties, "mtg" for Magic, or
  // "" where none is named.
  function game(props) {
    var named = "";
    Object.keys(props).forEach(function (k) {
      var found = LANGUAGE.exec(k);
      named = named || (found ? found[1] : "");
    });
    return named;
  }

  // cartLines reads the app's props into { lines, left, why, currency } as
  // CTB.orderLines does: a line per Magic item, priced in dollars only
  // where the cart is.
  CTB.cartLines = function (props) {
    var currency = props.currency || "";
    var left = { games: 0, nogame: 0 };
    var lines = [];
    props.subcarts.forEach(function (sub) {
      (sub.cart_items || []).forEach(function (item) {
        if (!(item.quantity > 0)) {
          return;
        }
        var p = {};
        (item.properties || []).forEach(function (x) {
          if (x && x.property) {
            p[x.property.name] = x.value;
          }
        });
        var g = game(p);
        if (g !== "mtg") {
          left[g ? "games" : "nogame"]++;
          return;
        }
        lines.push({
          name: item.translated_name || "",
          set: item.expansion_translated_name || "",
          code: "",
          variant: [p.collector_number || "", item.version || ""].filter(Boolean).join(" "),
          finish: p.mtg_foil === "true" ? "Foil" : "",
          condition: CTB.condition(p.condition || ""),
          language: p.mtg_language || "",
          quantity: item.quantity,
          paid: item.price_cents,
          price: currency === "USD" ? item.price_cents : null,
          blueprint: item.blueprint_id || "",
          expansion: "",
          id: "",
        });
      });
    });
    return {
      lines: lines,
      left: left,
      why: lines.length && currency !== "USD" ? "the cart is in " + (currency || "no currency") : "",
      currency: currency,
    };
  };

  // readCart reads the cart page again and its lines.
  CTB.readCart = function (locale) {
    return CTB.fetchPage(CTB.cartPath(locale)).then(function (doc) {
      var props = CTB.cartProps(doc);
      if (!props) {
        throw new Error(CTB.NO_CART);
      }
      return CTB.cartLines(props);
    });
  };

  // namedSets gives each line its expansion, by the set's name among the
  // API's Magic expansions, where one has it, and counts the lines
  // none has as r.unnamed. The cart names a set and not its id; no two
  // Magic expansions share a name.
  CTB.namedSets = function (r, expansions) {
    var named = Object.create(null);
    (Array.isArray(expansions) ? expansions : []).forEach(function (e) {
      if (e.game_id === 1) {
        named[e.name] = e;
      }
    });
    r.unnamed = 0;
    r.lines.forEach(function (l) {
      var e = named[l.set];
      l.expansion = e ? e.id : "";
      l.code = e ? e.code : "";
      if (!e) {
        r.unnamed++;
      }
    });
    return r;
  };
})(globalThis.CTB);
