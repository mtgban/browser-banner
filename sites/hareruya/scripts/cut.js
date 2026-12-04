// Cuts a fixture from one of Hareruya's pages, given as a parsed document:
// the order list, or an order. What the scripts read stays, renumbered and
// redated; the account's name, addresses, payment and delivery go. Plain
// script, so a page can run it as it is.

globalThis.CUT = (function () {
  "use strict";

  // Made-up dates, newest first, as the English pages print them.
  var DATES = ["11/21/2026", "11/19/2026", "10/26/2026", "10/13/2026", "05/26/2026", "05/05/2026", "05/06/2023", "10/21/2019", "10/15/2019", "10/09/2019"];

  // tidy drops the indentation and blank lines, which the page has plenty
  // of and the scripts never read.
  function tidy(html) {
    return html.replace(/^[ \t]+/gm, "").replace(/\n{2,}/g, "\n");
  }

  function id(n) {
    return String(1000001 + n);
  }

  function number(n) {
    return String(9000001 + n).padStart(8, "0");
  }

  // img keeps of a saved page's picture its file's name, which says an
  // order's status.
  function img(tag) {
    var m = /\ssrc="[^"?]*\/([^"/?]+)/.exec(tag);
    return m ? '<img data-src="' + m[1] + '">' : "<img>";
  }

  // file is a picture's file's name, from a page or a saved one.
  function file(el) {
    return (el.getAttribute("data-src") || el.getAttribute("src") || "").split("/").pop();
  }

  // list keeps the list and its count, every order renumbered and redated.
  function list(doc) {
    var ul = doc.querySelector("ul.ec-orderHistory__list");
    var count = doc.querySelector(".navipage_.top_");
    var n = 0;
    Array.prototype.forEach.call(ul.children, function (entry) {
      if (entry.classList.contains("ec-orderHistory__list__item--th")) {
        return;
      }
      entry.querySelectorAll("a[href]").forEach(function (a) {
        a.setAttribute("href", "https://www.hareruyamtg.com/en/mypage/shopping_history/detail/" + id(n));
      });
      entry.querySelector(".ec-orderHistory__list__item__id a").textContent = number(n);
      entry.querySelector(".ec-orderHistory__list__item__date .ec-orderHistory__list__item__content__rightSideInSp").textContent = DATES[n % DATES.length];
      entry.querySelectorAll("img").forEach(function (pic) {
        var name = file(pic);
        pic.removeAttribute("data-src");
        if (name) {
          pic.setAttribute("src", "/en/assets/img/sys_en/" + name.replace(/_\w{4}\.gif$/, ".gif"));
        }
      });
      n++;
    });
    return tidy('<div id="main_middle">\n' + count.outerHTML + "\n" + ul.outerHTML + "\n</div>\n");
  }

  // order keeps its heading table, progress picture, items and totals, as
  // order n of the list.
  function order(doc, n) {
    var head = doc.querySelector("table.formdetail_.order_");
    head.querySelectorAll("tr").forEach(function (tr) {
      var label = tr.querySelector("th").textContent.trim();
      var td = tr.querySelector("td");
      if (label === "Order ID") {
        td.textContent = number(n);
      } else if (td.textContent.trim()) {
        td.textContent = DATES[n % DATES.length];
      }
    });
    var pic = doc.querySelector(".processimage_ img");
    var status = pic ? file(pic) : "";
    var parts = [
      head.outerHTML,
      '<div class="rightfloat_ processimage_"><img src="/en/assets/img/sys_en/' + status + '"></div>',
      doc.querySelector("table.formlist_.goodslist_").outerHTML,
      doc.querySelector("table.formdetail_.sales_").outerHTML,
    ];
    return tidy('<div id="main_middle">\n' + parts.join("\n") + "\n</div>\n");
  }

  return { list: list, order: order, id: id, number: number, img: img };
})();
