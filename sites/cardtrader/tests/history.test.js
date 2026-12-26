// The Done tab as CSV, one line per order, read by range from CardTrader's
// one bound.

import { test, expect, describe } from "bun:test";
import { mount, fixture, DONE } from "./panel.js";

const HEADER = "Order,Date,Seller,State,Cards,Subtotal,Shipping,Fees,Total,Currency,Total USD";
const YEAR = new Date().getFullYear();
const ORDERS = fixture("list.json").orders;
const answered = (body, status = 200) => Promise.resolve({ ok: status < 400, status, headers: { get: () => null }, json: () => Promise.resolve(body) });

describe("the history", () => {
  test("saves the year's orders, asked from its first day", async () => {
    const it = mount({ orders: ORDERS.map((o) => ({ ...o, created_at: String(YEAR) + o.created_at.slice(4) })) });
    it.history();
    await it.done();
    const { name, text } = await it.file();
    const rows = text.trim().split("\n");
    expect(name).toBe("cardtrader-orders-" + YEAR + ".csv");
    expect(rows[0]).toBe(HEADER);
    expect(rows.length).toBe(13);
    expect(it.asked[0].path).toBe(DONE + ".json?filter%5Bcreated_at_date_gteq%5D=" + YEAR + "-01-01&page=1");
    expect(it.asked[0].accept).toBe("application/json");
    expect(it.asked[0].credentials).toBe("same-origin");
  });

  test("writes an order's line in the currency paid, and its dollars", async () => {
    const it = mount();
    it.choose("2026");
    it.history();
    await it.done();
    const rows = (await it.file()).text.trim().split("\n");
    expect(rows.length).toBe(4);
    expect(rows[1]).toBe("20261105test00,2026-11-05,Seller A,done,551,1277.23,21.00,0.00,1298.23,EUR,1354.41");
  });

  test("does not let a seller's name run as a formula", async () => {
    const orders = structuredClone(ORDERS);
    orders[0].other_user.username = "+Seller A";
    const it = mount({ orders });
    it.choose("2026");
    it.history();
    await it.done();
    const rows = (await it.file()).text.trim().split("\n");
    expect(rows[1]).toStartWith("20261105test00,2026-11-05,'+Seller A,done,");
  });

  test("keeps only the year chosen, CardTrader sending every later order too", async () => {
    const it = mount();
    it.choose("2024");
    it.history();
    await it.done();
    const rows = (await it.file()).text.trim().split("\n").slice(1);
    expect(rows.map((r) => r.split(",")[1])).toEqual(["2024-11-02", "2024-01-15"]);
    expect(it.asked[0].path).toContain("gteq%5D=2024-01-01&");
    expect(it.tip()).toBe("Saved cardtrader-orders-2024.csv: 2 orders");
  });

  test("reads every page, a pace apart, until a short one", async () => {
    const it = mount({ perPage: 5 });
    it.choose("all");
    it.history();
    await it.done();
    expect(it.asked.map((a) => a.path)).toEqual([1, 2, 3].map((p) => DONE + ".json?page=" + p));
    expect(it.asked[1].at - it.asked[0].at).toBeGreaterThanOrEqual(100);
    expect((await it.file()).text.trim().split("\n").length).toBe(13);
    expect((await it.file()).name).toBe("cardtrader-orders-all.csv");
  });

  test("stops at a full last page once it has every order counted", async () => {
    const it = mount({ perPage: 6 });
    it.choose("all");
    it.history();
    await it.done();
    expect(it.asked.length).toBe(2);
  });

  test("saves nothing when the tab lists fewer orders than it counts", async () => {
    const it = mount({ count: 13 });
    it.choose("all");
    it.history();
    await it.done();
    expect(it.saved.length).toBe(0);
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("CardTrader listed 12 of the 13 orders it counts; nothing saved");
  });

  test("reads recent days from their first", async () => {
    const recent = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
    const it = mount({ orders: ORDERS.map((o) => ({ ...o, created_at: recent + o.created_at.slice(10) })) });
    it.choose("days:30");
    it.history();
    await it.done();
    expect(it.asked[0].path).toMatch(/gteq%5D=\d{4}-\d{2}-\d{2}&page=1$/);
    expect((await it.file()).name).toMatch(/^cardtrader-orders-last-30-days-\d{4}-\d{2}-\d{2}\.csv$/);
  });

  test("says so when the range holds no order", async () => {
    const it = mount({ orders: [] });
    it.history();
    await it.done();
    expect(it.saved.length).toBe(0);
    expect(it.tip()).toBe("No Done orders in that range");
  });

  test("leaves the amounts of an order that does not add up empty, and names it", async () => {
    const orders = ORDERS.map((o, i) => (i === 1 ? { ...o, buyer_total_cents: o.buyer_total_cents + 1 } : o));
    const it = mount({ orders });
    it.choose("2026");
    it.history();
    await it.done();
    const rows = (await it.file()).text.trim().split("\n");
    expect(rows[2]).toBe("20261005test01,2026-10-05,Seller B,done,2091,,,,,,9480.73");
    expect(it.tip()).toBe("Saved cardtrader-orders-2026.csv: 3 orders; no amounts for 20261005test01 (subtotal and shipping do not add up to the total)");
  });

  test("leaves out an order whose date does not read, and counts it", async () => {
    const orders = ORDERS.map((o, i) => (i === 1 ? { ...o, created_at: null } : o));
    const it = mount({ orders, answer: () => answered({ orders, order_counts: { buyer_done: 12 } }) });
    it.choose("2026");
    it.history();
    await it.done();
    expect((await it.file()).text.trim().split("\n").length).toBe(3);
    expect(it.tip()).toBe("Saved cardtrader-orders-2026.csv: 2 orders; left out: 1 order with no date that reads");
  });

  test("fails rather than saying there are no orders when none has a date that reads", async () => {
    const it = mount({ answer: () => answered({ orders: [{ ...ORDERS[0], created_at: "5 Nov" }], order_counts: { buyer_done: 1 } }) });
    it.history();
    await it.done();
    expect(it.saved.length).toBe(0);
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("Nothing saved: 1 order with no date that reads");
  });

  test("an answer that is not the orders says to sign in", async () => {
    const page = { ok: true, status: 200, headers: { get: () => null }, json: () => Promise.reject(new SyntaxError("Unexpected token <")) };
    for (const response of [answered({}), answered(null), answered({ orders: [], order_counts: {} }), Promise.resolve(page), answered({ error: "Sign in" }, 401)]) {
      const it = mount({ answer: () => response });
      it.history();
      await it.done();
      expect(it.failed()).toBe(true);
      expect(it.tip()).toBe("CardTrader did not answer with your orders; sign in and try again");
    }
  });

  test("a challenge stops the walk and says so", async () => {
    const it = mount({ answer: () => Promise.resolve({ ok: false, status: 403, headers: { get: (h) => (h === "cf-mitigated" ? "challenge" : null) } }) });
    it.history();
    await it.done();
    expect(it.tip()).toBe("CardTrader is checking the browser; reload and try again");
  });
});

describe("an order's cost", () => {
  const { CTB } = mount();
  const base = ORDERS[0];

  test("leaves fees out of the total, as CardTrader does, and counts them apart", () => {
    const cost = CTB.orderCost({ ...base, buyer_ct_zero_fee_amount_cents: 150, buyer_ct_zero_fee_amount_currency: "EUR" });
    expect(cost).toEqual({ subtotal: 127723, shipping: 2100, fees: 150, total: 129823, currency: "EUR" });
  });

  test("is not read in a currency whose decimals are not known", async () => {
    const yen = { ...base, buyer_subtotal_cents: 8000, buyer_total_cents: 8500, order_shipping_method: { buyer_price_cents: 500, buyer_price_currency: "JPY" }, buyer_subtotal_currency: "JPY", buyer_total_currency: "JPY" };
    const it = mount({ orders: [yen] });
    it.choose("2026");
    it.history();
    await it.done();
    expect((await it.file()).text.trim().split("\n")[1]).toBe("20261105test00,2026-11-05,Seller A,done,551,,,,,,1354.41");
    expect(it.tip()).toBe("Saved cardtrader-orders-2026.csv: 1 order; no amounts for 20261105test00 (amounts in JPY, whose decimals are not known)");
  });

  test("refuses a fee in another currency", () => {
    expect(CTB.orderCost({ ...base, buyer_safeguard_fee_amount_cents: 15, buyer_safeguard_fee_amount_currency: "USD" })).toEqual({ why: "amounts in more than one currency" });
  });

  test("takes a fee of nothing in any currency", () => {
    expect(CTB.orderCost({ ...base, buyer_safeguard_fee_amount_cents: 0, buyer_safeguard_fee_amount_currency: "USD" }).fees).toBe(0);
  });
});
