// The order history: purchases and sales read page by page, each record in
// range opened, one line each.

import { test, expect, describe } from "bun:test";
import { mount, page, record, dated, PAGES, LIST, ORDER, SALE } from "./panel.js";

const HEADER = "Record Number,Date,Type,Status,Copies,Subtotal,Discount,Shipping,Total,Store Credit,Offer";
const lines = async (it) => (await it.file()).text.trim().split("\n");
const opened = (it) => it.asked.filter((u) => !u.startsWith(LIST)).map((u) => u.split("=")[1]);
const listed = (it) => it.asked.filter((u) => u.startsWith(LIST));
const cell = (x, text) => [...x.querySelectorAll("td")].find((td) => td.textContent.trim() === text);

const history = (more) => mount({ path: LIST, ...more });

async function walk(choice, more) {
  const it = history(more);
  it.choose(choice);
  it.go();
  await it.done();
  return it;
}

describe("the history", () => {
  test("shows on the history, with the year picked", () => {
    const it = history();
    expect(it.shown()).toBe(true);
    expect(it.window.document.querySelector(".ban-year").value).toBe(String(new Date().getFullYear()));
  });

  test("every year opens every record on every page, and saves one line each, newest first", async () => {
    const it = await walk("all");
    const got = await lines(it);
    expect((await it.file()).name).toBe("mintcard-orders-all.csv");
    expect(got[0]).toBe(HEADER);
    expect(got.length).toBe(21);
    expect(listed(it)).toEqual([LIST + "?page=1", LIST + "?page=2"]);
    expect(opened(it).length).toBe(20);
    expect(it.asked[2]).toBe(ORDER + "?order_id=700001");
    expect(it.asked[4]).toBe(SALE + "?order_id=700003");
    expect(it.tip()).toBe("Saved mintcard-orders-all.csv: 20 orders");
  });

  test("saves nothing where the pager is not one it knows", async () => {
    const renamed = (x) => x.querySelector('[data-original-title=" Next Page "]').setAttribute("data-original-title", "Older");
    const it = await walk("all", { pages: [page("list-first.html", renamed), PAGES[1]] });
    expect(it.saved).toEqual([]);
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe(it.MMCB.NO_PAGER);
  });

  test("a purchase's line is its page's totals, after its coupon, with the credit it earned", async () => {
    const got = await lines(await walk("all"));
    expect(got[1]).toBe("700001,2026-11-26,Purchase,Shipped by USPS,34,21.26,0.00,3.50,24.76,1.06,");
    expect(got[2]).toBe("700002,2026-10-20,Purchase,Shipped by USPS,131,359.59,17.98,8.50,350.11,4.31,");
    expect(got[9]).toBe("700009,2026-02-03,Purchase,Pending,1,399.99,0.00,0.50,400.49,12.00,");
  });

  test("a cancelled purchase came to nothing", async () => {
    expect((await lines(await walk("all")))[10]).toBe("700010,2025-12-28,Purchase,Cancelled,0,0.00,0.00,0.00,0.00,,");
  });

  test("a sale's line is what the store paid as graded, and what it offered", async () => {
    const got = await lines(await walk("all"));
    expect(got[4]).toBe("700004,2026-08-07,Buylist,Verified,31,99.80,,,99.80,109.78,129.80");
    // Copies graded nothing were not taken.
    expect(got[5]).toBe("700005,2026-07-01,Buylist,Stocked,1,3.66,,,3.66,4.03,21.00");
  });

  test("a sale not yet graded has its offer alone", async () => {
    expect((await lines(await walk("all")))[3]).toBe("700003,2026-09-13,Buylist,Approved,9,,,,,,16.95");
  });

  test("a year opens only its own records, and stops at the first older one", async () => {
    const it = await walk("2025");
    expect(opened(it)).toEqual(["700010", "700011", "700012", "700013", "700014", "700015", "700016", "700017", "700018", "700019"]);
    expect((await it.file()).name).toBe("mintcard-orders-2025.csv");
  });

  test("a year done on the first page reads no other", async () => {
    const it = await walk("2026");
    expect(listed(it)).toEqual([LIST + "?page=1"]);
    expect(opened(it).length).toBe(9);
  });

  test("recent days are counted back from today", async () => {
    const it = await walk("days:30", { pages: [page("list-first.html", dated([0, 5, 29, 30, 31, 60, 200, 300, 400, 500])), PAGES[1]] });
    expect(opened(it)).toEqual(["700001", "700002", "700003", "700004"]);
    expect(listed(it)).toEqual([LIST + "?page=1"]);
    expect((await it.file()).name).toMatch(/^mintcard-orders-last-30-days-\d{4}-\d{2}-\d{2}\.csv$/);
  });

  test("names a record whose page does not add up, and saves it with no amounts", async () => {
    const records = {
      [ORDER + "?700001"]: record(ORDER, "700001", (x) => (cell(x, "$3.12").textContent = "$3.13")),
      [ORDER + "?700002"]: record(ORDER, "700002", (x) => (cell(x, "$350.11").textContent = "$350.12")),
      [SALE + "?700004"]: record(SALE, "700004", (x) => (cell(x, "$1.75").textContent = "$1.70")),
      [SALE + "?700006"]: record(SALE, "700006", (x) => (cell(x, "P823353").parentNode.cells[8].textContent = "$7.00")),
      [SALE + "?700008"]: record(SALE, "700008", (x) => ([...x.querySelectorAll("td")].filter((td) => td.textContent === "$109.78")[0].textContent = "$109.79")),
      [ORDER + "?700009"]: record(ORDER, "700009", (x) => (cell(x, "Total:").textContent = "Grand Total:")),
    };
    const it = await walk("2026", { records });
    const got = await lines(it);
    expect(got[1]).toBe("700001,2026-11-26,Purchase,Shipped by USPS,34,,,,,,");
    expect(it.tip()).toBe(
      "Saved mintcard-orders-2026.csv: 9 orders; no amounts for 700001 (its lines do not come to its Sub Total), 700002 (its totals do not add up), 700004 (its lines do not come to its offer), 700006 (its grades do not come to its Sub Total), 700008 (its totals do not add up), 700009 (a total headed Grand Total:)",
    );
  });

  test("allows a cent of rounding a copy between a sale's grades and its Sub Total", async () => {
    const records = { [SALE + "?700004"]: record(SALE, "700004", (x) => (cell(x, "$3.38").textContent = "$3.39")) };
    const got = await lines(await walk("2026", { records }));
    expect(got[4]).toBe("700004,2026-08-07,Buylist,Verified,31,99.80,,,99.80,109.78,129.80");
  });

  test("counts a record whose page is not its own, and leaves it out", async () => {
    const records = { [ORDER + "?700002"]: record(ORDER, "700009"), [SALE + "?700003"]: "<p>Please log in</p>" };
    const it = await walk("2026", { records });
    expect((await lines(it)).length).toBe(8);
    expect(it.tip()).toBe("Saved mintcard-orders-2026.csv: 7 orders; 2 orders unreadable, left out");
  });

  test("a page with no history says to sign in", async () => {
    const it = await walk("all", { pages: ["<p>Please log in</p>"] });
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe(it.MMCB.NO_LIST);
    expect(it.saved).toEqual([]);
  });

  test("waits PACE before each request after the first", async () => {
    const it = history();
    it.MMCB.PACE = 1500;
    it.choose("2026");
    it.go();
    await it.settle(1000);
    expect(it.asked.length).toBe(1);
    await it.settle(600);
    expect(it.asked.length).toBe(2);
    await it.settle(15000);
    expect(it.asked.length).toBe(10);
    expect(it.busy()).toBe(false);
  });

  test("Escape stops the walk, and saves nothing", async () => {
    const it = history();
    it.MMCB.PACE = 1500;
    it.choose("all");
    it.go();
    await it.settle(2000);
    it.escape();
    await it.settle(30000);
    expect(it.asked.length).toBe(2);
    expect(it.saved).toEqual([]);
    expect(it.busy()).toBe(false);
  });
});
