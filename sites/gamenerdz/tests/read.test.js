// An order's page read into its lines and totals.

import { test, expect, describe } from "bun:test";
import { mount, orderBody, line } from "./panel.js";

const it = mount();
const read = (change, id = "1000001") => it.GNB.orderIn(it.doc(orderBody(id, change)), id);

describe("a date", () => {
  test("is month, day and year, and a day of that month", () => {
    expect(it.GNB.date("Nov 25th 2026")).toEqual({ year: 2026, month: 11, day: 25 });
    expect(it.GNB.date("Feb 1st 2024")).toEqual({ year: 2024, month: 2, day: 1 });
    expect(it.GNB.date("Feb 30th 2024")).toBe(null);
    expect(it.GNB.date("Foo 3rd 2024")).toBe(null);
    expect(it.GNB.date("2024-02-01")).toBe(null);
  });
});

describe("money", () => {
  test("is dollars and cents, grouped or not, a credit with a minus", () => {
    expect(it.GNB.money("$680.08")).toBe(68008);
    expect(it.GNB.money("$1,680.08")).toBe(168008);
    expect(it.GNB.money("-$740.38")).toBe(-74038);
    expect(it.GNB.money("$0.5")).toBe(null);
    expect(it.GNB.money("680.08")).toBe(null);
  });
});

describe("an order's page", () => {
  test("is its number, status, date, what was left to pay, and its lines and totals", () => {
    const o = read();
    expect([o.number, o.status, o.date, o.total, o.lines.length, o.unreadable]).toEqual(["1000001", "Awaiting fulfillment", { year: 2026, month: 11, day: 25 }, 0, 71, 0]);
    expect(o.lines[0]).toEqual({ title: "Curse of Misfortunes (DKA-056) - Dark Ascension", quantity: 3, each: 72, product: "285863" });
    expect(o.totals).toEqual([["Subtotal", 68008], ["Tax", 6030], ["Store Credit", -74038]]);
  });

  test("lists its prices each, coming to the subtotal", () => {
    expect(it.GNB.listed(read())).toBe(68008);
  });

  test("takes a line's product from its picture, wherever the picture keeps it", () => {
    const o = read((doc) => {
      const img = line(doc, 0).querySelector("img");
      img.removeAttribute("src");
      img.setAttribute("srcset", "https://cdn11.bigcommerce.com/s-x/images/stencil/80w/products/111/2/a.png 80w");
      line(doc, 1).querySelector("img").remove();
    });
    expect([o.lines[0].product, o.lines[1].product]).toEqual(["111", ""]);
  });

  test("counts a line whose count or price does not read", () => {
    const o = read((doc) => {
      line(doc, 0).querySelector(".account-product-title").textContent = "Curse of Misfortunes (DKA-056) - Dark Ascension";
      line(doc, 1).querySelector(".account-product-price").textContent = "$2.1";
      line(doc, 2).querySelector(".account-product-title").textContent = "0 × Celes, Rune Knight (FIC-001) - Commander: FINAL FANTASY";
    });
    expect([o.lines.length, o.unreadable]).toEqual([68, 3]);
  });

  test("is refused with no order on it, or another order than the one asked for", () => {
    expect(() => it.GNB.orderIn(it.doc("<p>Sign in</p>"), "1000001")).toThrow(it.GNB.NO_ORDER);
    expect(() => it.GNB.orderIn(it.doc(orderBody("1000002")), "1000001")).toThrow(it.GNB.NO_ORDER);
    expect(() => read((doc) => doc.querySelector(".account-list").remove())).toThrow(it.GNB.NO_ORDER);
  });
});
