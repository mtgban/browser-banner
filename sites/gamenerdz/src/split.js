// A Game Nerdz title taken apart into the columns mtgban's upload reads
// (SPECIFICATIONS.md, section 4): "Name (Variant) (CODE-NUMBER) - Set:
// (Treatment) Foil (LP)", or "Name - Set Foil (LP)" with the code and number
// in its SKU. Nothing here decides which printing it is.

globalThis.GNB = globalThis.GNB || {};

(function (GNB) {
  "use strict";

  // The grades a title ends with, in the upload's words. A title with none
  // is the store's Near Mint listing, as its product page says.
  var GRADES = { NM: "NM", LP: "SP", MP: "MP", HP: "HP" };

  // The card's part, its code and number in one group, then the set's part.
  var TITLE = /^(.+) \(([A-Z0-9]+)-([^()\s]+)\) - (.+)$/;

  // A title with no code: the name, with no bracket, then the set's part.
  var BARE = /^([^()]+?) - (.+)$/;

  // A single's SKU: the set's code and a plain number, then a foil mark and
  // the store's own letters or the grade ("MTG-7ED-57\u2605-F(LP)"). The
  // List's numbers carry a dash, and are not taken from here.
  var SKU = /^MTG-([A-Z0-9]+)-(\d+[A-Za-z\u2605]?)(?:-F)?(?:-[A-Z0-9]+|\([A-Z]{2,3}\))?$/;

  // groups reads " (a) (b)" as ["a", "b"], or null for anything else.
  function groups(text) {
    var out = [];
    var rest = text;
    while (rest) {
      var m = /^ \(([^()]+)\)/.exec(rest);
      if (!m) {
        return null;
      }
      out.push(m[1]);
      rest = rest.slice(m[0].length);
    }
    return out;
  }

  // split answers with { name, set, number, variant, finish, condition },
  // or null for a title that is not a single's in the store's shape.
  // Variant is the number with the title's other words, since the upload
  // reads one column for both. A title with no code takes its number from
  // sku, the line's SKU, where that is a single's; with sku null, no SKU
  // being known, it has no number.
  GNB.split = function (title, sku) {
    var text = String(title).replace(/\s+/g, " ").trim();
    var m = TITLE.exec(text);
    var bare = !m && BARE.exec(text);
    var code = bare && (sku === null ? ["", "", ""] : SKU.exec(String(sku || "")));
    if (code) {
      m = [text, bare[1], code[1], code[2], bare[2]];
    }
    if (!m) {
      return null;
    }
    var head = m[1];
    var cut = head.indexOf(" (");
    var name = cut < 0 ? head : head.slice(0, cut);
    var before = groups(cut < 0 ? "" : head.slice(cut));
    if (!name || !before) {
      return null;
    }
    var tail = m[4];
    var condition = "NM";
    var grade = / \(([A-Z]{2,3})\)$/.exec(tail);
    if (grade) {
      if (!GRADES.hasOwnProperty(grade[1])) {
        return null;
      }
      condition = GRADES[grade[1]];
      tail = tail.slice(0, -grade[0].length);
    }
    var finish = "Nonfoil";
    if (/ Etched Foil$/.test(tail)) {
      finish = "Etched";
      tail = tail.slice(0, -" Etched Foil".length);
    } else if (/ Foil$/.test(tail)) {
      finish = "Foil";
      tail = tail.slice(0, -" Foil".length);
    }
    var after = [];
    var t;
    while ((t = /(?:^|:? )\(([^()]+)\)$/.exec(tail))) {
      after.unshift(t[1]);
      tail = tail.slice(0, -t[0].length);
    }
    var set = tail.replace(/:$/, "").trim();
    if (!set) {
      return null;
    }
    // Without an id, mtgban's upload takes a printing for etched by its
    // variant alone.
    if (finish === "Etched" && !/\bEtched\b/.test(before.concat(after).join(" "))) {
      after.push("Etched");
    }
    return {
      name: name,
      set: set,
      number: m[3],
      variant: [m[3]].concat(before, after).filter(Boolean).join(" "),
      finish: finish,
      condition: condition,
    };
  };
})(globalThis.GNB);
