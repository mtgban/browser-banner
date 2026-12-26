// The content script on a Scryfall card page: a button for each finish in
// "Buy This Card" that opens the printing on mtgban, which shows what every
// store asks and pays for it (SPECIFICATIONS.md).

globalThis.SFB = globalThis.SFB || {};

(function (SFB) {
  "use strict";

  SFB.BAN = "https://mtgban.com";

  var WORDS = { "": "Check on BAN", nonfoil: "Check on BAN", foil: "Check foil on BAN", etched: "Check etched on BAN" };

  // The BAN mark, a stroopwafel's rim and grid, drawn as Scryfall draws a
  // store's: a 14px glyph of filled paths, which Scryfall's own CSS sizes,
  // spaces and colours inside a button-n.
  var SVG = "http://www.w3.org/2000/svg";
  var RIM = "M7 0.4a6.6 6.6 0 1 0 0 13.2a6.6 6.6 0 1 0 0 -13.2ZM7 1.65a5.35 5.35 0 1 0 0 10.7a5.35 5.35 0 1 0 0 -10.7Z";
  var GRID = "M5.74 1.25L12.75 8.26L12.08 8.94L5.06 1.92ZM1.25 8.26L8.26 1.25L8.94 1.92L1.92 8.94ZM3.34 2.67L11.33 10.66L10.66 11.33L2.67 3.34ZM2.67 10.66L10.66 2.67L11.33 3.34L3.34 11.33ZM1.92 5.06L8.94 12.08L8.26 12.75L1.25 5.74ZM5.06 12.08L12.08 5.06L12.75 5.74L5.74 12.75Z";

  // LANGUAGES are Scryfall's codes for a printing in another language than
  // English. No card's name is one of them in an address.
  var LANGUAGES = ["es", "fr", "de", "it", "pt", "ja", "ko", "ru", "zhs", "zht", "he", "la", "grc", "ar", "sa", "ph", "qya", "dw", "tlh"];

  // printing is the set and number an English card page is at, or null. A
  // printing in another language is at /card/<set>/<number>/<lang>/<name>,
  // or the same with no name, and is left alone: mtgban's prices are the
  // English printing's.
  SFB.printing = function (pathname) {
    var parts = /^\/card\/([^/]+)\/([^/]+)(?:\/([^/]+))?\/?$/.exec(pathname);
    if (!parts || LANGUAGES.indexOf(parts[3]) >= 0) {
      return null;
    }
    try {
      return { set: decodeURIComponent(parts[1]), number: decodeURIComponent(parts[2]) };
    } catch (err) {
      return null;
    }
  };

  // finishes is the finishes Scryfall's own TCGplayer buttons name, in their
  // order, or [""] where none does: one button then, for every finish.
  SFB.finishes = function (box) {
    var found = [];
    var links = box.querySelectorAll("a.tcgplayer[href]");
    for (var i = 0; i < links.length; i++) {
      var named = /^card-detail-buy-(nonfoil|foil|etched)$/.exec(new URL(links[i].href, location.href).searchParams.get("subId1") || "");
      if (named) {
        found.push(named[1]);
      }
    }
    return found.length ? found : [""];
  };

  // link is mtgban's address for a printing in a finish, which mtgban
  // answers with a search for that printing: /card/<set>/<number>[/<finish>].
  SFB.link = function (printing, finish) {
    return SFB.BAN + "/card/" + encodeURIComponent(printing.set) + "/" + encodeURIComponent(printing.number) + (finish ? "/" + finish : "");
  };

  function path(d, rule) {
    var p = document.createElementNS(SVG, "path");
    if (rule) {
      p.setAttribute("fill-rule", rule);
    }
    p.setAttribute("d", d);
    return p;
  }

  function mark() {
    var svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "0 0 14 14");
    svg.setAttribute("focusable", "false");
    svg.setAttribute("aria-hidden", "true");
    // The rim's two circles are a ring under evenodd; the grid's bars,
    // which cross, are filled whole.
    svg.appendChild(path(RIM, "evenodd"));
    svg.appendChild(path(GRID));
    return svg;
  }

  function button(printing, finish) {
    var a = document.createElement("a");
    a.className = "button-n ban-compare";
    a.href = SFB.link(printing, finish);
    a.appendChild(mark());
    var words = document.createElement("i");
    words.textContent = WORDS[finish];
    a.appendChild(words);
    return a;
  }

  var printing = SFB.printing(location.pathname);
  var list = document.querySelector("#stores > ul.toolbox-links");
  if (!printing || !list || list.querySelector(".ban-compare")) {
    return;
  }
  var item = document.createElement("li");
  var finishes = SFB.finishes(list);
  for (var i = 0; i < finishes.length; i++) {
    item.appendChild(button(printing, finishes[i]));
  }
  list.appendChild(item);
})(globalThis.SFB);
