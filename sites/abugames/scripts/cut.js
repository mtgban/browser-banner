// Cuts a fixture from a saved page of ABU's order lists: only the list's
// section as src/read.js reads it, every order renumbered into a made-up
// range by its place on the list, and nothing of the account (the ship-to
// column is emptied; the rest of the page is not kept).

globalThis.CUT = (function () {
  "use strict";

  function text(el) {
    return el ? el.textContent.replace(/\s+/g, " ").trim() : "";
  }

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  // id is the made-up number of the order at place n on the list, from 0,
  // a buylist order's B kept.
  function id(real, n) {
    return (/^B/.test(real) ? "B" : "") + String(9000001 + n);
  }

  function cells(tr) {
    return Array.prototype.filter.call(tr.children, function (c) {
      return c.tagName === "TD" || c.tagName === "TH";
    });
  }

  function pager(group, shown) {
    var buttons = group.querySelectorAll("button");
    var out = "";
    for (var i = 0; i < buttons.length; i++) {
      out += "<button" + (buttons[i].disabled ? " disabled" : "") + ">" + esc(text(buttons[i])) + "</button>";
    }
    return '<div class="results-pagination"><div class="showningLine">' + esc(shown) + '</div><div class="btn-group"><input>' + out + "</div></div>\n";
  }

  // list cuts a saved list page.
  function list(doc) {
    var group = doc.querySelector("div.btn-group > input").parentElement;
    var current = 1;
    group.querySelectorAll("button").forEach(function (b) {
      if (b.disabled && /^\d+$/.test(text(b))) current = Number(text(b));
    });
    var tables = doc.querySelectorAll("div.panel > table.table.borderless");
    var bar = pager(group, text(doc.querySelector(".showningLine")));
    var out = '<!DOCTYPE html>\n<html><head><title>ABUGames</title></head><body>\n<section>\n<h5 class="orderAmount">' + esc(text(doc.querySelector("h5.orderAmount"))) + "</h5>\n" + bar;
    for (var i = 0; i < tables.length; i++) {
      var trs = tables[i].querySelectorAll("tr");
      var head = cells(trs[0]).map(text);
      var row = cells(trs[1]).map(text);
      row[0] = id(row[0], (current - 1) * 15 + i);
      head.forEach(function (h, j) {
        if (/ship to/i.test(h)) row[j] = "";
      });
      out += '<div class="panel panel-default"><table class="table borderless"><thead><tr>' +
        head.map(function (h) { return "<td>" + esc(h) + "</td>"; }).join("") + "</tr></thead><tbody><tr>" +
        row.map(function (c) { return "<td>" + esc(c) + "</td>"; }).join("") + "</tr></tbody></table></div>\n";
    }
    return out + bar + "</section>\n</body></html>\n";
  }

  return { id: id, list: list };
})();
