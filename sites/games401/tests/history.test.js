// The order history: one line per order in the range, as CSV.

import { test, expect, describe } from "bun:test";
import { mount, listPages, ORDERS, EMPTY, LIST } from "./panel.js";

const HEADER = "Order Number,Order Date,Items,Subtotal,Shipping,Total,Currency,Payment,Fulfillment";
const LINE = "12,421.35,3.22,424.57,CAD,Paid(Shopify payments),Fulfilled";
const today = () => {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
};
const dated = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
};

async function run(options, choice) {
  const p = mount(options);
  if (choice) p.choose(choice);
  p.go();
  await p.done();
  return p;
}

describe("the history", () => {
  test("is offered on the account page, with a range", () => {
    const p = mount();
    expect([p.shown(), p.tip()]).toEqual([true, "Save your orders as CSV, one line per order; each order's own Send to BAN and CSV give its cards"]);
  });

  test("is one line per order, its amounts in Canadian dollars", async () => {
    const p = await run({}, "2026");
    expect(await p.file()).toEqual({ name: "401games-orders-2026.csv", text: [HEADER, "401-1000001,2026-05-27," + LINE, ""].join("\n") });
    expect(p.tip()).toBe("Saved 401games-orders-2026.csv: 1 order");
  });

  test("walks the list page by page to the first empty one", async () => {
    const p = await run({ pages: listPages({ count: 25, ages: Array.from({ length: 25 }, (_, i) => i) }) }, "all");
    expect(p.asked).toEqual([LIST + "1", LIST + "2", LIST + "3", LIST + "4"]);
    expect((await p.file()).text.split("\n").length).toBe(27);
  });

  test("keeps the last days' orders and stops at the first older", async () => {
    const ages = [0, 5, 30, 31, 32, 200];
    const p = await run({ pages: listPages({ count: 6, size: 2, ages }) }, "days:30");
    const { name, text } = await p.file();
    expect(name).toBe("401games-orders-last-30-days-" + today() + ".csv");
    expect(text.split("\n").slice(1, -1).map((l) => l.split(",")[1])).toEqual([dated(0), dated(5), dated(30)]);
    expect(p.asked).toEqual([LIST + "1", LIST + "2"]);
  });

  test("says so where no order is in the range", async () => {
    const p = await run({}, "2025");
    expect([p.saved.length, p.tip()]).toEqual([0, "No orders in that range"]);
  });

  test("says so where the account has no order", async () => {
    const p = await run({ pages: [EMPTY], drawn: EMPTY }, "all");
    expect([p.saved.length, p.tip()]).toEqual([0, "No orders in that range"]);
  });

  test("leaves out an order whose amounts do not read, and says how many", async () => {
    const pages = listPages({ count: 2, change: (card, i) => i === 1 && card.querySelector(".flits-price-row").remove() });
    const p = await run({ pages }, "all");
    expect((await p.file()).text.split("\n").length).toBe(3);
    expect(p.tip()).toBe("Saved 401games-orders-all.csv: 1 order; 1 order unreadable, left out");
    const tax = (card, i) => {
      if (i !== 1) return;
      const row = card.querySelector(".flits-price-row").cloneNode(true);
      row.querySelector("[data-flits-lang]").setAttribute("data-flits-lang", "order_page.tax");
      card.querySelector(".flits-order-price-breakdown").appendChild(row);
    };
    const q = await run({ pages: listPages({ count: 2, change: tax }) }, "all");
    expect(q.tip()).toBe("Saved 401games-orders-all.csv: 1 order; 1 order unreadable, left out");
  });

  test("saves nothing where no order reads", async () => {
    const pages = listPages({ change: (card) => (card.querySelector(".flits-order-date").textContent = "") });
    const p = await run({ pages }, "all");
    expect([p.saved.length, p.failed(), p.tip()]).toEqual([0, true, "Nothing saved: 1 order could not be read"]);
  });

  test("saves nothing where the list repeats an order", async () => {
    const page = listPages({ count: 1 })[0];
    const p = await run({ pages: [page, page, EMPTY] }, "all");
    expect([p.saved.length, p.failed(), p.tip()]).toEqual([0, true, p.G4B.REPEATED]);
  });

  test("saves nothing where the list is not newest first", async () => {
    const p = await run({ pages: listPages({ count: 2, ages: [10, 5] }) }, "all");
    expect([p.saved.length, p.tip()]).toEqual([0, p.G4B.NOT_NEWEST]);
  });

  test("saves nothing where the store sends something else than the list", async () => {
    const p = await run({ pages: [ORDERS, "<form action=\"/account/login\"></form>"] }, "all");
    expect([p.saved.length, p.tip()]).toEqual([0, p.G4B.NO_LIST]);
  });

  test("says so where Cloudflare checks the browser", async () => {
    const p = await run({ answer: (url) => (url.startsWith(LIST) ? Promise.resolve({ ok: false, status: 403, headers: { get: (h) => (h === "cf-mitigated" ? "challenge" : null) } }) : null) }, "all");
    expect([p.saved.length, p.tip()]).toEqual([0, p.G4B.CHALLENGE]);
  });

  test("waits PACE between pages", async () => {
    const p = mount({ pages: listPages({ count: 12 }) });
    p.window.G4B.PACE = 1500;
    p.choose("all");
    p.go();
    await p.settle(1000);
    expect(p.asked.length).toBe(1);
    await p.done();
    expect(p.asked.length).toBe(3);
  });

  test("stops on Escape, saving nothing", async () => {
    const p = mount({ pages: listPages({ count: 12 }) });
    p.window.G4B.PACE = 1500;
    p.choose("all");
    p.go();
    await p.settle(10);
    p.escape();
    await p.settle(5000);
    expect([p.saved.length, p.busy(), p.asked.length]).toEqual([0, false, 1]);
  });
});
