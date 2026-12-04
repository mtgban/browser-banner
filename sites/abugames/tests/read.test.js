// src/read.js: a list as the app draws it.

import { test, expect, describe } from "bun:test";
import { mount, text } from "./panel.js";

const { ABUB, doc } = mount({ path: "/account" });
const page = (name, change) => {
  const d = doc(text(name));
  if (change) change(d);
  return d;
};
const cell = (d, row, n) => d.querySelectorAll("tbody tr")[row].querySelectorAll("td")[n];

describe("listIn", () => {
  test("reads an order list's count, page, orders and next page", () => {
    const l = ABUB.listIn(page("orders-1.html"), "orders");
    expect(l.count).toBe(114);
    expect(l.page).toBe(1);
    expect(l.next !== null).toBe(true);
    expect(l.rows.length).toBe(15);
    expect(l.rows[0]).toEqual({ number: "9000001", placed: "2026-11-18 13:17:50", date: { year: 2026, month: 11, day: 18 }, status: "SHIPPED", total: 54341, points: "0" });
    expect(l.rows[12].points).toBe("188.68");
  });

  test("signs a page by its orders' numbers as written, read or not", () => {
    const l = ABUB.listIn(page("orders-1.html", (d) => (cell(d, 0, 2).textContent = "")), "orders");
    expect(l.rows[0]).toBe(null);
    expect(l.sign.split(",").slice(0, 2)).toEqual(["9000001", "9000002"]);
  });

  test("reads a buylist's orders and how each was paid", () => {
    const l = ABUB.listIn(page("buylist-1.html"), "buylist");
    expect(l.count).toBe(224);
    expect(l.rows[0]).toEqual({ number: "B9000001", placed: "2026-11-29 12:10:16", date: { year: 2026, month: 11, day: 29 }, status: "Cancelled", total: 119250, payment: "Trade" });
  });

  test("the last page has no next one", () => {
    const l = ABUB.listIn(page("buylist-15.html"), "buylist");
    expect([l.page, l.next, l.rows.length]).toEqual([15, null, 14]);
    expect(ABUB.listIn(page("orders-8.html"), "orders").next).toBe(null);
  });

  test("an order whose number, time, status, total or points do not read does not read", () => {
    const changes = [
      (d) => (cell(d, 0, 0).textContent = "B9000001"),
      (d) => (cell(d, 0, 1).textContent = "2026-11-18"),
      (d) => (cell(d, 0, 2).textContent = " "),
      (d) => (cell(d, 0, 3).textContent = "543.41 USD"),
      (d) => (cell(d, 0, 5).textContent = "1,000"),
      (d) => cell(d, 0, 5).remove(),
      (d) => (d.querySelectorAll("thead td")[4].textContent = "payment type"),
    ];
    for (const change of changes) {
      expect(ABUB.listIn(page("orders-1.html", change), "orders").rows[0]).toBe(null);
    }
  });

  test("takes points as the store writes them, below nothing too", () => {
    for (const [said, got] of [[" -35.57", "-35.57"], ["-9.4100000000001", "-9.4100000000001"], ["0.00", "0.00"]]) {
      expect(ABUB.listIn(page("orders-1.html", (d) => (cell(d, 0, 5).textContent = said)), "orders").rows[0].points).toBe(got);
    }
  });

  test("a buylist order with no payment type, or an order's number, does not read", () => {
    expect(ABUB.listIn(page("buylist-1.html", (d) => (cell(d, 0, 4).textContent = "")), "buylist").rows[0]).toBe(null);
    expect(ABUB.listIn(page("buylist-1.html", (d) => (cell(d, 0, 0).textContent = "9000001")), "buylist").rows[0]).toBe(null);
  });

  test("never reads the ship-to column", () => {
    const l = ABUB.listIn(page("orders-1.html", (d) => (cell(d, 0, 4).textContent = "A street")), "orders");
    expect(JSON.stringify(l.rows[0]).includes("street")).toBe(false);
  });

  test("refuses a page with no count of orders", () => {
    expect(() => ABUB.listIn(doc("<p>Sign in</p>"), "orders")).toThrow(ABUB.NO_LIST);
    expect(() => ABUB.listIn(page("orders-1.html", (d) => (d.querySelector("h5").textContent = "some orders")), "orders")).toThrow(ABUB.NO_LIST);
  });
});
