// The pages read: the order list, and an order's own page.

import { test, expect, describe } from "bun:test";
import { mount, listPages, orderPage } from "./panel.js";

const it = mount();
const { HAB } = it;

describe("a date, an amount and a status", () => {
  test("a date is month, day and year, and a day of that month", () => {
    expect(HAB.date("11/21/2026")).toEqual({ year: 2026, month: 11, day: 21 });
    expect(HAB.date("02/30/2026")).toBe(null);
    expect(HAB.date("13/01/2026")).toBe(null);
    expect(HAB.date("2026/11/21")).toBe(null);
  });

  test("yen and points are whole numbers, grouped or not", () => {
    expect([HAB.yen("¥ 91,291"), HAB.yen("¥ 0"), HAB.yen("¥1600")]).toEqual([91291, 0, 1600]);
    expect([HAB.yen("¥ 1.234"), HAB.yen("1,600"), HAB.yen("¥ 12,34")]).toEqual([null, null, null]);
    expect([HAB.points("1,001 Points"), HAB.points("0 Points"), HAB.points("¥ 5")]).toEqual([1001, 0, null]);
  });

  test("a status is the progress picture's, and none for a picture it does not know", () => {
    const at = (src) => it.doc('<div class="x"><img src="' + src + '"></div>').querySelector(".x");
    expect(HAB.statusOf(at("/en/assets/img/sys_en/shopping_status_5.gif"))).toBe("Shipped");
    expect(HAB.statusOf(at("/en/assets/img/sys_en/shopping_status_3.gif"))).toBe("Canceled");
    expect(HAB.statusOf(at("/en/assets/img/sys_en/shopping_status_4.gif"))).toBe("");
    expect(HAB.statusOf(null)).toBe("");
  });
});

describe("the order list", () => {
  test("reads every order: its page, number, date and status, and how many the list holds", () => {
    const read = HAB.readList(it.doc(listPages()[0]));
    expect(read.count).toBe(10);
    expect(read.unreadable).toBe(0);
    expect(read.orders.length).toBe(10);
    expect(read.orders[0]).toEqual({ id: "1000001", number: "09000001", date: { year: 2026, month: 11, day: 21 }, status: "Shipped" });
    expect(read.orders.map((o) => o.status).filter((s) => s === "Canceled").length).toBe(2);
  });

  test("counts an order with no page, number or date", () => {
    const doc = it.doc(listPages()[0]);
    const entries = doc.querySelectorAll("li.ec-orderHistory__list__item:not(.ec-orderHistory__list__item--th)");
    entries[0].querySelector(".ec-orderHistory__list__item__id a").removeAttribute("href");
    entries[1].querySelector(".ec-orderHistory__list__item__id a").textContent = "pending";
    entries[2].querySelector(".ec-orderHistory__list__item__date .ec-orderHistory__list__item__content__rightSideInSp").textContent = "soon";
    const read = HAB.readList(doc);
    expect([read.orders.length, read.unreadable]).toEqual([7, 3]);
  });

  test("is refused on a page with no list", () => {
    expect(() => HAB.readList(it.doc("<p>Sign in</p>"))).toThrow(HAB.NO_LIST);
  });
});

describe("an order's page", () => {
  test("reads its number, date, status, lines and totals", () => {
    const o = HAB.orderIn(it.doc(orderPage()));
    expect([o.number, o.date, o.status, o.why]).toEqual(["09000001", { year: 2026, month: 11, day: 21 }, "Shipped", ""]);
    expect(o.lines.length).toBe(47);
    expect(o.lines[0]).toEqual({ title: "【EN/NM】(121)《アエリド・コンストラリ/Aerid Konstrari》[FRA] 金R", quantity: 8, yen: 1600 });
    expect(o.totals).toEqual({ items: 87780, postage: 4000, fee: 0, points: 489, total: 91291, earned: 872 });
  });

  test("is refused with no order on it, or another order than the one asked for", () => {
    expect(() => HAB.orderIn(it.doc("<p>Sign in</p>"))).toThrow(HAB.NO_ORDER);
    expect(() => HAB.orderIn(it.doc(orderPage()), "09000002")).toThrow(HAB.NO_ORDER);
    expect(HAB.orderIn(it.doc(orderPage()), "09000001").number).toBe("09000001");
  });

  test("says which total it does not know, or cannot read", () => {
    const relabel = (doc) => (doc.querySelectorAll("table.sales_ th")[2].textContent = "Gift Wrap");
    expect(HAB.orderIn(it.doc(orderPage("1000001", relabel))).why).toBe("a total headed Gift Wrap");
    const garble = (doc) => (doc.querySelectorAll("table.sales_ td")[1].textContent = "¥ 4.000");
    expect(HAB.orderIn(it.doc(orderPage("1000001", garble))).why).toBe("Postage does not read");
  });

  test("keeps a line whose count or amount does not read, as unknown", () => {
    const garble = (doc) => {
      doc.querySelector("table.goodslist_ td.qty_").textContent = "eight";
      doc.querySelectorAll("table.goodslist_ td.amt_")[1].textContent = "free";
    };
    const o = HAB.orderIn(it.doc(orderPage("1000001", garble)));
    expect([o.lines[0].quantity, o.lines[1].yen]).toEqual([null, null]);
  });
});
