// A single's product and variant into the columns mtgban's upload reads
// (SPECIFICATIONS.md, section 3): its name and set as its title writes them,
// its number, finish and grade as its SKU and variant do, its language, and
// the TCGplayer id its tag carries. Split, never resolved.

globalThis.G4B = globalThis.G4B || {};

(function (G4B) {
  "use strict";

  // MAGIC is the product type the store files Magic singles under.
  G4B.MAGIC = "Magic: The Gathering Singles";

  // A single's SKU: MTG, its finish, a batch, the set, then the number and
  // what closes it: a mark such as _ALT, and the grade past near mint.
  var SKU = /^MTG([NFE])-[^-]+-([A-Z0-9]+)-(.+)$/;
  var FINISHES = { N: "", F: "Foil", E: "Etched Foil" };
  var GRADES = ["NM", "SP", "MP", "HP", "DMG"];
  var LANGUAGES = ["Japanese", "French", "German", "Italian", "Spanish", "Portuguese", "Russian", "Korean", "Chinese", "Phyrexian"];

  // nameOf is a title's card name: what comes before its first " - " and
  // its first bracket.
  function nameOf(title) {
    return title.split(" - ")[0].split(" (")[0].trim();
  }

  // languageOf is the language a title names past the card's name, in a
  // bracket or a segment, or a Language_ tag; "" for English.
  function languageOf(title, tags) {
    var past = title.slice(nameOf(title).length);
    var words = past.split(/[^A-Za-z]+/);
    for (var i = 0; i < words.length; i++) {
      if (LANGUAGES.indexOf(words[i]) >= 0) {
        return words[i];
      }
    }
    for (var j = 0; j < tags.length; j++) {
      var m = /^Language_([A-Za-z]+)$/.exec(tags[j]);
      if (m && LANGUAGES.indexOf(m[1]) >= 0) {
        return m[1];
      }
    }
    return "";
  }

  // idOf is the TCGplayer id of a product's one TCG_ tag, or "".
  function idOf(tags) {
    var ids = tags.filter(function (t) {
      return /^TCG_\d+$/.test(t);
    });
    return ids.length === 1 ? ids[0].slice(4) : "";
  }

  // split reads a product's variant into { card }: { id, name, set, number,
  // finish, condition, language }; or { left }, why it is left out:
  //
  // - other: a product of another type than Magic singles;
  // - oneoff: a SKU naming no printing, as on a graded or one-off copy;
  // - unreadable: no such variant, or a grade or SKU that does not read.
  G4B.split = function (record, variant) {
    if (record.type !== G4B.MAGIC) {
      return { left: "other" };
    }
    var v = record.variants[variant];
    if (!v) {
      return { left: "unreadable" };
    }
    var sku = SKU.exec(v.sku);
    if (!sku) {
      return { left: "oneoff" };
    }
    var grade = GRADES.indexOf(v.title) >= 0 ? v.title : "";
    var suffix = grade === "NM" ? "" : grade;
    var rest = sku[3];
    if (!grade || rest.slice(rest.length - suffix.length) !== suffix) {
      return { left: "unreadable" };
    }
    var number = rest.slice(0, rest.length - suffix.length).split("_")[0];
    var name = nameOf(record.title);
    var set = /\(([A-Z0-9]{2,6})\)$/.exec(record.title);
    if (!/^[0-9A-Za-z]+(?:-[0-9A-Za-z]+)*$/.test(number) || !name) {
      return { left: "unreadable" };
    }
    return {
      card: {
        id: idOf(record.tags),
        name: name,
        set: set ? set[1] : sku[2],
        number: number,
        finish: FINISHES[sku[1]],
        condition: grade,
        language: languageOf(record.title, record.tags),
      },
    };
  };
})(globalThis.G4B);
