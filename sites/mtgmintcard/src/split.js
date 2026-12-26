// Splits MTGMintCard's product name into the columns mtgban's upload reads
// (SPECIFICATIONS.md, section 2): the card's name, and the words in its
// parentheses, which name the printing or its grade. mtgban's matcher finds
// the printing from them, so nothing here resolves one.

globalThis.MMCB = globalThis.MMCB || {};

(function (MMCB) {
  "use strict";

  // The grade a name carries in its last parentheses, as the Condition
  // column says it; no grade is Near Mint.
  MMCB.GRADE_TAGS = ["SP", "Played"];

  // A name the page cuts is 63 or 64 characters long: 64, less the space it
  // may end in.
  var CUT = 63;
  var CUT_MAX = 64;

  // A name written in a script other than Latin, with its English name in
  // its first parentheses.
  var FOREIGN = /[Ͱ-ϿЀ-ӿ֐-ۿ぀-ヿ㐀-鿿가-힯]/;

  // groups reads a face of a name into its head and its parentheses, each
  // with its own text whole, nested parentheses and all. cut says the last
  // parentheses never close.
  function groups(face) {
    var head = "";
    var out = [];
    var depth = 0;
    var cur = "";
    for (var i = 0; i < face.length; i++) {
      var ch = face[i];
      if (ch === "(") {
        if (depth) {
          cur += ch;
        }
        depth++;
      } else if (ch === ")" && depth) {
        depth--;
        if (depth) {
          cur += ch;
        } else {
          out.push(cur.trim());
          cur = "";
        }
      } else if (depth) {
        cur += ch;
      } else if (!out.length) {
        head += ch;
      } else if (ch.trim()) {
        // Words after the parentheses begin: none of the store's names
        // carries any, so the face does not read.
        return null;
      }
    }
    return { head: head.trim(), groups: out, cut: depth > 0 };
  }

  // split reads a product name into { name, variant, grade, cut }: the
  // card's name, its faces joined by " // "; the words of its parentheses,
  // each once, in order; the grade its name carries, "" for none; and
  // whether the page cut the name short, which loses what followed. One of
  // that length closed on its parentheses may have lost others, so it counts
  // as cut unless they hold the grade, which is always the last.
  MMCB.split = function (title) {
    var length = String(title).trim().length;
    var s = String(title).replace(/\s+/g, " ").trim().replace(/([^\s(])\(/g, "$1 (");
    var faces = s.split(" // ");
    var names = [];
    var words = [];
    var grade = "";
    var cut = false;
    for (var i = 0; i < faces.length; i++) {
      var g = groups(faces[i]);
      if (!g || !g.head) {
        return { name: "", variant: "", grade: "", cut: false };
      }
      cut = cut || g.cut;
      var tags = g.groups;
      if (FOREIGN.test(g.head) && tags.length && !FOREIGN.test(tags[0])) {
        var english = groups(tags[0]);
        if (english && english.head) {
          g.head = english.head;
          tags = english.groups.concat(tags.slice(1));
        }
      }
      names.push(g.head);
      tags.forEach(function (tag, n) {
        if (MMCB.GRADE_TAGS.indexOf(tag) >= 0 && i === faces.length - 1 && n === tags.length - 1) {
          grade = tag;
        } else if (tag && words.indexOf(tag) < 0) {
          words.push(tag);
        }
      });
    }
    cut = cut || (length >= CUT && (s.slice(-1) !== ")" || (length <= CUT_MAX && !grade)));
    return { name: names.join(" // "), variant: words.join(" "), grade: grade, cut: cut };
  };
})(globalThis.MMCB);
