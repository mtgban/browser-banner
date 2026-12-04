// The order list's panel: the list read page by page, one line an order.

import { test, expect, describe } from "bun:test";
import { mount, list, answers, dated } from "./panel.js";

const HEADER = "Order Number,Order Date,Status,Main Item,Total,Paid,Due";
const lines = async (it) => (await it.file()).text.trim().split("\n");
const listed = (it) => it.asked.filter((a) => a.url === "/GetOrders").map((a) => a.body.PageNumber);

async function save(choice, options) {
  const it = mount(options);
  it.choose(choice);
  it.go();
  await it.done();
  return it;
}

describe("the history", () => {
  test("shows on My Orders, with the year picked", () => {
    const it = mount();
    expect(it.shown()).toBe(true);
    expect(it.window.document.querySelector(".ban-year").value).toBe(String(new Date().getFullYear()));
    expect(mount({ path: "/myorders/" }).shown()).toBe(true);
    expect(mount({ path: "/MyAccount" }).shown()).toBe(false);
    expect(mount({ path: "/MyOrders/2" }).shown()).toBe(false);
  });

  test("offers every year since the first order", () => {
    const years = [...mount().window.document.querySelectorAll(".ban-year option")].map((o) => o.value);
    expect(years.slice(0, 4)).toEqual(["days:30", "days:90", "days:120", "all"]);
    expect(years[years.length - 1]).toBe("2019");
  });

  test("every year saves one line an order, newest first, and opens none", async () => {
    const it = await save("all");
    const got = await lines(it);
    expect((await it.file()).name).toBe("mvp-orders-all.csv");
    expect(got[0]).toBe(HEADER);
    expect(got[1]).toBe("ORDW9000001,2026-08-01,BLD,* FIRST FLASH * MTG The Hobbit Collector Booster...,682.66,682.66,0.00");
    expect(got[8]).toBe("ORDT9000008,2023-10-19,BLD,Magic Urza's Rage...,0.13,0.13,0.00");
    expect(got.length).toBe(25);
    expect(it.asked.map((a) => a.url)).toEqual(["/GetOrders"]);
    expect(it.heading()).toBe("MVP BANner - 24 orders✓");
    expect(it.tip()).toBe("Saved mvp-orders-all.csv: 24 orders");
  });

  test("asks for the list as the store's own page does, newest first", async () => {
    const it = await save("all");
    expect(it.asked[0]).toEqual({ url: "/GetOrders", method: "POST", body: { PageNumber: "1", PageSize: "250", SortBy: "Date", SortType: "desc" } });
  });

  test("a year saves its own orders alone", async () => {
    const it = await save("2025");
    expect((await lines(it)).slice(1).map((l) => l.split(",")[0])).toEqual(["ORDW9000003", "ORDW9000004", "ORDW9000005"]);
    expect((await it.file()).name).toBe("mvp-orders-2025.csv");
  });

  test("recent days are counted back from today", async () => {
    const days = [0, 5, 29, 30, 31, 60];
    const orders = list().map((e, i) => ({ ...e, Date: dated(i < days.length ? days[i] : 400 + i) }));
    const it = await save("days:30", { pages: answers(orders) });
    expect((await lines(it)).slice(1).map((l) => l.split(",")[0])).toEqual(["ORDW9000001", "ORDW9000002", "ORDW9000003", "ORDW9000004"]);
    expect((await it.file()).name).toMatch(/^mvp-orders-last-30-days-\d{4}-\d{2}-\d{2}\.csv$/);
  });

  test("reads the list page by page until it has every order", async () => {
    const it = await save("all", { pages: answers(list(), 10) });
    expect(listed(it)).toEqual(["1", "2", "3"]);
    expect((await lines(it)).length).toBe(25);
  });

  test("a list that changes between pages fails and saves nothing", async () => {
    const recount = answers(list(), 10);
    recount[1] = { ...recount[1], OrginalCount: 25 };
    const twice = answers(list(), 10);
    twice[1] = { ...twice[1], DataList: [twice[0].DataList[9], ...twice[1].DataList.slice(1)] };
    const short = answers(list(), 10);
    short[2] = { ...short[2], DataList: short[2].DataList.slice(1) };
    const unnamed = answers(list(), 10);
    unnamed[0] = { ...unnamed[0], DataList: [{ ...unnamed[0].DataList[0], Id: 7 }, ...unnamed[0].DataList.slice(1)] };
    for (const pages of [recount, twice, short, unnamed]) {
      const it = await save("all", { pages });
      expect(it.failed()).toBe(true);
      expect(it.tip()).toBe(it.MVPB.MOVED);
      expect(it.saved).toEqual([]);
    }
  });

  test("an answer that is no list says to sign in, and saves nothing", async () => {
    for (const answer of [new SyntaxError("Unexpected token <"), {}, { DataList: [], PagesCount: 0 }, { DataList: {}, OrginalCount: 0, PagesCount: 0 }]) {
      const it = await save("all", { pages: [answer] });
      expect(it.failed()).toBe(true);
      expect(it.tip()).toBe(it.MVPB.NO_LIST);
      expect(it.saved).toEqual([]);
    }
  });

  test("an empty list says there are no orders", async () => {
    const it = await save("all", { pages: answers([]) });
    expect(it.failed()).toBe(false);
    expect(it.heading()).toBe("MVP BANner - no orders✓");
    expect(it.tip()).toBe("No orders in that range");
    expect(it.saved).toEqual([]);
  });

  test("no order in range says so, and saves nothing", async () => {
    const it = await save("2018");
    expect(it.tip()).toBe("No orders in that range");
    expect(it.saved).toEqual([]);
  });

  test("leaves out an order that does not read, and says so", async () => {
    const orders = list();
    orders[2] = { ...orders[2], Total: "198.62" };
    orders[3] = { ...orders[3], Date: "2025-12-02" };
    const it = await save("all", { pages: answers(orders) });
    expect((await lines(it)).length).toBe(23);
    expect(it.tip()).toBe("Saved mvp-orders-all.csv: 22 orders; 2 orders unreadable, left out");
  });

  test("an order with no number, status or amount due does not read", () => {
    const { MVPB } = mount();
    const entry = list()[0];
    expect(MVPB.orderRow(entry)).not.toBe(null);
    for (const change of [{ Id: "ORDW 1" }, { Id: null }, { Status: " " }, { Status: 3 }, { TotalPaid: -1 }, { TotalDue: null }]) {
      expect(MVPB.orderRow({ ...entry, ...change })).toBe(null);
    }
    expect(MVPB.orderRow({ ...entry, MainItem: null }).item).toBe("");
  });

  test("every order unreadable fails rather than saying there are none", async () => {
    const orders = list().map((e) => ({ ...e, Status: "" }));
    const it = await save("all", { pages: answers(orders) });
    expect(it.failed()).toBe(true);
    expect(it.heading()).toBe("MVP BANner - 24 unreadable✗");
    expect(it.tip()).toBe("Nothing saved: 24 orders could not be read");
  });

  test("Escape stops the read, and nothing is saved", async () => {
    const it = mount({ pages: answers(list(), 10) });
    it.MVPB.PACE = 1000;
    it.choose("all");
    it.go();
    await it.settle(100);
    it.escape();
    await it.settle(2000);
    expect(it.busy()).toBe(false);
    expect(listed(it)).toEqual(["1"]);
    expect(it.saved).toEqual([]);
  });

  test("waits PACE before each page after the first", async () => {
    const it = mount({ pages: answers(list(), 10) });
    it.MVPB.PACE = 1000;
    it.choose("all");
    it.go();
    await it.settle(500);
    expect(it.asked.length).toBe(1);
    await it.settle(1000);
    expect(it.asked.length).toBe(2);
    await it.done();
    expect(it.asked.length).toBe(3);
  });

  test("the button is taken away while reading", async () => {
    const it = mount({ pages: answers(list(), 10) });
    it.MVPB.PACE = 1000;
    it.choose("all");
    it.go();
    await it.settle(100);
    it.go();
    await it.done();
    expect(listed(it)).toEqual(["1", "2", "3"]);
    expect(it.saved.length).toBe(1);
  });
});
