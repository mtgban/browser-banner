// The content script on TCGplayer's Message Center: the order number in a
// thread's heading made a link to the order history, which searches for it
// as a click on the history's own number does (SPECIFICATIONS.md section
// 3.1).

globalThis.TCGB = globalThis.TCGB || {};

(function (TCGB) {
  "use strict";

  var squeeze = TCGB.squeeze;

  // Any path under the Message Center, read as TCGplayer's server reads it:
  // any letter case, and slashes doubled or not.
  function onMessages(pathname) {
    var path = pathname.replace(/\/{2,}/g, "/").replace(/\/$/, "").toLowerCase();
    return path === "/myaccount/messagecenter" || path.indexOf("/myaccount/messagecenter/") === 0;
  }

  // details is the rows of the thread's Details box, the table under its
  // title.
  function details() {
    var titles = document.querySelectorAll(".messageCenterTitle");
    for (var i = 0; i < titles.length; i++) {
      var table = titles[i].nextElementSibling;
      if (squeeze(titles[i].textContent) === "Details" && table && table.tagName === "TABLE") {
        return table.querySelectorAll("tr");
      }
    }
    return [];
  }

  // orderYear is the year the thread's Details box dates the order in, when
  // that box names this same order, or "".
  function orderYear(id) {
    var number = "";
    var date = "";
    var rows = details();
    for (var i = 0; i < rows.length; i++) {
      var td = rows[i].querySelectorAll("td");
      if (td.length !== 2) {
        continue;
      }
      var label = squeeze(td[0].textContent);
      if (/Order Number:$/.test(label)) {
        number = squeeze(td[1].textContent);
      } else if (label === "Order Date:") {
        date = squeeze(td[1].textContent);
      }
    }
    var day = /^\d{2}\/\d{2}\/(\d{4})$/.exec(date);
    return number === id && day ? day[1] : "";
  }

  if (!onMessages(location.pathname)) {
    return;
  }
  var label = document.querySelector('label[for="ThreadType"]');
  var heading = document.getElementById("ThreadType");
  if (!label || !heading || squeeze(label.textContent) !== "Order Number:") {
    return;
  }
  // The number is the heading's one text node; anything else is left be.
  var node = heading.childNodes.length === 1 && heading.firstChild.nodeType === 3 ? heading.firstChild : null;
  var id = node ? squeeze(node.textContent) : "";
  if (!TCGB.isOrderNumber(id)) {
    return;
  }
  var link = document.createElement("a");
  link.className = "ban-order";
  link.href = TCGB.searchLink(id, orderYear(id));
  link.textContent = id;
  node.replaceWith(link);
})(globalThis.TCGB);
