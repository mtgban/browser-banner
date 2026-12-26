// The order list: one line per order, as CSV.

import { test, expect, describe } from "bun:test";
import { mount, listPages, orderBody, text, LIST, ORDER } from "./panel.js";

const HEADER = "Order Number,Order Date,Status,Items,Subtotal,Discount,Shipping,Tax,Store Credit,Total";
const LINE = "Awaiting fulfillment,122,680.08,0.00,0.00,60.30,740.38,740.38";

const it = mount({ path: LIST, pages: listPages() });
const listDoc = (change) => {
  const doc = it.doc(text("list.html"));
  if (change) change(doc);
  return doc;
};
const order = (change) => it.GNB.orderIn(it.doc(orderBody("1000001", change)), "1000001");

describe("a page of the order list", () => {
  test("is each order's id, the day it was placed and its status", () => {
    expect(it.GNB.readList(listDoc())).toEqual({ orders: [{ id: "1000001", date: { year: 2026, month: 11, day: 25 }, status: "Awaiting fulfillment" }], unreadable: 0 });
  });

  test("counts an order with no page, number or date", () => {
    const read = (change) => it.GNB.readList(listDoc(change)).unreadable;
    expect(read((doc) => doc.querySelector(".account-product-title a").removeAttribute("href"))).toBe(1);
    expect(read((doc) => (doc.querySelector(".account-product-title a").textContent = "Order #1000002"))).toBe(1);
    expect(read((doc) => (doc.querySelector(".account-product-detail span").textContent = "Nov 31st 2026"))).toBe(1);
  });

  test("is refused with no list on it", () => {
    expect(() => it.GNB.readList(it.doc("<h1 class=\"page-heading\">Sign in</h1>"))).toThrow(it.GNB.NO_LIST);
    expect(() => it.GNB.readList(it.doc(orderBody()))).toThrow(it.GNB.NO_LIST);
  });

  test("has no next page with an empty pager, and refuses a pager it cannot read", () => {
    const base = "https://www.gamenerdz.com" + LIST;
    const pages = listPages({ count: 3, size: 2 });
    expect(it.GNB.nextPage(listDoc(), base)).toBe("");
    expect(it.GNB.nextPage(it.doc(pages[LIST]), base)).toBe(base + "&page=2");
    expect(it.GNB.nextPage(it.doc(pages[LIST + "&page=2"]), base)).toBe("");
    const odd = (change) => () => {
      const doc = it.doc(pages[LIST]);
      change(doc);
      return it.GNB.nextPage(doc, base);
    };
    expect(odd((doc) => doc.querySelector(".pagination-item--current").classList.remove("pagination-item--current"))).toThrow(it.GNB.PAGER);
    expect(odd((doc) => doc.querySelector(".pagination-item--next a").setAttribute("href", "https://example.com/next"))).toThrow(it.GNB.PAGER);
    expect(odd((doc) => doc.querySelector(".pagination").remove())).toThrow(it.GNB.PAGER);
  });
});

describe("what an order came to", () => {
  test("is its own totals, store credit included, coming to what was left to pay", () => {
    expect(it.GNB.cost(order())).toEqual({ subtotal: 68008, discount: 0, shipping: 0, tax: 6030, credit: 74038, total: 74038 });
  });

  test("takes a discount off and adds shipping", () => {
    const o = order((doc) => {
      doc.querySelector("dl.account-orderTotal").insertAdjacentHTML("beforeend", "<dt>Shipping:</dt><dd>$5.00</dd><dt>Coupon Code (EXAMPLE):</dt><dd>-$10.00</dd>");
      doc.querySelectorAll(".account-sidebar dd")[2].textContent = "-$5.00";
    });
    expect(it.GNB.cost(o)).toEqual({ subtotal: 68008, discount: 1000, shipping: 500, tax: 6030, credit: 74038, total: 73538 });
  });

  test("is not known where the totals do not come to what was left to pay", () => {
    expect(it.GNB.cost(order((doc) => (doc.querySelectorAll(".account-sidebar dd")[2].textContent = "$1.00")))).toEqual({ why: "totals that do not come to its order total" });
    expect(it.GNB.cost(order((doc) => doc.querySelector("dl.account-orderTotal").insertAdjacentHTML("beforeend", "<dt>Grand total:</dt><dd>$1.00</dd>")))).toEqual({ why: "totals that do not come to its order total" });
  });

  test("leaves Items empty where a line does not read", () => {
    const o = order((doc) => (doc.querySelector(".account-product-price").textContent = "free"));
    const row = it.GNB.orderRow(o, { date: { year: 2026, month: 11, day: 25 }, status: "" });
    expect([row.items, row.cost.why]).toEqual([null, "lines that do not come to its subtotal"]);
  });
});

describe("the history's panel", () => {
  test("saves one line per order, each opened for what it came to", async () => {
    const p = mount({ path: LIST, pages: listPages() });
    expect(p.tip()).toBe("Save your orders as CSV, one line per order; each order is opened for what it came to");
    p.choose("all");
    p.go();
    await p.done();
    const f = await p.file();
    expect(f.name).toBe("gamenerdz-orders-all.csv");
    expect(f.text).toBe(HEADER + "\n1000001,2026-11-25," + LINE + "\n");
    expect(p.asked).toEqual([LIST, ORDER + "1000001"]);
    expect(p.tip()).toBe("Saved gamenerdz-orders-all.csv: 1 order");
  });

  test("follows the list's pages, opening the orders in range and no further", async () => {
    const ages = [1, 2, 40, 41, 42];
    const p = mount({ path: LIST, pages: listPages({ count: 5, size: 2, ages }) });
    p.choose("days:30");
    p.go();
    await p.done();
    const f = await p.file();
    expect(f.text.trim().split("\n").map((l) => l.split(",")[0])).toEqual(["Order Number", "1000001", "1000002"]);
    expect(p.asked).toEqual([LIST, LIST + "&page=2", ORDER + "1000001", ORDER + "1000002"]);
    expect(f.name).toMatch(/^gamenerdz-orders-last-30-days-\d{4}-\d{2}-\d{2}\.csv$/);
  });

  test("starts from the first page when opened on a later one", async () => {
    const pages = listPages({ count: 3, size: 2 });
    const p = mount({ path: LIST + "&page=2", pages });
    p.choose("all");
    p.go();
    await p.done();
    expect(p.asked[0]).toBe(LIST + "&page=1");
  });

  test("saves nothing where a page of the list cannot be followed", async () => {
    const pages = listPages({ count: 3, size: 2 });
    pages[LIST] = pages[LIST].replace("pagination-item--current", "");
    const p = mount({ path: LIST, pages });
    p.choose("all");
    p.go();
    await p.done();
    expect([p.saved.length, p.failed(), p.tip()]).toEqual([0, true, "Game Nerdz's order list has pages BANner cannot follow; nothing saved"]);
  });

  test("saves nothing where an order's page has no order", async () => {
    const p = mount({ path: LIST, pages: { ...listPages(), [ORDER + "1000001"]: "<p>Sign in</p>" } });
    p.choose("all");
    p.go();
    await p.done();
    expect([p.saved.length, p.failed(), p.tip()]).toEqual([0, true, "Game Nerdz answered with no order; sign in and try again"]);
  });

  test("names the orders without amounts, and why", async () => {
    const p = mount({ path: LIST, pages: { ...listPages(), [ORDER + "1000001"]: orderBody("1000001", (doc) => doc.querySelector("dl.account-orderTotal").insertAdjacentHTML("beforeend", "<dt>Handling:</dt><dd>$1.00</dd>")) } });
    p.choose("all");
    p.go();
    await p.done();
    expect(p.tip()).toBe('Saved gamenerdz-orders-all.csv: 1 order; no amounts for 1000001 (a "Handling" total)');
    expect((await p.file()).text.split("\n")[1]).toBe("1000001,2026-11-25,Awaiting fulfillment,122,,,,,,");
  });

  test("says so when no order is in the range", async () => {
    const p = mount({ path: LIST, pages: listPages({ ages: [400] }) });
    p.choose("days:30");
    p.go();
    await p.done();
    expect([p.saved.length, p.tip(), p.asked.length]).toEqual([0, "No orders in that range", 1]);
  });

  test("fails, rather than saying there are none, where no order on the list reads", async () => {
    const pages = listPages();
    pages[LIST] = pages[LIST].replace(/Nov 25th 2026/, "someday");
    const p = mount({ path: LIST, pages });
    p.choose("all");
    p.go();
    await p.done();
    expect([p.failed(), p.tip()]).toEqual([true, "Nothing saved: 1 order could not be read"]);
  });

  test("stops on Escape, saving nothing", async () => {
    let release;
    const p = mount({ path: LIST, pages: listPages(), answer: (u) => (u.includes("view_order") ? new Promise((done) => (release = done)) : null) });
    p.choose("all");
    p.go();
    await p.settle();
    expect(p.busy()).toBe(true);
    p.escape();
    expect(p.busy()).toBe(false);
    release({ ok: true, status: 200, headers: { get: () => null }, text: () => Promise.resolve(orderBody()) });
    await p.settle();
    expect(p.saved.length).toBe(0);
  });
});
