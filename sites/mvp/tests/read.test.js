// src/read.js: the list's dates and amounts, and an order's page.

import { test, expect, describe } from "bun:test";
import { mount, text } from "./panel.js";

const { MVPB, doc } = mount();
const order = (id, change) => {
  const d = doc(text("order-" + id + ".html"));
  if (change) change(d);
  return MVPB.orderIn(d, id);
};
const rows = (d) => d.querySelectorAll("table.table-orders > tbody > tr");
const cell = (d, row, n) => rows(d)[row].querySelectorAll("td")[n];

describe("listDate", () => {
  test("reads the day in the store's own time zone", () => {
    expect(MVPB.listDate("/Date(1785556800000)/")).toEqual({ year: 2026, month: 8, day: 1 });
    expect(MVPB.listDate("/Date(1764738000000)/")).toEqual({ year: 2025, month: 12, day: 3 });
    // A second before midnight in New York is still the day before.
    expect(MVPB.listDate("/Date(1785556799000)/")).toEqual({ year: 2026, month: 7, day: 31 });
  });

  test("refuses any other shape", () => {
    for (const bad of ["2026-08-01", "/Date(-1)/", "x/Date(1785556800000)/", "/Date(1785556800000)/x", "/Date(1785556800000+0000)/", "Date(1785556800000)", 1785556800000, null, undefined]) {
      expect(MVPB.listDate(bad)).toBe(null);
    }
  });
});

describe("listCents", () => {
  test("reads an amount the list gives as a number", () => {
    expect([682.66, 0.13, 118.7, 0, 1137.12, 12].map(MVPB.listCents)).toEqual([68266, 13, 11870, 0, 113712, 1200]);
  });

  test("refuses what is not plain dollars and cents", () => {
    for (const bad of [-1, 0.001, 0.1 + 0.2, 1e21, NaN, "682.66", null]) {
      expect(MVPB.listCents(bad)).toBe(null);
    }
  });
});

describe("orderIn", () => {
  test("reads an order's lines and totals", () => {
    expect(order("ORDW9000001")).toEqual({
      id: "ORDW9000001",
      lines: [{ sku: "CGM26HOBCLX", title: "* FIRST FLASH * MTG The Hobbit Collector Booster Box - 12 packs", ordered: 1, price: 68266, total: 68266 }],
      count: 1,
      total: 68266,
    });
  });

  test("takes the SKU from its link, not the text the store cuts short", () => {
    expect(order("ORDW9000006").lines[0].sku).toBe("CGM24DSKNBNDL");
  });

  test("counts what was ordered where only part has shipped", () => {
    const got = order("ORDW9000018");
    expect(got.lines.map((l) => l.ordered)).toEqual([2, 2, 3, 1]);
    expect(got.count).toBe(8);
  });

  test("reads a shipment's line, at no price and with no total", () => {
    const got = order("ORDW9000019");
    expect(got.lines[1]).toEqual({ sku: "GENERALADDSHIP", title: "SHIPMENT", ordered: 1, price: 0, total: 0 });
    expect(got.total).toBe(113712);
  });

  test("a line whose total is not its count times its price does not read", () => {
    expect(order("ORDW9000007", (d) => (cell(d, 1, 4).textContent = "$371.91")).lines[1]).toBe(null);
    expect(order("ORDW9000007", (d) => (cell(d, 1, 4).textContent = "")).lines[1]).toBe(null);
  });

  test("a line with no SKU, count, price or title does not read", () => {
    expect(order("ORDW9000001", (d) => cell(d, 0, 0).querySelector("a").setAttribute("href", "/Search/x")).lines).toEqual([null]);
    expect(order("ORDW9000001", (d) => (cell(d, 0, 2).textContent = "one")).lines).toEqual([null]);
    expect(order("ORDW9000001", (d) => (cell(d, 0, 3).textContent = "682.66 USD")).lines).toEqual([null]);
    expect(order("ORDW9000001", (d) => (cell(d, 0, 1).textContent = " ")).lines).toEqual([null]);
    expect(order("ORDW9000001", (d) => cell(d, 0, 4).remove()).lines).toEqual([null]);
  });

  test("refuses a page with no order, or another order", () => {
    expect(() => MVPB.orderIn(doc("<p>Sign in</p>"), "ORDW9000001")).toThrow(MVPB.NO_ORDER);
    expect(() => order("ORDW9000001", (d) => d.querySelector("table.table-orders").remove())).toThrow(MVPB.NO_ORDER);
    expect(() => MVPB.orderIn(doc(text("order-ORDW9000001.html")), "ORDW9000006")).toThrow(MVPB.NO_ORDER);
  });
});
