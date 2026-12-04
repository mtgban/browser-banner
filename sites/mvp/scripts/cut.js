// Cuts a fixture from MVP's saved answers and pages: only what src/read.js
// reads, every order renumbered into a made-up range by its place on the
// list, and nothing of the account (the receiver, the email, the tracking,
// the shipping address, the payment).

globalThis.CUT = (function () {
  "use strict";

  // id is the made-up number of the order at place n on the list, from 0,
  // its kind's letter kept.
  function id(real, n) {
    return real.slice(0, 4) + String(9000001 + n);
  }

  function text(el) {
    return el ? el.textContent.replace(/\s+/g, " ").trim() : "";
  }

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  var KEEP = ["Id", "Date", "Status", "MainItem", "Total", "TotalPaid", "TotalDue"];

  // list cuts the list's answer, as JSON text.
  function list(answer) {
    var out = {
      DataList: answer.DataList.map(function (entry, n) {
        var kept = {};
        KEEP.forEach(function (k) {
          kept[k] = k === "Id" ? id(entry.Id, n) : entry[k];
        });
        return kept;
      }),
      OrginalCount: answer.OrginalCount,
      PageNumber: answer.PageNumber,
      PageSize: answer.PageSize,
      PagesCount: answer.PagesCount,
    };
    return JSON.stringify(out, null, 2) + "\n";
  }

  // order cuts an order's page as the order at place n on the list: its
  // table, and the invoice link that names it.
  function order(doc, n) {
    var link = doc.querySelector('a[href*="PrintInvoice?orderno="]');
    var real = /orderno=([A-Z0-9]+)/.exec(link.getAttribute("href"))[1];
    var rows = "";
    var body = doc.querySelectorAll("table.table-orders > tbody > tr");
    for (var i = 0; i < body.length; i++) {
      var cells = body[i].querySelectorAll(":scope > td");
      if (cells.length === 1) {
        rows += '<tr><td colspan="5" class="total-block">' + esc(text(cells[0]).replace(/[$\d.,]+$/, "")) + ' <span id="order_total">' + esc(text(cells[0].querySelector("span"))) + "</span></td></tr>\n";
        continue;
      }
      var a = cells[0].querySelector("a");
      var href = a ? a.getAttribute("href") : "";
      // A shipment's line names its tracking number.
      var title = /^\/Item\/GENERALADDSHIP\b/.test(href) ? "SHIPMENT" : text(cells[1]);
      rows += "<tr><td>" + (a ? '<a href="' + esc(href) + '" class="name size13">' + esc(text(a)) + "</a>" : "") + "</td>" +
        "<td>" + esc(title) + '</td><td class="text-c">' + esc(text(cells[2])) + "</td>" +
        "<td>" + esc(text(cells[3])) + "</td><td>" + esc(text(cells[4])) + "</td></tr>\n";
    }
    return '<!DOCTYPE html>\n<html><head><title>Order Details</title></head><body>\n' +
      '<span class="item-info"><a href="/PrintInvoice?orderno=' + id(real, n) + '" target="_blank">Print Invoice</a></span>\n' +
      '<table class="table-orders">\n<thead><tr><td>SKU</td><td>Item Name</td><td>#</td><td>Price</td><td>Total</td></tr></thead>\n<tbody>\n' +
      rows + "</tbody>\n</table>\n</body></html>\n";
  }

  return { id: id, list: list, order: order };
})();
