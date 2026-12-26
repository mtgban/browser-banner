// The order history: each order in range shown in turn, one line an order.

import { test, expect, describe } from "bun:test";
import { mount, orderBody, listBody, dated } from "./panel.js";

const HEADER = "Order Number,Order Date,Status,Items,Subtotal,Shipping,Taxes,Discount,Total,Refunded";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const YEAR = new Date().getFullYear();
const TODAY = { year: YEAR, month: 6, day: 15 };

// ago is "Confirmed <date>" n days before today, with its year.
function ago(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return "Confirmed " + MONTHS[d.getMonth()] + " " + d.getDate() + ", " + d.getFullYear();
}

const read = (n, change) => {
  const it = mount();
  return it.JEB.summary(it.doc(orderBody(n, change)), TODAY);
};

const totals = (change) => (doc) => {
  const rows = [...doc.querySelectorAll('[role="rowheader"]')];
  change(doc, Object.fromEntries(rows.map((h) => [h.textContent.trim().split(" ")[0], h.parentNode.querySelector('[role="cell"]')])), rows[0].parentNode);
};

describe("an order's summary", () => {
  test("is its number, date, status, items and totals", () => {
    expect(read("100001")).toEqual({
      number: "100001",
      date: { year: YEAR, month: 5, day: 29 },
      status: "Delivered Jun 5",
      items: 3,
      cost: { subtotal: 23400, shipping: 0, taxes: 0, discount: 0, total: 23400, refunded: 2500 },
    });
    expect(read("100002")).toMatchObject({ items: 114, status: "Arrives Dec 11", cost: { subtotal: 16245, total: 16245, refunded: 0 } });
  });

  test("dates a day with no year this year, and one with a year in it", () => {
    expect(read("100001", dated("Confirmed Jun 5, 2025")).date).toEqual({ year: 2025, month: 6, day: 5 });
    expect(read("100001", dated("Confirmed Feb 30")).date).toBe(null);
    expect(read("100001", dated("Confirmed sometime")).date).toBe(null);
  });

  test("takes the status from the word before the date where there is no fulfillment", () => {
    const r = read("100001", (d) => d.querySelector("h2").remove());
    expect(r.status).toBe("Confirmed");
  });

  test("reads taxes and a discount, and holds the totals to adding up", () => {
    const more = totals((doc, cells, first) => {
      const row = (label, value) => {
        const r = first.cloneNode(true);
        r.querySelector('[role="rowheader"]').textContent = label;
        r.querySelector('[role="cell"]').textContent = value;
        cells.Total.parentNode.before(r);
      };
      row("Taxes", "$2.00");
      row("Discount", "-$1.00");
      cells.Total.textContent = "USD$235.00";
    });
    expect(read("100001", more).cost).toEqual({ subtotal: 23400, shipping: 0, taxes: 200, discount: 100, total: 23500, refunded: 2500 });
    const off = totals((doc, cells) => {
      cells.Total.textContent = "USD$234.01";
    });
    expect(read("100001", off).cost).toEqual({ why: "its totals do not add up" });
  });

  test("has no amounts where a total is not known or does not read", () => {
    const tip = totals((doc, cells) => {
      cells.Shipping.parentNode.querySelector('[role="rowheader"]').textContent = "Tip";
    });
    expect(read("100001", tip).cost).toEqual({ why: "a total headed Tip" });
    const bad = totals((doc, cells) => {
      cells.Shipping.textContent = "soon";
    });
    expect(read("100001", bad).cost).toEqual({ why: "Shipping does not read" });
  });

  // under is change(doc) adding rows of label and value after the totals.
  const under = (...pairs) => totals((doc, cells, first) => {
    pairs.forEach(([label, value]) => {
      const r = first.cloneNode(true);
      r.querySelector('[role="rowheader"]').textContent = label;
      r.querySelector('[role="cell"]').textContent = value;
      cells.Total.parentNode.after(r);
    });
  });

  test("adds up an order's refunds, and its discounts", () => {
    expect(read("100001", under(["Refunded", "-$1.50"])).cost.refunded).toBe(2650);
    const off = (d) => {
      under(["Discount", "-$1.00"], ["Discount", "-$2.00"])(d);
      totals((doc, cells) => (cells.Total.textContent = "USD$231.00"))(d);
    };
    expect(read("100001", off).cost).toMatchObject({ discount: 300, total: 23100 });
  });

  test("has no amounts where a refund is not a minus, or another total is one", () => {
    expect(read("100002", under(["Refunded", "$25.00"])).cost).toEqual({ why: "Refunded does not read" });
    expect(read("100002", under(["Refunded", "$0.00"])).cost.refunded).toBe(0);
    expect(read("100002", under(["Taxes", "-$1.00"])).cost).toEqual({ why: "Taxes does not read" });
  });

  test("with no totals drawn yet, is no order", () => {
    const it = mount();
    expect(() => it.JEB.summary(it.doc("<h1>Order #1</h1>"), TODAY)).toThrow(it.JEB.NO_ORDER);
  });
});

describe("the list", () => {
  test("is each order's id and number, newest first", () => {
    const twice = (d) => {
      const a = d.querySelector('a[href^="/orders/"]');
      a.after(a.cloneNode(true));
    };
    const it = mount({ path: "/orders", body: listBody(twice) });
    expect(it.JEB.listed(it.window.document)).toEqual([
      { id: "9000000000003", number: "100003" },
      { id: "9000000000002", number: "100002" },
      { id: "9000000000001", number: "100001" },
    ]);
  });
});

describe("the history", () => {
  const recent = { 100003: dated(ago(1)), 100002: dated(ago(40)), 100001: dated(ago(400)) };

  test("shows each order in turn and saves one line each, then goes back to the list", async () => {
    const it = mount({ path: "/orders", orders: recent });
    it.choose("all");
    it.download();
    await it.done();
    expect(it.moves).toEqual(["/orders/9000000000003", "/orders", "/orders/9000000000002", "/orders", "/orders/9000000000001", "/orders"]);
    const { name, text } = await it.file();
    const rows = text.trim().split("\n");
    expect(name).toBe("journeysend-orders-all.csv");
    expect(rows[0]).toBe(HEADER);
    expect(rows[1]).toMatch(/^100003,\d{4}-\d\d-\d\d,Arrives Dec 11,54,128.85,0.00,0.00,0.00,128.85,0.00$/);
    expect(rows[3]).toMatch(/^100001,\d{4}-\d\d-\d\d,Delivered Jun 5,3,234.00,0.00,0.00,0.00,234.00,25.00$/);
    expect(it.tip()).toBe("Saved journeysend-orders-all.csv: 3 orders");
    expect(it.heading()).toContain("3 orders");
  });

  test("leaves the tab's Back where it was", async () => {
    const it = mount({ path: "/orders", orders: recent });
    const before = it.window.history.length;
    it.choose("all");
    it.download();
    await it.done();
    expect(it.saved.length).toBe(1);
    expect(it.window.history.length).toBe(before);
    expect(it.window.location.pathname).toBe("/orders");
  });

  test("stops at the first order older than the last days asked for", async () => {
    const it = mount({ path: "/orders", orders: recent });
    it.choose("days:30");
    it.download();
    await it.done();
    expect(it.moves).toEqual(["/orders/9000000000003", "/orders", "/orders/9000000000002", "/orders"]);
    expect((await it.file()).text.trim().split("\n").length).toBe(2);
    expect(it.saved[0].name).toMatch(/^journeysend-orders-last-30-days-\d{4}-\d\d-\d\d\.csv$/);
  });

  test("keeps a year's orders, skipping newer ones and stopping at older ones", async () => {
    const it = mount({
      path: "/orders",
      orders: { 100003: dated("Confirmed Jan 2, 2026"), 100002: dated("Confirmed Dec 30, 2025"), 100001: dated("Confirmed Jun 5, 2024") },
    });
    it.choose("2025");
    it.download();
    await it.done();
    expect(it.moves).toEqual(["/orders/9000000000003", "/orders", "/orders/9000000000002", "/orders", "/orders/9000000000001", "/orders"]);
    const rows = (await it.file()).text.trim().split("\n");
    expect(rows.length).toBe(2);
    expect(rows[1]).toMatch(/^100002,2025-12-30,/);
  });

  test("presses Load more until the list holds every order", async () => {
    const it = mount({ path: "/orders", orders: recent, listed: 1 });
    expect(it.JEB.listed(it.window.document).length).toBe(1);
    it.choose("all");
    it.download();
    await it.done();
    expect((await it.file()).text.trim().split("\n").length).toBe(4);
  });

  test("leaves out an order whose date does not read, and says so", async () => {
    const it = mount({ path: "/orders", orders: { ...recent, 100002: dated("Confirmed sometime") } });
    it.choose("all");
    it.download();
    await it.done();
    expect(it.tip()).toBe("Saved journeysend-orders-all.csv: 2 orders; 1 order with no date that reads, left out");
  });

  test("leaves an order's amounts empty, and names it, where its totals do not read", async () => {
    const tip = totals((doc, cells) => {
      cells.Shipping.parentNode.querySelector('[role="rowheader"]').textContent = "Tip";
    });
    const it = mount({ path: "/orders", orders: { ...recent, 100001: (d) => { recent[100001](d); tip(d); } } });
    it.choose("all");
    it.download();
    await it.done();
    expect(it.tip()).toBe("Saved journeysend-orders-all.csv: 3 orders; no amounts for #100001 (a total headed Tip)");
    expect((await it.file()).text.trim().split("\n")[3]).toMatch(/^100001,\d{4}-\d\d-\d\d,Delivered Jun 5,3,,,,,,$/);
  });

  test("leaves an order's amounts empty where its lines do not come to its subtotal", async () => {
    const off = (d) => {
      recent[100002](d);
      const cell = [...d.querySelectorAll('[role="rowheader"]')].find((h) => h.textContent.includes("Subtotal")).parentNode.querySelector('[role="cell"]');
      const total = [...d.querySelectorAll('[role="rowheader"]')].find((h) => h.textContent.trim() === "Total").parentNode.querySelector('[role="cell"]');
      cell.textContent = "$162.46";
      total.textContent = "USD$162.46";
    };
    const it = mount({ path: "/orders", orders: { ...recent, 100002: off } });
    it.choose("all");
    it.download();
    await it.done();
    expect(it.tip()).toBe("Saved journeysend-orders-all.csv: 3 orders; no amounts for #100002 (its lines do not come to its subtotal)");
  });

  test("leaves an order's amounts empty where a line does not read and the others come to less", async () => {
    const off = (d) => {
      recent[100001](d);
      d.querySelector('[role="row"]').querySelectorAll('[role="cell"]')[2].textContent = "soon";
    };
    const it = mount({ path: "/orders", orders: { ...recent, 100001: off } });
    it.choose("all");
    it.download();
    await it.done();
    expect(it.tip()).toBe("Saved journeysend-orders-all.csv: 3 orders; no amounts for #100001 (its lines do not come to its subtotal)");
  });

  test("is refused where the list is not newest first", async () => {
    const it = mount({
      path: "/orders",
      body: listBody((d) => {
        const cards = [...d.querySelectorAll("div")];
        cards[0].before(cards[2]);
      }),
    });
    it.choose("all");
    it.download();
    await it.done();
    expect(it.tip()).toBe("Sort the list newest first and try again");
    expect(it.moves).toEqual(["/orders"]);
  });

  test("is refused, back on the list, where an order does not load", async () => {
    const it = mount({ path: "/orders", draw: (at) => (at === "/orders" ? listBody() : "<h1>Loading</h1>") });
    it.JEB.DRAW_WAIT = 2000;
    it.choose("all");
    it.download();
    await it.done();
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("Order #100003 did not load; try again");
    expect(it.moves.at(-1)).toBe("/orders");
    expect(it.saved).toEqual([]);
  });

  test("keeps its own panel while it shows the orders", async () => {
    const it = mount({ path: "/orders", orders: recent });
    it.choose("all");
    it.download();
    await it.settle(1000);
    expect(it.window.location.pathname).toBe("/orders/9000000000003");
    expect(it.heading()).toMatch(/order [12]\/3$/);
    await it.done();
  });

  test("stops on Escape, saving nothing, back on the list", async () => {
    const it = mount({ path: "/orders", orders: recent });
    it.choose("all");
    it.download();
    await it.settle(1000);
    it.escape();
    expect(it.busy()).toBe(false);
    await it.settle(5000);
    expect(it.saved).toEqual([]);
    expect(it.moves.at(-1)).toBe("/orders");
  });

  test("says so when there are no orders in range", async () => {
    const it = mount({ path: "/orders", orders: { 100003: dated(ago(200)) } });
    it.choose("days:30");
    it.download();
    await it.done();
    expect(it.tip()).toBe("No orders in that range");
    expect(it.saved).toEqual([]);
  });
});
