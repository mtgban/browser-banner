// Splits a Hareruya product line into the columns mtgban's upload reads
// (SPECIFICATIONS.md, section 4): it finds the card itself from them, so
// nothing here resolves a printing.

globalThis.HAB = globalThis.HAB || {};

(function (HAB) {
  "use strict";

  var JAPANESE = /[぀-ヿ㐀-鿿]/;

  // An order's page writes a line's markers in Japanese where the order
  // list writes them in English; each goes to the list's word.
  var TREATMENTS = {
    "拡張アート": "Extended Art",
    "ボーダーレス": "Borderless",
    "ショーケース": "Showcase",
    "旧枠": "Retro Frame",
    "フルアート": "Full-Art",
    "ファイレクシア語": "Phyrexian",
    "プロモスタンプ付": "Promo Pack",
    "Promo Stamped": "Promo Pack",
  };
  var FINISHES = {
    "金枠": "Gold Frame",
    "サージ": "Surge",
    "リップル": "Ripple",
    "銀幕": "Silver Screen",
    "ファーストプレイス": "First Place",
  };
  // What a promo's parentheses say, as a set where the brackets name only
  // the promo mark, or as words; "" is said nowhere on the list's line.
  var PROMOS = {
    "プロモパック": { variant: "Promo Pack" },
    "プレリリース": { variant: "Prerelease" },
    "スタンダード・ショーダウン": { set: "Showdown Promo" },
    "WPNプロモ": { set: "WPN Promo" },
    "GPプロモ": { set: "GP Promos" },
    "ジャッジ褒賞": { set: "Judge Foil" },
    "その他イベント記念系": { set: "Other Event Promo" },
    "卯年プロモ": { set: "Other Event Promo" },
    "SLD構築済み": { variant: "" },
    "ギリシャ語": { variant: "" },
  };
  // Brackets that name no set: the promo marks.
  var MARKS = { "流星マーク": true, "DCIマーク": true };
  var LIST = "PWシンボル付き再版";
  // The card's colour and rarity, "金R", "土地", "青C", after its set.
  var RARITY = /(?:土地|[白青黒赤緑金茶無分])[CURMST]?(?=[\s(]|$)/g;
  var NUMBER = /^(\d+|[A-Z0-9]{2,5}-\d+)$/;

  // setOf reads a set's brackets. A promo's, "XLN-P", is its promo set's
  // code; any other suffix, "-BF" for a booster's showcase cards or
  // "-VOW" for a double feature's half, is the set's own.
  function setOf(g) {
    var coded = /^([A-Z0-9]{2,5})-([A-Z]{1,3})$/.exec(g);
    if (!coded) {
      return g;
    }
    return coded[2] === "P" ? "P" + coded[1] : coded[1];
  }

  // split reads one line into { name, set, variant, finish, condition,
  // language, unread }: unread is any Japanese left that none of the above
  // took, which stays in variant.
  HAB.split = function (title) {
    var t = String(title).replace(/\s+/g, " ").trim();
    var out = { name: "", set: "", variant: "", finish: "Nonfoil", condition: "", language: "", unread: false };
    var words = [];
    var number = "";
    var promoSet = "";
    var head = /^【([A-Z]{2})\/([A-Z]+)】/.exec(t);
    if (head) {
      out.language = head[1];
      out.condition = head[2];
      t = t.slice(head[0].length);
    }
    var names = [];
    t = t.replace(/》\s*\/{1,2}\s*《/g, "》《").replace(/《([^》]*)》/g, function (_, n) {
      var slash = n.indexOf("/");
      names.push(JAPANESE.test(n) && slash >= 0 ? n.slice(slash + 1).trim() : n.trim());
      return " ";
    });
    // A two-faced card is found by its first face; a Secret Lair card
    // named twice is found by the first name alone.
    out.name = names.length ? names[0] : "";
    var etched = false;
    t = t.replace(/【([^】]*)】/g, function (_, group) {
      group.split("・").forEach(function (part) {
        if (/etched|エッチング/i.test(part)) {
          etched = true;
        } else if (/^foil$/i.test(part)) {
          out.finish = "Foil";
        } else if (/foil/i.test(part)) {
          out.finish = "Foil";
          words.push(part);
        } else {
          words.push(FINISHES[part] || part);
        }
      });
      return " ";
    });
    if (etched) {
      out.finish = "Etched";
      words.push("Etched");
    }
    t = t.replace(/■([^■]*)■|◆([^◆]*)◆/g, function (_, square, diamond) {
      var w = square !== undefined ? square : diamond;
      words.push(TREATMENTS.hasOwnProperty(w) ? TREATMENTS[w] : w);
      return " ";
    });
    t = t.replace(/\[([^\]]*)\]/g, function (_, raw) {
      var g = raw.trim();
      var stamped = /^P ?(?:Stamped|スタンプ)_([A-Z0-9]+)$/.exec(g);
      if (stamped) {
        out.set = stamped[1];
        words.push("Promo Pack");
      } else if (g === LIST) {
        out.set = "The List";
      } else if (!MARKS[g]) {
        out.set = setOf(g);
      }
      return " ";
    });
    t = t.replace(/\(([^)]*)\)/g, function (_, raw) {
      var g = raw.trim();
      if (!number && NUMBER.test(g)) {
        number = g;
      } else if (PROMOS.hasOwnProperty(g)) {
        if (PROMOS[g].set) {
          promoSet = PROMOS[g].set;
        } else if (PROMOS[g].variant) {
          words.push(PROMOS[g].variant);
        }
      } else {
        words.push(g);
      }
      return " ";
    });
    if (!out.set) {
      out.set = promoSet;
    }
    var rest = t.replace(RARITY, " ").replace(/\s+/g, " ").trim();
    if (!number && /^\d+$/.test(rest.split(" ")[0])) {
      number = rest.split(" ")[0];
      rest = rest.slice(number.length).trim();
    }
    if (rest) {
      words.push(rest);
    }
    out.variant = [number].concat(words).filter(function (w, i, all) {
      return w && all.indexOf(w) === i;
    }).join(" ");
    out.unread = JAPANESE.test(out.variant) || JAPANESE.test(out.set) || JAPANESE.test(out.name);
    return out;
  };
})(globalThis.HAB);
