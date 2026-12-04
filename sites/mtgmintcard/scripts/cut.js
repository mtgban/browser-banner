// Cuts a fixture from one of MTGMintCard's pages, given as a parsed
// document: a purchase or a buylist sale. What the scripts read stays, renumbered and redated; the account's
// name, email, addresses, remarks, payment and tracking go. Plain script,
// so a page can run it as it is.

globalThis.CUT = (function () {
  "use strict";

  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  // The labels of a record's page that stay; every other one is the
  // account's.
  var KEPT = ["Sales Record", "Order Date", "Date", "Status"];

  function tidy(html) {
    return html.replace(/^[ \t]+/gm, "").replace(/[ \t]+$/gm, "").replace(/\n{2,}/g, "\n");
  }

  function id(n) {
    return String(700001 + n);
  }

  // date is record n's made-up date, as the pages print it: 37 days apart,
  // newest first from Nov 26, 2026.
  function date(n) {
    var d = new Date(Date.UTC(2026, 10, 26 - 37 * n));
    return MONTHS[d.getUTCMonth()] + " " + String(d.getUTCDate()).padStart(2, "0") + ", " + d.getUTCFullYear();
  }

  // status is a status's words, without the tracking number after them.
  function status(el) {
    return el.textContent.replace(/\s+/g, " ").replace(/\s*\[.*$/, "").trim();
  }

  // record keeps a purchase's or a sale's heading, the lines KEPT says, and
  // its table, as record n.
  function record(doc, n) {
    var main = doc.querySelector(".col-md-9");
    var kept = [];
    main.querySelectorAll("dl").forEach(function (dl) {
      var label = dl.querySelector("dt").textContent.trim();
      var dd = dl.querySelector("dd");
      if (KEPT.indexOf(label) < 0) {
        return;
      }
      dd.textContent = label === "Sales Record" ? id(n) : label === "Status" ? status(dd) : date(n);
      kept.push(dl.outerHTML);
    });
    var parts = [
      main.querySelector("h3").outerHTML,
      '<div class="row">\n<div class="col-sm-4">\n' + kept.join("\n") + "\n</div>\n</div>",
      main.querySelector("table").outerHTML,
    ];
    return tidy('<div class="col-md-9">\n' + parts.join("\n") + "\n</div>\n");
  }

  return { record: record, id: id, date: date };
})();
