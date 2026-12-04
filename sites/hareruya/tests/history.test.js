// The order history: the list read page by page, each order in range
// opened, one line each.

import { test, expect, describe } from "bun:test";
import { mount, listPages, orderPage, pastLast, LIST, ORDER } from "./panel.js";

const HEADER = "Order Number,Order Date,Status,Items,Item Total (JPY),Postage (JPY),Fee (JPY),Points Used,Total (JPY)";
const SHIPPED = ",Shipped,122,87780,4000,0,489,91291";
const lines = async (it) => (await it.file()).text.trim().split("\n");
const opened = (it) => it.asked.filter((u) => u.startsWith(ORDER)).map((u) => u.slice(ORDER.length));
const listed = (it) => it.asked.filter((u) => u.startsWith(LIST + "?"));

describe("the history", () => {
  test("shows on the order list alone, with the year picked", () => {
    const it = mount();
    expect(it.shown()).toBe(true);
    expect(it.window.document.querySelector(".ban-year").value).toBe(String(new Date().getFullYear()));
    expect(mount({ path: "/en/mypage/favorite" }).shown()).toBe(false);
    expect(mount({ path: "/ja/mypage/shopping_history" }).shown()).toBe(false);
  });

  test("every year opens every order, and saves one line each, newest first", async () => {
    const it = mount();
    it.choose("all");
    it.go();
    await it.done();
    const got = await lines(it);
    expect((await it.file()).name).toBe("hareruya-orders-all.csv");
    expect(got[0]).toBe(HEADER);
    expect(got[1]).toBe("09000001,2026-11-21" + SHIPPED);
    expect(got.length).toBe(11);
    expect(opened(it)).toEqual(["1000001", "1000002", "1000003", "1000004", "1000005", "1000006", "1000007", "1000008", "1000009", "1000010"]);
    expect(it.tip()).toBe("Saved hareruya-orders-all.csv: 10 orders");
  });

  test("a canceled order came to nothing", async () => {
    const it = mount();
    it.choose("all");
    it.go();
    await it.done();
    expect((await lines(it))[7]).toBe("09000007,2023-05-06,Canceled,0,0,0,0,0,0");
  });

  test("a year opens only its own orders, and stops at the first older one", async () => {
    const it = mount({ pages: listPages(3) });
    it.choose("2026");
    it.go();
    await it.done();
    expect((await lines(it)).length).toBe(7);
    expect(opened(it)).toEqual(["1000001", "1000002", "1000003", "1000004", "1000005", "1000006"]);
    expect(listed(it).length).toBe(3);
  });

  test("an earlier year passes over the newer orders", async () => {
    const it = mount();
    it.choose("2019");
    it.go();
    await it.done();
    expect(opened(it)).toEqual(["1000008", "1000009", "1000010"]);
    expect((await it.file()).name).toBe("hareruya-orders-2019.csv");
  });

  test("recent days are counted back from today", async () => {
    const it = mount({ pages: listPages(4, [0, 5, 29, 30, 31, 60, 200, 300, 400, 500]) });
    it.choose("days:30");
    it.go();
    await it.done();
    expect(opened(it)).toEqual(["1000001", "1000002", "1000003", "1000004"]);
    // The walk stops at the page holding the first older order.
    expect(listed(it)).toEqual([LIST + "?pageSize=100&page=1", LIST + "?pageSize=100&page=2"]);
    expect((await it.file()).name).toMatch(/^hareruya-orders-last-30-days-\d{4}-\d{2}-\d{2}\.csv$/);
  });

  test("reads the list page by page until it has every order the list holds", async () => {
    const it = mount({ pages: listPages(4) });
    it.choose("all");
    it.go();
    await it.done();
    expect(listed(it)).toEqual([LIST + "?pageSize=100&page=1", LIST + "?pageSize=100&page=2", LIST + "?pageSize=100&page=3"]);
    expect(opened(it).length).toBe(10);
  });

  test("a page that adds no order, short of the list's count, fails and saves nothing", async () => {
    const pages = listPages(4);
    pages[1] = pages[0];
    const it = mount({ pages });
    it.choose("all");
    it.go();
    await it.done();
    expect(listed(it).length).toBe(2);
    expect(opened(it)).toEqual([]);
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("Hareruya's list holds 10 orders, and only 4 could be found; nothing saved");
    expect(it.saved).toEqual([]);
  });

  test("a list whose count does not read fails and saves nothing, unless the range ends first", async () => {
    const pages = [...listPages(4), pastLast()].map((p) => p.replace("10 Items", "ten items"));
    const it = mount({ pages });
    it.choose("all");
    it.go();
    await it.done();
    expect(listed(it).length).toBe(4);
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe(it.HAB.NO_COUNT);
    expect(it.saved).toEqual([]);
    const ranged = mount({ pages });
    ranged.choose("2026");
    ranged.go();
    await ranged.done();
    expect((await ranged.file()).name).toBe("hareruya-orders-2026.csv");
  });

  test("leaves the amounts empty, and says why, for an order whose lines do not add up", async () => {
    const off = (doc) => (doc.querySelector("table.goodslist_ td.amt_").textContent = "¥ 1,700");
    const it = mount({ orders: { 1000002: orderPage("1000002", off) } });
    it.choose("all");
    it.go();
    await it.done();
    expect((await lines(it))[2]).toBe("09000002,2026-11-19,Shipped,122,,,,,");
    expect(it.tip()).toBe("Saved hareruya-orders-all.csv: 10 orders; no amounts for 09000002 (its lines do not come to its Item Total)");
  });

  test("leaves the amounts empty where the totals do not add up, or one is missing", () => {
    const { HAB, doc } = mount();
    const order = (change) => HAB.orderIn(doc(orderPage("1000001", change)));
    expect(HAB.cost(order((d) => (d.querySelectorAll("table.sales_ td")[4].textContent = "¥ 91,292")))).toEqual({ why: "its totals do not add up" });
    expect(HAB.cost(order((d) => d.querySelectorAll("table.sales_ tr")[2].remove()))).toEqual({ why: "no fee total" });
    expect(HAB.cost(order((d) => (d.querySelector("table.goodslist_ td.qty_").textContent = "?")))).toEqual({ why: "a line does not read" });
    expect(HAB.cost(order((d) => (d.querySelectorAll("table.sales_ th")[2].textContent = "Gift Wrap")))).toEqual({ why: "a total headed Gift Wrap" });
  });

  test("leaves out an order whose page is not the order, and says so", async () => {
    const it = mount({ orders: { 1000003: "<p>Sign in</p>" } });
    it.choose("all");
    it.go();
    await it.done();
    expect((await lines(it)).length).toBe(10);
    expect(it.tip()).toBe("Saved hareruya-orders-all.csv: 9 orders; 1 order unreadable, left out");
  });

  test("a page with no list says to sign in and saves nothing", async () => {
    const it = mount({ pages: ["<p>Sign in</p>"] });
    it.go();
    await it.done();
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe(it.HAB.NO_LIST);
    expect(it.saved).toEqual([]);
  });

  test("a challenge stops the read and says so", async () => {
    const it = mount({ answer: (url) => (url.includes("detail/1000002") ? Promise.resolve({ ok: false, status: 403, headers: { get: () => "challenge" } }) : null) });
    it.choose("all");
    it.go();
    await it.done();
    expect(it.tip()).toBe(it.HAB.CHALLENGE);
    expect(it.saved).toEqual([]);
  });

  test("no order in range says so, and saves nothing", async () => {
    const it = mount();
    it.choose("2024");
    it.go();
    await it.done();
    expect(it.tip()).toBe("No orders in that range");
    expect(it.saved).toEqual([]);
  });

  test("every order unreadable fails rather than saying there are none", async () => {
    const orders = Object.fromEntries(["1000008", "1000009", "1000010"].map((id) => [id, "<p>Sign in</p>"]));
    const it = mount({ orders });
    it.choose("2019");
    it.go();
    await it.done();
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("Nothing saved: 3 orders could not be read");
  });

  test("Escape stops the read, and nothing is saved", async () => {
    const it = mount();
    it.choose("all");
    it.go();
    it.escape();
    await it.settle();
    expect(it.busy()).toBe(false);
    expect(it.saved).toEqual([]);
    expect(opened(it)).toEqual([]);
  });

  test("waits PACE before each request after the first", async () => {
    const it = mount();
    it.HAB.PACE = 1000;
    it.choose("2019");
    it.go();
    await it.settle(500);
    expect(it.asked.length).toBe(1);
    await it.settle(1000);
    expect(it.asked.length).toBe(2);
    await it.done();
  });
});
