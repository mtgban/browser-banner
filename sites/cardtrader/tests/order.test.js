// The order shown: its Magic cards as CSV or sent to BAN, priced in dollars
// at the order's own rate.

import { test, expect, describe } from "bun:test";
import { mount, fixture, scryfallOf } from "./panel.js";

const HEADER = "Scryfall or TCGplayer ID,Name,Set,Variant,Finish,Condition,Language,Quantity,Price,EUR,Set Code,Blueprint";
const ORDER = fixture("order.json");
const KEPT = Object.fromEntries(ORDER.order_items.map((i) => [i.blueprint.id, scryfallOf(i.blueprint.id)]));
const at = (opts = {}) => mount({ path: "/en-EU/orders/1000001", stored: { "banner-cardtrader-ids": KEPT }, ...opts });
const changed = (change) => () => {
  const o = structuredClone(ORDER);
  change(o);
  return o;
};

describe("an order's cards", () => {
  test("are one line per Magic item, in the order's order, priced in dollars at its rate", async () => {
    const it = at();
    it.csv();
    await it.done();
    const { name, text } = await it.file();
    const rows = text.trim().split("\n");
    expect(name).toBe("cardtrader-order-20261105test00.csv");
    expect(rows[0]).toBe(HEADER);
    expect(rows.slice(1)).toEqual([
      "00000000-0000-4000-8000-000000299140,Twitching Doll,Buy a Box,417 Buy A Box,,NM,en,1,0.61,0.59,bab,299140",
      "00000000-0000-4000-8000-000000024693,Kiku's Shadow,Saviors of Kamigawa,077,Foil,SP,en,1,0.55,0.53,sok,24693",
      "00000000-0000-4000-8000-000000021567,Allosaurus Rider,Duel Decks: Elves vs. Goblins,002,,MP,en,1,1.78,1.71,dd1,21567",
      "00000000-0000-4000-8000-000000022915,Squall Line,Time Spiral,222,,HP,en,1,0.41,0.39,tsp,22915",
      "00000000-0000-4000-8000-000000044809,Island,Magic Premiere Shop,002 Magic Premiere Shop 2008,,SP,jp,1,0.99,0.95,pmps,44809",
      "00000000-0000-4000-8000-000000301143,Insect // Spider,Commander: Duskmourn House of Horror,T 12/16,,NM,en,1,0.33,0.32,dsc,301143",
      "00000000-0000-4000-8000-000000018515,Imprison This Insolent Wretch,Promotional Schemes,58★ Oversized,,MP,en,1,0.30,0.29,parc,18515",
      "00000000-0000-4000-8000-000000021393,Prickly Boggart,Morningtide,074,Foil,NM,en,1,0.00,0.00,mor,21393",
      "00000000-0000-4000-8000-000000270917,Secret Lair Drop Series | Calling All Hydra Heads,Secret Lair Drop Series,WPN Exclusive,Foil,,en,1,47.55,45.63,sld,270917",
    ]);
    expect(it.tip()).toBe("Saved cardtrader-order-20261105test00.csv; left out: 2 lines of other games");
    expect(it.heading()).toContain("9 cards");
  });

  test("count every copy of a line", async () => {
    const it = at({ order: changed((o) => { o.order_items[0].quantity = 3; o.buyer_subtotal_cents += 2 * 59; o.subtotal_cents = Math.round(o.buyer_subtotal_cents * 680 / 653); }) });
    it.csv();
    await it.done();
    expect((await it.file()).text.split("\n")[1]).toContain(",NM,en,3,0.61,");
    expect(it.heading()).toContain("11 cards");
  });

  test("carry no price, and say why, when the items do not add up to the subtotal", async () => {
    const it = at({ order: changed((o) => { o.buyer_subtotal_cents += 1; }) });
    it.csv();
    await it.done();
    expect((await it.file()).text.split("\n")[1]).toBe("00000000-0000-4000-8000-000000299140,Twitching Doll,Buy a Box,417 Buy A Box,,NM,en,1,,0.59,bab,299140");
    expect(it.tip()).toBe("Saved cardtrader-order-20261105test00.csv; left out: 2 lines of other games; no prices, since its items do not add up to its subtotal");
  });

  test("carry no price when the order gives no dollar amount", () => {
    const { CTB } = at();
    const o = changed((o) => { o.subtotal_currency = "EUR"; o.subtotal_cents = o.buyer_subtotal_cents; })();
    const r = CTB.orderLines(o);
    expect(r.lines[0].price).toBe(null);
    expect(r.why).toBe("it gives no dollar amount");
  });

  test("take a price paid in dollars as it is", () => {
    const { CTB } = at();
    const o = changed((o) => {
      o.buyer_subtotal_currency = "USD";
      o.order_items.forEach((i) => (i.buyer_unit_price_currency = "USD"));
    })();
    expect(CTB.orderLines(o).lines.map((l) => l.price).slice(0, 2)).toEqual([59, 53]);
    expect(CTB.orderCSV(CTB.orderLines(o)).split("\n")[0]).toContain(",Price,USD,");
  });

  test("carry dollars but no price paid in a currency whose decimals are not known", async () => {
    const it = at({ order: changed((o) => { o.buyer_subtotal_currency = "JPY"; o.order_items.forEach((i) => (i.buyer_unit_price_currency = "JPY")); }) });
    it.csv();
    await it.done();
    const rows = (await it.file()).text.split("\n");
    expect(rows[0]).toContain(",Price,JPY,");
    expect(rows[1]).toContain(",NM,en,1,0.61,,bab,");
    expect(it.tip()).toBe("Saved cardtrader-order-20261105test00.csv; left out: 2 lines of other games; no JPY prices, since its decimals are not known");
  });

  test("are not read off an answer that holds no items", async () => {
    const it = at({ order: () => ({ error: "Sign in" }) });
    it.csv();
    await it.done();
    expect(it.saved.length).toBe(0);
    expect(it.tip()).toBe("CardTrader did not answer with your orders; sign in and try again");
  });

  test("leave out a removed line, and count it", () => {
    const { CTB } = at();
    const o = changed((o) => { o.order_items[0].deleted_at = "2026-11-06T10:00:00.000+01:00"; o.buyer_subtotal_cents -= 59; })();
    const r = CTB.orderLines(o);
    expect(r.lines.length).toBe(8);
    expect(r.left).toEqual({ games: 2, removed: 1 });
    expect(r.why).toBe("");
  });

  test("send Magic's sealed products with its cards", () => {
    const { CTB } = at();
    const r = CTB.orderLines(structuredClone(ORDER));
    expect(r.lines.map((l) => l.name)).toContain("Secret Lair Drop Series | Calling All Hydra Heads");
    expect(r.left.games).toBe(2);
  });

  test("keep a condition the upload already reads as CardTrader writes it", () => {
    const { CTB } = at();
    const o = changed((o) => { o.order_items[0].properties_hash.condition = "Excellent"; })();
    expect(CTB.orderLines(o).lines[0].condition).toBe("Excellent");
  });
});

describe("Send to BAN", () => {
  test("opens mtgban's page on the click and hands it the order's cards", async () => {
    const it = at();
    it.send();
    expect(it.tabs.map((t) => t.url)).toEqual(["https://mtgban.com/upload/handoff"]);
    await it.settle();
    it.ready();
    await it.settle();
    const posted = it.tabs[0].posted[0];
    expect(posted.origin).toBe("https://mtgban.com");
    expect(posted.data.csv.split("\n")[0]).toBe(HEADER);
    expect(posted.data.csv.trim().split("\n").length).toBe(10);
    expect(it.tip()).toBe("Sent 9 cards to BAN; left out: 2 lines of other games");
  });

  test("sends the order the address names", async () => {
    const it = at({ path: "/en-EU/orders/1000002" });
    it.send();
    await it.settle();
    expect(it.asked.map((a) => a.path)).toEqual(["/en-EU/orders/1000002.json"]);
  });

  test("on a tab, sends the order its list highlights", async () => {
    const it = mount({ path: "/en-EU/orders/buyer_paid" });
    it.send();
    await it.settle();
    expect(it.asked.map((a) => a.path)).toEqual(["/en-EU/orders/1000001.json"]);
  });

  test("refuses a cancelled order", async () => {
    const it = at({ order: changed((o) => { o.state = "cancelled"; }) });
    it.send();
    await it.settle();
    it.ready();
    await it.settle();
    expect(it.tabs[0].posted).toEqual([]);
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("This order was cancelled; it has no cards to send");
  });

  test("refuses an order with no Magic card", async () => {
    const it = at({ order: changed((o) => { o.order_items = o.order_items.filter((i) => i.game_id !== 1); }) });
    it.csv();
    await it.done();
    expect(it.saved.length).toBe(0);
    expect(it.tip()).toBe("No Magic cards to save; left out: 2 lines of other games");
  });

  test("Escape while a send waits closes its tab and hands over nothing, on an order", async () => {
    const it = at();
    it.send();
    await it.settle(100);
    it.escape();
    expect(it.tabs[0].closed).toBe(true);
    it.tabs[0].closed = false;
    it.ready();
    await it.settle(100);
    expect(it.tabs[0].posted).toEqual([]);
  });

  test("says so when the pop-up is blocked", async () => {
    const it = at({ blockPopups: true });
    it.send();
    await it.settle();
    expect(it.tip()).toBe("The upload page was blocked; allow pop-ups here and try again");
  });
});
