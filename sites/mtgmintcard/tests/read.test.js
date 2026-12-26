// MTGMintCard's pages read into plain records.

import { test, expect, describe } from "bun:test";
import { mount, page, text, SALE } from "./panel.js";

const it = mount({ here: "" });
const { MMCB } = it;
const doc = (name, change) => it.doc(page(name, change));
const rows = (d) => [...d.querySelectorAll("table tr")];

// row is a table row of cells, the first spanning span columns, put after
// the row at.
function row(at, cells, span = 1) {
  const d = at.ownerDocument;
  const tr = d.createElement("tr");
  cells.forEach((words, i) => {
    const td = d.createElement("td");
    td.textContent = words;
    if (!i && span > 1) td.setAttribute("colspan", String(span));
    tr.appendChild(td);
  });
  at.after(tr);
}

describe("dates and money", () => {
  test("a date is month, day and year, and a day of that month", () => {
    expect(MMCB.date("Mar 02, 2026")).toEqual({ year: 2026, month: 3, day: 2 });
    expect(MMCB.date("Feb 29, 2024")).toEqual({ year: 2024, month: 2, day: 29 });
    expect(MMCB.date("Feb 29, 2026")).toBe(null);
    expect(MMCB.date("Mar 2, 2026")).toBe(null);
    expect(MMCB.date("March 02, 2026")).toBe(null);
  });

  test("money is dollars and cents, a minus before the dollar sign", () => {
    expect(MMCB.money("$1,234.56")).toBe(123456);
    expect(MMCB.money(" $0.39 ")).toBe(39);
    expect(MMCB.money("-$17.98")).toBe(-1798);
    expect(MMCB.money("17.98")).toBe(null);
    expect(MMCB.money("$-17.98")).toBe(null);
    expect(MMCB.money("")).toBe(null);
  });
});

describe("the history's page", () => {
  test("lists purchases and sales together, newest first", () => {
    const read = MMCB.readList(doc("list-first.html"));
    expect(read.unreadable).toBe(0);
    expect(read.count).toBe(null);
    expect(read.orders.map((o) => o.type[0] + o.id).join(" ")).toBe("P700001 P700002 B700003 B700004 B700005 B700006 P700007 B700008 P700009 P700010");
    expect(read.orders[0]).toEqual({ id: "700001", type: "Purchase", date: { year: 2026, month: 11, day: 26 } });
  });

  test("counts a record whose link, number, type or date does not read", () => {
    const d = doc("list-first.html", (x) => {
      const r = rows(x);
      r[1].cells[3].querySelector("a").setAttribute("href", "/account-history-info?order_id=700099");
      r[2].cells[3].querySelector("a").setAttribute("href", SALE + "?order_id=700002");
      r[3].cells[1].textContent = "Trade";
      r[4].cells[2].textContent = "7000a4";
      r[5].cells[0].textContent = "Feb 30, 2026";
    });
    const read = MMCB.readList(d);
    expect(read.unreadable).toBe(5);
    expect(read.orders.map((o) => o.id)).toEqual(["700006", "700007", "700008", "700009", "700010"]);
  });

  test("refuses a page with no history on it", () => {
    expect(() => MMCB.readList(it.doc("<p>Please log in</p>"))).toThrow(MMCB.NO_LIST);
    expect(() => MMCB.readList(doc("list-first.html", (x) => (rows(x)[0].cells[5].textContent = "Amount")))).toThrow(MMCB.NO_LIST);
  });

  test("names the next page, by its link's title before or after the page's script", () => {
    expect(MMCB.nextURL(doc("list-first.html"))).toBe("/account-order-history?page=2");
    expect(MMCB.nextURL(doc("list-last.html"))).toBe("");
    const raw = doc("list-first.html", (x) => {
      const next = x.querySelector('[data-original-title=" Next Page "]');
      next.removeAttribute("data-original-title");
      next.setAttribute("title", " Next Page ");
    });
    expect(MMCB.nextURL(raw)).toBe("/account-order-history?page=2");
  });
});

describe("the history's pager", () => {
  test("is refused where it names no next page and does not end in a disabled link", () => {
    const renamed = (x) => x.querySelector('[data-original-title=" Next Page "]').setAttribute("data-original-title", "Older");
    expect(() => MMCB.nextURL(doc("list-first.html", renamed))).toThrow(MMCB.NO_PAGER);
  });

  test("is no more pages where the history draws none", () => {
    expect(MMCB.nextURL(doc("list-last.html", (x) => x.querySelector(".pagination").remove()))).toBe("");
  });
});

describe("a purchase's page", () => {
  test("reads its number, date, status, lines and totals", () => {
    const tracked = doc("order-plain.html", (x) => (x.querySelectorAll("dd")[2].innerHTML = "Shipped by USPS<br>[Tracking #: <a>0000</a>]"));
    expect(MMCB.orderIn(tracked).status).toBe("Shipped by USPS");
    const o = MMCB.orderIn(doc("order-plain.html"));
    expect([o.number, o.status, o.why]).toEqual(["700001", "Shipped by USPS", ""]);
    expect(o.date).toEqual({ year: 2026, month: 11, day: 26 });
    expect(o.lines.length).toBe(5);
    expect(o.lines[0]).toEqual({ product: "313313", title: "Duskmantle Guildmage", edition: "Gatecrash", language: "English", material: "Regular", condition: "NM", unit: 39, quantity: 8, total: 312 });
    expect(o.totals).toEqual({ subtotal: 2126, copies: 34, shipping: 350, total: 2476, earned: 106 });
  });

  test("reads a coupon's amount and percent, and a pickup as shipping", () => {
    expect(MMCB.orderIn(doc("order-coupon.html")).totals).toEqual({ subtotal: 35959, copies: 131, discount: 1798, percent: 5, shipping: 850, total: 35011, earned: 431 });
    expect(MMCB.orderIn(doc("order-pickup.html")).totals.shipping).toBe(50);
  });

  test("says which total does not read, or is not one it knows", () => {
    const at = (n) => (x) => [...x.querySelectorAll("td[colspan]")][n];
    expect(MMCB.orderIn(doc("order-plain.html", (x) => (at(0)(x).textContent = "Handling:"))).why).toBe("a total headed Handling:");
    const refund = (x) => row(at(0)(x).parentNode, ["Coupon Code (X) 5% off:", "$1.00"], 8);
    expect(MMCB.orderIn(doc("order-plain.html", refund)).why).toBe("a total headed Coupon Code (X) 5% off:");
    expect(MMCB.orderIn(doc("order-plain.html", (x) => (at(1)(x).nextElementSibling.textContent = "free"))).why).toBe("Total: does not read");
    expect(MMCB.orderIn(doc("order-plain.html", (x) => (rows(x)[6].cells[8].textContent = "")))).toMatchObject({ why: "Sub Total does not read" });
    expect(MMCB.orderIn(doc("order-plain.html", (x) => row(rows(x).pop(), ["Note", "x"]))).why).toBe("a row that does not read");
  });

  test("reads a second coupon as no percent", () => {
    const d = doc("order-coupon.html", (x) => {
      const coupon = [...x.querySelectorAll("td[colspan]")].find((td) => td.textContent.startsWith("Coupon"));
      row(coupon.parentNode, ["Coupon Code (X) 5% off:", "-$1.00"], 8);
    });
    expect(MMCB.orderIn(d).totals).toMatchObject({ discount: 1898, percent: null });
  });

  test("refuses a page with no purchase, a sale's, or another record's", () => {
    expect(() => MMCB.orderIn(it.doc("<p>Please log in</p>"))).toThrow(MMCB.NO_ORDER);
    expect(() => MMCB.orderIn(doc("sale-graded.html"))).toThrow(MMCB.NO_ORDER);
    expect(() => MMCB.orderIn(doc("order-plain.html"), "700002")).toThrow(MMCB.NO_ORDER);
    expect(MMCB.orderIn(doc("order-plain.html"), "700001").number).toBe("700001");
  });

  test("refuses a purchase's table in another shape", () => {
    expect(() => MMCB.orderIn(doc("order-plain.html", (x) => (x.querySelectorAll("th")[6].textContent = "Price")))).toThrow(MMCB.NO_ORDER);
    expect(() => MMCB.saleIn(doc("sale-graded.html", (x) => (x.querySelectorAll("th")[5].textContent = "Price")))).toThrow(MMCB.NO_ORDER);
  });

  test("reads nothing of the account", () => {
    const d = doc("order-plain.html", (x) => x.querySelector(".col-sm-4").insertAdjacentHTML("beforeend", "<dl><dt>Customer Name</dt><dd>Someone</dd></dl>"));
    expect(d.querySelectorAll("dl").length).toBe(4);
    expect(JSON.stringify(MMCB.orderIn(d))).not.toContain("Someone");
  });
});

describe("a sale's page", () => {
  test("reads each line's copies, one grade each, and both columns of totals", () => {
    const s = MMCB.saleIn(doc("sale-graded.html"));
    expect([s.number, s.status, s.why]).toEqual(["700004", "Verified", ""]);
    expect(s.lines.every((l) => l.grades.length === l.quantity)).toBe(true);
    expect(s.offer).toEqual({ subtotal: 12980, total: 12980, bonus: 1298, credit: 14278 });
    expect(s.graded).toEqual({ subtotal: 9980, total: 9980, bonus: 998, credit: 10978 });
    const grades = s.lines.flatMap((l) => l.grades.map((g) => g.grade));
    expect([...new Set(grades)].sort()).toEqual(["Missing", "New", "Played", "Poor", "Slightly Played"]);
  });

  test("says a row that does not read", () => {
    const d = doc("sale-graded.html", (x) => row(rows(x).pop(), ["Fee", "$1.00"]));
    expect(MMCB.saleIn(d).why).toBe("a row that does not read");
    const t = doc("sale-graded.html", (x) => ([...x.querySelectorAll("td")].find((td) => td.textContent === "Total Store Credit:").nextElementSibling.textContent = "lots"));
    expect(MMCB.saleIn(t).why).toBe("credit does not read");
  });

  test("refuses a page with no sale, a purchase's, or another record's", () => {
    expect(() => MMCB.saleIn(it.doc(text("order-plain.html")))).toThrow(MMCB.NO_ORDER);
    expect(() => MMCB.saleIn(doc("sale-graded.html"), "700001")).toThrow(MMCB.NO_ORDER);
  });
});
