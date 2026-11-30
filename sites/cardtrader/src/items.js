// The panel on the account's own items (SPECIFICATIONS.md, section 7):
// Load ids, Send to BAN and CSV for every product it lists, whatever the
// page's filters show.

(function (CTB, BAN) {
  "use strict";

  CTB.NO_ITEMS = "You list no Magic items";

  // ownItems says whether path is the visitor's own items: the profile,
  // /en-EU/users/<name>, that the account menu links to as theirs. The
  // menu's Log out, /users/sign_out, is a link sent with data-method.
  CTB.ownItems = function (doc, path) {
    var bare = path.replace(/\/$/, "");
    return [].some.call(doc.querySelectorAll(".dropdown-menu a[href]:not([data-method]), .mobile-side-menu__item a[href]:not([data-method])"), function (a) {
      return a.getAttribute("href") === bare;
    });
  };

  if (!CTB.ownItems(document, location.pathname)) {
    return;
  }

  var locale = CTB.locale(location.pathname);

  CTB.listPanel({
    read: function () {
      return CTB.readInventory(locale).then(function (r) {
        if (!r.lines.length) {
          throw new Error(CTB.NO_ITEMS + CTB.leftOut(r));
        }
        return r;
      });
    },
    file: function () {
      return "cardtrader-inventory-" + BAN.ymd(BAN.today()) + ".csv";
    },
    hint: "Load ids, once, for everything you list, then Send to BAN or save it as CSV",
    what: "your items",
  });
})(globalThis.CTB, globalThis.BAN);
