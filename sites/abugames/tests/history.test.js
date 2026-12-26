// A list's panel: the walk through the app's pages, one line an order.

import { test, expect, describe } from "bun:test";
import { mount, listed, dated, PATHS } from "./panel.js";

const lines = async (it) => (await it.file()).text.trim().split("\n");

async function save(choice, options) {
  const it = mount(options);
  it.choose(choice);
  it.download();
  await it.done();
  return it;
}

describe("the panels", () => {
  test("show on each list alone", () => {
    expect(mount().shown()).toBe(true);
    expect(mount({ kind: "buylist" }).shown()).toBe(true);
    for (const path of ["/account/orders/completed", "/account/info", "/", "/account/orders/list/2"]) {
      expect(mount({ path }).shown()).toBe(false);
    }
  });

  test("follow the app's address", async () => {
    const it = mount({ path: "/account/info" });
    it.go(PATHS.buylist);
    await it.settle(600);
    expect(it.shown()).toBe(true);
    expect(it.tip()).toBe("Save your buylist orders as CSV, one line per buylist order");
    it.go(PATHS.orders);
    await it.settle(600);
    expect(it.tip()).toBe("Save your orders as CSV, one line per order");
    it.go("/magic-the-gathering");
    await it.settle(600);
    expect(it.shown()).toBe(false);
  });

  test("offer every year since the first order", () => {
    const years = [...mount().window.document.querySelectorAll(".ban-year option")].map((o) => o.value);
    expect(years.slice(0, 4)).toEqual(["days:30", "days:90", "days:120", "all"]);
    expect(years[years.length - 1]).toBe("2018");
  });
});

describe("the walk", () => {
  test("every year reads every page and saves one line an order", async () => {
    const it = await save("all");
    const got = await lines(it);
    expect((await it.file()).name).toBe("abu-orders-all.csv");
    expect(got[0]).toBe("Order Number,Order Date,Status,Total,Points");
    expect(got[1]).toBe("9000001,2026-11-18,SHIPPED,543.41,0");
    expect(got[13]).toBe("9000013,2025-11-16,SHIPPED,188.68,188.68");
    expect(got.length).toBe(25);
    expect(it.presses).toEqual([2]);
    expect(it.heading()).toBe("ABU BANner - 24 orders✓");
    expect(it.tip()).toBe("Saved abu-orders-all.csv: 24 orders");
  });

  test("writes points as the store does, below nothing too", async () => {
    const rows = listed("orders");
    rows[1] = [...rows[1].slice(0, 5), " -9.4100000000001"];
    expect((await lines(await save("all", { rows })))[2]).toBe("9000002,2026-10-30,SHIPPED,284.59,-9.4100000000001");
  });

  test("saves the buylist's orders with how each was paid", async () => {
    const it = await save("all", { kind: "buylist" });
    const got = await lines(it);
    expect((await it.file()).name).toBe("abu-buylist-all.csv");
    expect(got[0]).toBe("Buylist Number,Buylist Date,Status,Total,Payment Type");
    expect(got[1]).toBe("B9000001,2026-11-29,Cancelled,1192.50,Trade");
    expect(got.length).toBe(30);
    expect(it.tip()).toBe("Saved abu-buylist-all.csv: 29 buylist orders");
  });

  test("a year stops at the first older order, pressing nothing more", async () => {
    const it = await save("2026");
    expect((await lines(it)).length).toBe(9);
    expect(it.presses).toEqual([]);
    expect((await it.file()).name).toBe("abu-orders-2026.csv");
  });

  test("an earlier year passes over the newer orders", async () => {
    const it = await save("2019", { kind: "buylist" });
    expect((await lines(it)).slice(1).map((l) => l.split(",")[0])).toEqual(["B9000211", "B9000212", "B9000213", "B9000214", "B9000215", "B9000216", "B9000217", "B9000218"]);
    expect(it.presses).toEqual([2]);
  });

  test("recent days are counted back from today", async () => {
    const days = [0, 5, 29, 30, 31, 60];
    const rows = listed("orders").map((cells, i) => [cells[0], i < days.length ? dated(days[i]) : dated(400 + i), ...cells.slice(2)]);
    const it = await save("days:30", { rows });
    expect((await lines(it)).slice(1).map((l) => l.split(",")[0])).toEqual(["9000001", "9000002", "9000003", "9000004"]);
    expect((await it.file()).name).toMatch(/^abu-orders-last-30-days-\d{4}-\d{2}-\d{2}\.csv$/);
  });

  test("starts from the first page, whichever the app shows", async () => {
    const it = await save("all", { start: 2 });
    expect(it.presses).toEqual([1, 2]);
    expect((await lines(it)).length).toBe(25);
  });

  test("waits PACE before each page after the first", async () => {
    const it = mount({ per: 10 });
    it.ABUB.PACE = 1000;
    it.choose("all");
    it.download();
    await it.settle(500);
    expect(it.presses).toEqual([]);
    await it.settle(1000);
    expect(it.presses).toEqual([2]);
    await it.done();
    expect(it.presses).toEqual([2, 3]);
  });

  test("an older order before a newer one fails, and saves nothing", async () => {
    const rows = listed("orders");
    [rows[3], rows[4]] = [rows[4], rows[3]];
    const it = await save("all", { rows });
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe(it.ABUB.NOT_NEWEST);
    expect(it.saved).toEqual([]);
  });

  test("an order on two pages fails, and saves nothing", async () => {
    const rows = listed("orders");
    rows[15] = [...rows[14]];
    const it = await save("all", { rows });
    expect(it.tip()).toBe(it.ABUB.MOVED);
    expect(it.saved).toEqual([]);
  });

  test("a list short of its count fails, and saves nothing", async () => {
    const it = await save("all", { per: 12, count: 36 });
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("ABU's list holds 36 orders, and 24 could be found; nothing saved");
    expect(it.saved).toEqual([]);
  });

  test("a list whose count changes between pages fails", async () => {
    const it = await save("all", { count: (n) => (n === 1 ? 24 : 25) });
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe(it.ABUB.MOVED);
  });

  test("a next page the app does not draw fails in time, and saves nothing", async () => {
    const it = mount({ stuck: true });
    it.ABUB.DRAW_WAIT = 2000;
    it.choose("all");
    it.download();
    await it.done();
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe(it.ABUB.SLOW);
    expect(it.saved).toEqual([]);
  });

  // 45 orders, the first 35 of them this year's.
  const long = () => Array.from({ length: 45 }, (_, i) => [String(9200045 - i), i < 35 ? "2026-06-01 10:00:00" : "2025-06-01 10:00:00", "SHIPPED", "$1.00", "", "0"]);

  test("a page whose orders are not drawn yet is waited for", async () => {
    const it = await save("2026", { rows: long(), blank: true });
    expect(it.tip()).toBe("Saved abu-orders-2026.csv: 35 orders");
  });

  test("a page drawn in part is waited for", async () => {
    const it = await save("2026", { rows: long(), blank: true, part: () => 4 });
    expect(it.tip()).toBe("Saved abu-orders-2026.csv: 35 orders");
  });

  test("a first page not drawn yet is waited for", async () => {
    const it = await save("2026", { rows: long(), blank: "start" });
    expect(it.tip()).toBe("Saved abu-orders-2026.csv: 35 orders");
  });

  test("a page that stays short of its orders fails, and saves nothing", async () => {
    const it = mount({ rows: long(), blank: true, part: () => 4, blankFor: 60000 });
    it.ABUB.DRAW_WAIT = 2000;
    it.choose("2026");
    it.download();
    await it.done();
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("ABU's list holds 45 orders, and 19 could be found; nothing saved");
    expect(it.saved).toEqual([]);
  });

  test("a last page short of what is left fails, though the range ends on it", async () => {
    const it = mount({ rows: long().slice(0, 38), count: 45 });
    it.ABUB.DRAW_WAIT = 2000;
    it.choose("2026");
    it.download();
    await it.done();
    expect(it.failed()).toBe(true);
    expect(it.saved).toEqual([]);
  });

  test("the app going to its error page stops the walk, and the panel says why", async () => {
    const it = await save("all", { leave: 0 });
    expect(it.window.location.pathname).toBe("/error");
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe(it.ABUB.LEFT);
    await it.settle(600);
    expect(it.shown()).toBe(true);
    expect(it.saved).toEqual([]);
  });

  test("leaves out an order that does not read, and says so", async () => {
    const rows = listed("orders");
    rows[2] = [rows[2][0], "yesterday", ...rows[2].slice(2)];
    const it = await save("all", { rows });
    expect((await lines(it)).length).toBe(24);
    expect(it.tip()).toBe("Saved abu-orders-all.csv: 23 orders; 1 order unreadable, left out");
  });

  test("every order unreadable fails rather than saying there are none", async () => {
    const rows = Array.from({ length: 30 }, (_, i) => [String(9100001 + i), dated(i), "", "$1.00", "", "0"]);
    const it = await save("all", { rows });
    expect(it.failed()).toBe(true);
    expect(it.heading()).toBe("ABU BANner - 30 unreadable✗");
    expect(it.tip()).toBe("Nothing saved: 30 orders could not be read");
  });

  test("no order in range says so, and saves nothing", async () => {
    const rows = listed("orders").map((cells) => [cells[0], "2020-01-01 10:00:00", ...cells.slice(2)]);
    const it = await save("2026", { rows });
    expect(it.heading()).toBe("ABU BANner - no orders✓");
    expect(it.tip()).toBe("No orders in that range");
    expect(it.saved).toEqual([]);
  });

  test("a page with no list says to sign in", async () => {
    const it = mount({ drawn: false });
    it.download();
    await it.done();
    expect(it.tip()).toBe(it.ABUB.NO_LIST);
  });

  test("Escape stops the walk, and nothing is saved", async () => {
    const it = mount();
    it.ABUB.PACE = 1000;
    it.choose("all");
    it.download();
    await it.settle(100);
    it.escape();
    await it.settle(3000);
    expect(it.busy()).toBe(false);
    expect(it.presses).toEqual([]);
    expect(it.saved).toEqual([]);
  });

  test("the button is taken away while walking", async () => {
    const it = mount();
    it.ABUB.PACE = 1000;
    it.choose("all");
    it.download();
    await it.settle(100);
    it.download();
    await it.done();
    expect(it.presses).toEqual([2]);
    expect(it.saved.length).toBe(1);
  });
});
