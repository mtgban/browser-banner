// A single's title into the columns mtgban's upload reads (SPECIFICATIONS.md,
// section 4). The store titles a single "Name (Variant)... (Set) Condition
// [Foil] [Language]", and nothing in Shopify carries its collector number.

globalThis.JEB = globalThis.JEB || {};

(function (JEB) {
  "use strict";

  // CONDITIONS are the store's words in the upload's: it reads "Light Play"
  // as SP, but neither "Medium Play" nor "Damaged / Poor" as anything.
  var CONDITIONS = {
    "Near Mint": "NM",
    "Light Play": "SP",
    "Medium Play": "MP",
    "Heavy Play": "HP",
    "Damaged / Poor": "PO",
  };

  // LANGUAGES are the words a title can end in after its finish.
  var LANGUAGES = ["Japanese", "Chinese", "German", "French", "Spanish", "Italian", "Portuguese", "Russian", "Korean"];

  // WCD is a World Championship Decks card's name: "Ball Lightning - 1998
  // Ben Rubin (5ED)" is the card, the year, the player and the set it
  // reprints.
  var WCD = /^(.+?) - (\d{4}) (.+)$/;

  // groups takes the parenthesized groups off the end of a title, nested
  // ones whole, and answers with what is left in front of them, or null
  // where a group does not close.
  function groups(head) {
    var found = [];
    var rest = head;
    while (/\)$/.test(rest)) {
      var depth = 0;
      var start = -1;
      for (var i = rest.length - 1; i >= 0; i--) {
        if (rest[i] === ")") depth++;
        if (rest[i] === "(") depth--;
        if (depth === 0) {
          start = i;
          break;
        }
      }
      if (start < 0) {
        return null;
      }
      found.unshift(rest.slice(start + 1, -1));
      rest = rest.slice(0, start).trim();
    }
    return { name: rest, groups: found };
  }

  // split reads a title into { name, set, variant, finish, condition,
  // language }, or null where it is not a single's title.
  JEB.split = function (title) {
    var text = String(title).replace(/\u200d/g, "").replace(/\s+/g, " ").trim();
    var end = text.lastIndexOf(")");
    if (end < 0) {
      return null;
    }
    var parts = groups(text.slice(0, end + 1).trim());
    if (!parts || !parts.name || !parts.groups.length) {
      return null;
    }
    var tail = text.slice(end + 1).trim();
    var language = "";
    LANGUAGES.forEach(function (word) {
      if (tail.slice(-word.length - 1) === " " + word) {
        tail = tail.slice(0, -word.length - 1);
        language = word;
      }
    });
    var finish = "Nonfoil";
    if (/ Etched Foil$/.test(tail)) {
      finish = "Etched";
      tail = tail.slice(0, -" Etched Foil".length);
    } else if (/ Foil$/.test(tail)) {
      finish = "Foil";
      tail = tail.slice(0, -" Foil".length);
    }
    var condition = CONDITIONS[tail];
    if (!condition) {
      return null;
    }
    var out = {
      name: parts.name,
      set: parts.groups[parts.groups.length - 1],
      variant: parts.groups.slice(0, -1).join(" "),
      finish: finish,
      condition: condition,
      language: language,
    };
    if (finish === "Foil" && /\bEtched\b/.test(out.variant)) {
      out.finish = "Etched";
    }
    // Without an id, mtgban's upload takes a printing for etched by its
    // variant alone.
    if (out.finish === "Etched" && !/\bEtched\b/.test(out.variant)) {
      out.variant = (out.variant + " Etched").trim();
    }
    var wcd = WCD.exec(out.name);
    if (out.set === "World Championship Decks" && wcd) {
      out.name = wcd[1];
      out.set = "World Championship Decks " + wcd[2];
      out.variant = (wcd[3] + " " + out.variant).trim();
    }
    return out;
  };
})(globalThis.JEB);
