// The panel on CardTrader's orders, an app that changes its address
// without a load.

import { test, expect, describe } from "bun:test";
import { mount } from "./panel.js";

const NONE = '<table class="orders__table"><tbody></tbody></table>';

describe("the panel", () => {
  test("is headed CT and offers the history and the order shown", () => {
    const it = mount();
    expect(it.heading()).toBe("CT BANner");
    expect(it.button(".ban-send").disabled).toBe(false);
    expect(it.tip()).toBe("Load ids, once, for the order shown, then Send to BAN or save its cards as CSV; Download CSV saves your Done orders in range");
  });

  test("offers no order where the page shows none", () => {
    const it = mount({ path: "/en-EU/orders/buyer_paid", html: NONE });
    expect(it.button(".ban-send").disabled).toBe(true);
    expect(it.button(".ban-csv").disabled).toBe(true);
    expect(it.button(".ban-ids").disabled).toBe(true);
    expect(it.tip()).toBe("Download CSV saves your Done orders in range, one line each; open an order to send it to BAN");
  });

  test("follows the order the app opens", async () => {
    const it = mount({ path: "/en-EU/orders/buyer_paid", html: NONE });
    it.visit("/en-EU/orders/1000002");
    await it.settle();
    expect(it.button(".ban-send").disabled).toBe(false);
    it.csv();
    await it.done();
    expect(it.asked.map((a) => a.path)).toEqual(["/en-EU/orders/1000002.json"]);
  });

  test("goes when the app leaves the orders, and comes back with them", async () => {
    const it = mount();
    it.visit("/en-EU/cards/258168");
    await it.settle();
    expect(it.shown()).toBe(false);
    it.visit("/en-EU/orders/buyer_done");
    await it.settle();
    expect(it.shown()).toBe(true);
  });

  test("keeps every path's locale", async () => {
    const it = mount({ path: "/it-IT/orders/1000003" });
    it.csv();
    await it.done();
    expect(it.asked.map((a) => a.path)).toEqual(["/it-IT/orders/1000003.json"]);
  });

  test("Escape stops a walk", async () => {
    const it = mount({ perPage: 5 });
    it.choose("all");
    it.history();
    await it.settle(50);
    it.escape();
    await it.settle(1000);
    expect(it.busy()).toBe(false);
    expect(it.asked.length).toBe(1);
    expect(it.saved.length).toBe(0);
  });

  test("runs one thing at a time", async () => {
    const it = mount();
    it.send();
    it.csv();
    await it.settle();
    expect(it.asked.filter((a) => /orders\/\d+\.json$/.test(a.path)).length).toBe(1);
    expect(it.saved.length).toBe(0);
  });
});

describe("the order shown", () => {
  const { CTB, window } = mount();
  const doc = (html) => new window.DOMParser().parseFromString(html, "text/html");

  test("is the one the address names", () => {
    expect(CTB.shownOrder(doc(""), "/en-EU/orders/40683607")).toBe("40683607");
  });

  test("or the list's highlighted row", () => {
    expect(CTB.shownOrder(doc('<table><tr id="order-7" class="orders__row orders__row--active"></tr></table>'), "/en-EU/orders/buyer_done")).toBe("7");
  });

  test("or none", () => {
    expect(CTB.shownOrder(doc('<table><tr id="order-7" class="orders__row"></tr></table>'), "/en-EU/orders/buyer_done")).toBe("");
  });
});

describe("the paths", () => {
  const { CTB } = mount();

  test("carry the page's locale", () => {
    expect(CTB.locale("/en-EU/orders/buyer_done")).toBe("/en-EU");
    expect(CTB.locale("/orders/buyer_done")).toBe("");
  });

  test("ask the Done tab from its one bound", () => {
    expect(CTB.listURL("/en-EU", 2, "2025-01-01")).toBe("/en-EU/orders/buyer_done.json?filter%5Bcreated_at_date_gteq%5D=2025-01-01&page=2");
    expect(CTB.listURL("/en-EU", 1, "")).toBe("/en-EU/orders/buyer_done.json?page=1");
  });
});
