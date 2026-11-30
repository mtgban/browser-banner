// The panel on the cart (SPECIFICATIONS.md, section 8): Load ids, Send to
// BAN and CSV for every Magic item in it, from every seller.

(function (CTB, BAN) {
  "use strict";

  CTB.NO_MAGIC = "Your cart holds no Magic";

  var locale = CTB.locale(location.pathname);

  // unlisted is the sets the last Load ids found no expansion for, so CSV
  // and Send to BAN say so of their lines rather than "Load ids first".
  var unlisted = Object.create(null);

  function read() {
    return CTB.readCart(locale).then(function (r) {
      if (!r.lines.length) {
        throw new Error(CTB.NO_MAGIC + CTB.leftOut(r));
      }
      r.unnamed = r.lines.filter(function (l) {
        return unlisted[l.set];
      }).length;
      return r;
    });
  }

  CTB.listPanel({
    read: read,
    // The cart names an item's set and not its id, which Load ids needs:
    // the API's expansions give it.
    forIds: function () {
      return read().then(function (r) {
        return CTB.askAPI(locale, CTB.EXPANSIONS).then(function (expansions) {
          CTB.namedSets(r, expansions);
          unlisted = Object.create(null);
          r.lines.forEach(function (l) {
            if (!l.expansion) {
              unlisted[l.set] = true;
            }
          });
          return r;
        });
      });
    },
    file: function () {
      return "cardtrader-cart-" + BAN.ymd(BAN.today()) + ".csv";
    },
    hint: "Load ids, once, for the cart, then Send to BAN or save it as CSV",
    what: "your cart",
  });
})(globalThis.CTB, globalThis.BAN);
