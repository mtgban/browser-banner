// What a fixture keeps of a saved Scryfall card page: the "Buy This Card"
// box, each button's class, address and words, which is all page.js reads.
// The rest of the page, a signed-in visitor's menu among it, is not kept.

globalThis.CUT = {
  stores: function (doc) {
    var box = doc.querySelector("#stores");
    if (!box) {
      throw new Error("no Buy This Card box: is this a saved Scryfall card page?");
    }
    var KEEP = { id: true, class: true, href: true, rel: true };
    var all = [box].concat(Array.prototype.slice.call(box.querySelectorAll("*")));
    for (var i = 0; i < all.length; i++) {
      var attrs = Array.prototype.slice.call(all[i].attributes);
      for (var j = 0; j < attrs.length; j++) {
        if (!KEEP[attrs[j].name]) {
          all[i].removeAttribute(attrs[j].name);
        }
      }
    }
    return (
      "<!-- Cut by scripts/cut-fixtures.mjs from a saved Scryfall card page. -->\n" +
      box.outerHTML.replace(/[ \t]+\n/g, "\n").replace(/\n[ \t]+/g, "\n").replace(/\n\n+/g, "\n") +
      "\n"
    );
  },
};
