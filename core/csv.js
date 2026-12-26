// Writes rows out as CSV, byte for byte what Go's csv.Writer writes for the
// same rows: a value is quoted only when it holds a comma, a quote or a line
// break, opens with a space, or is \. alone, and a quote is doubled. Which
// columns, and what goes in them, is each store's own.

globalThis.BAN = globalThis.BAN || {};

(function (BAN) {
  "use strict";

  // The spaces Go's unicode.IsSpace knows, which are not quite \s.
  var SPACED = /^[\t\v\f \u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]/;

  // csvField quotes what has to be quoted and nothing else.
  BAN.csvField = function (value) {
    var text = value === undefined || value === null ? "" : String(value);
    if (/[",\r\n]/.test(text) || SPACED.test(text) || text === "\\.") {
      return '"' + text.replace(/"/g, '""') + '"';
    }
    return text;
  };

  // csvText keeps a spreadsheet from running free text as a formula: text
  // that opens with =, +, -, @, a tab or a CR gets a leading '. Only for a
  // file meant for a spreadsheet; mtgban reads its files as written.
  BAN.csvText = function (value) {
    return /^[=+\-@\t\r]/.test(value) ? "'" + value : value;
  };

  // csv writes lines, each an array of values, every one ended by eol: LF
  // as Go writes it, or CRLF where a reader asks for that.
  BAN.csv = function (lines, eol) {
    var out = "";
    for (var i = 0; i < lines.length; i++) {
      out += lines[i].map(BAN.csvField).join(",") + eol;
    }
    return out;
  };
})(globalThis.BAN);
