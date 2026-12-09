// The cards of an order or of the cart (SPECIFICATIONS.md, section 3): one
// line per Magic single, split from its product, priced in US dollars at
// the day's rate beside what it cost in Canadian dollars.

globalThis.G4B = globalThis.G4B || {};

(function (G4B, BAN) {
  "use strict";

  G4B.SHORT = "The order's lines do not come to what it lists; nothing read";

  G4B.NO_RATE = "no exchange rate";

  // cardLines reads rows, each { handle, variant, title, quantity, each },
  // each in Canadian cents, with their products from G4B.products, into
  // { lines, left, unpriced, why, unnamed }: the lines kept, in the rows'
  // order; how many rows were left out and why; how many lines have no
  // price, which is all of them without a rate, and why; how many have no
  // TCGplayer id.
  G4B.cardLines = function (rows, products, rate) {
    var left = { other: 0, unlisted: 0, oneoff: 0, unreadable: 0 };
    var lines = [];
    rows.forEach(function (row) {
      var record = products[row.handle];
      if (!record) {
        left.unlisted++;
        return;
      }
      var s = G4B.split(record, row.variant);
      if (s.left) {
        left[s.left]++;
        return;
      }
      lines.push({
        id: s.card.id,
        name: s.card.name,
        set: s.card.set,
        number: s.card.number,
        finish: s.card.finish,
        condition: s.card.condition,
        language: s.card.language,
        quantity: row.quantity,
        price: G4B.toUSD(row.each, rate),
        cad: row.each,
        title: row.title,
      });
    });
    return {
      lines: lines,
      left: left,
      unpriced: lines.filter(function (l) {
        return l.price === null;
      }).length,
      why: G4B.NO_RATE,
      unnamed: lines.filter(function (l) {
        return !l.id;
      }).length,
    };
  };

  // [header, field of a line], named so mtgban's upload reads each: the id,
  // name, set, collector number, finish, grade, language, quantity and price
  // in dollars. CAD, what a copy cost, and Title, the line as the store
  // wrote it, are for the reader; nothing else is headed with a word the
  // upload reads.
  var COLUMNS = [
    ["TCGplayer Product ID", function (l) { return l.id; }],
    ["Name", function (l) { return l.name; }],
    ["Set", function (l) { return l.set; }],
    ["Number", function (l) { return l.number; }],
    ["Finish", function (l) { return l.finish; }],
    ["Condition", function (l) { return l.condition; }],
    ["Language", function (l) { return l.language; }],
    ["Quantity", function (l) { return l.quantity; }],
    ["Price", function (l) { return l.price === null ? "" : BAN.decimal(l.price); }],
    ["CAD", function (l) { return BAN.decimal(l.cad); }],
    ["Title", function (l) { return l.title; }],
  ];

  G4B.orderCSV = function (lines) {
    var rows = [COLUMNS.map(function (c) { return c[0]; })];
    lines.forEach(function (l) {
      rows.push(COLUMNS.map(function (c) { return c[1](l); }));
    });
    return BAN.csv(rows, "\n");
  };
})(globalThis.G4B, globalThis.BAN);
