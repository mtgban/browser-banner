// The cart: every Magic item in it, from every seller, read off its page
// again on each click, as CSV or sent to BAN, with the ids kept.

import { test, expect, describe } from "bun:test";
import { mount, fixture, scryfallOf, TOKEN, KEPT_TOKEN, DOCS, CART } from "./panel.js";

const CARTED = fixture("cart.json");
const ITEMS = CARTED.subcarts.flatMap((s) => s.cart_items);
const KEPT = Object.fromEntries(ITEMS.map((i) => [i.blueprint_id, scryfallOf(i.blueprint_id)]));
const STORED = { "banner-cardtrader-ids": KEPT, "banner-cardtrader-token": KEPT_TOKEN };
const HEADER = "Scryfall or TCGplayer ID,Name,Set,Variant,Finish,Condition,Language,Quantity,Price,EUR,Set Code,Blueprint";
const at = (opts = {}) => mount({ path: CART, ...opts });
const rows = async (it, i = 0) => (await it.file(i)).text.trim().split("\n");
const props = (pairs) => pairs.map(([name, value]) => ({ property: { name }, value }));

// more is a second seller's subcart: a foil Magic card, a Pokemon card, an
// accessory naming no game, and an item with no copies.
const more = {
  id: 8000002,
  seller: { username: "Seller B" },
  cart_items: [
    { id: 9000011, blueprint_id: 11, translated_name: "Foil One", expansion_translated_name: "Arabian Nights", version: null, quantity: 1, price_cents: 500, properties: props([["mtg_language", "it"], ["mtg_foil", "true"], ["condition", "Played"], ["collector_number", "7"]]) },
    { id: 9000012, blueprint_id: 12, translated_name: "Pikachu", expansion_translated_name: "Base Set", version: null, quantity: 1, price_cents: 100, properties: props([["pokemon_language", "en"], ["condition", "Near Mint"]]) },
    { id: 9000013, blueprint_id: 13, translated_name: "Planar Die", expansion_translated_name: "Planechase", version: null, quantity: 1, price_cents: 300, properties: props([["products_brand", "Wizards of the Coast"]]) },
    { id: 9000014, blueprint_id: 14, translated_name: "Gone", expansion_translated_name: "Arabian Nights", version: null, quantity: 0, price_cents: 300, properties: props([["mtg_language", "en"]]) },
  ],
};
const wider = { ...CARTED, subcarts: [...CARTED.subcarts, more] };

describe("the cart's lines", () => {
  const { CTB } = at();

  test("are every Magic item, in CardTrader's words where the upload reads them", () => {
    const r = CTB.cartLines(CARTED);
    expect(r.lines.length).toBe(2);
    expect(r.lines[0]).toMatchObject({ name: "Dandân", set: "Arabian Nights", variant: "012", finish: "", condition: "NM", language: "en", quantity: 2, paid: 2240, price: null, blueprint: 37705 });
    expect(r.lines[1]).toMatchObject({ name: "Stone-Throwing Devils", variant: "033a Dark Mana Version", condition: "SP" });
    expect(r.why).toBe("the cart is in EUR");
  });

  test("leave other games and what names no game out, and count them", () => {
    const r = CTB.cartLines(wider);
    expect(r.lines.map((l) => l.name)).toEqual(["Dandân", "Stone-Throwing Devils", "Foil One"]);
    expect(r.lines[2]).toMatchObject({ finish: "Foil", condition: "HP", language: "it" });
    expect(r.left).toEqual({ games: 1, nogame: 1 });
  });

  test("carry the price where the cart is in dollars", () => {
    const r = CTB.cartLines({ ...CARTED, currency: "USD" });
    expect(r.why).toBe("");
    expect(r.lines.map((l) => l.price)).toEqual([2240, 3938]);
  });

  test("take each set's expansion from the API's Magic expansions, by name", () => {
    const r = CTB.namedSets(CTB.cartLines(wider), [{ id: 4, game_id: 1, code: "arn", name: "Arabian Nights" }, { id: 9, game_id: 5, code: "x", name: "Arabian Nights" }]);
    expect(r.lines.map((l) => [l.expansion, l.code])).toEqual([[4, "arn"], [4, "arn"], [4, "arn"]]);
    expect(r.unnamed).toBe(0);
    expect(CTB.namedSets(CTB.cartLines(CARTED), []).unnamed).toBe(2);
  });
});

describe("the cart's panel", () => {
  test("is up on the cart with Load ids, Send to BAN and CSV", () => {
    const it = at();
    expect(it.shown()).toBe(true);
    expect(it.tip()).toBe("Load ids, once, for the cart, then Send to BAN or save it as CSV");
    expect(it.button(".ban-ids").textContent).toBe("Load ids");
  });

  test("CSV reads the cart page again and saves its Magic, asking the API nothing", async () => {
    const it = at({ cart: wider });
    it.csv();
    await it.done();
    expect(it.asked.map((a) => a.path)).toEqual([CART]);
    expect(it.api).toEqual([]);
    expect(it.saved[0].name).toMatch(/^cardtrader-cart-\d{4}-\d\d-\d\d\.csv$/);
    const lines = await rows(it);
    expect(lines[0]).toBe(HEADER);
    expect(lines[1]).toBe(",Dandân,Arabian Nights,012,,NM,en,2,,22.40,,37705");
    expect(lines.length).toBe(4);
    expect(it.tip()).toBe("Saved " + it.saved[0].name + ": 3 lines; left out: 1 line of other games, 1 line naming no game; no dollar prices, since the cart is in EUR; 3 lines without ids loaded: Load ids first");
  });

  test("CSV carries the ids kept, and says Refresh ids once every one is", async () => {
    const it = at({ stored: STORED });
    it.csv();
    await it.done();
    expect((await rows(it)).slice(1).map((r) => r.split(",")[0])).toEqual(ITEMS.map((i) => scryfallOf(i.blueprint_id)));
    expect(it.button(".ban-ids").textContent).toBe("Refresh ids");
  });

  test("Load ids names the sets through the API's expansions, and keeps what it finds", async () => {
    const it = at();
    it.button(".ban-ids").click();
    await it.done();
    expect(it.asked.map((a) => a.path)).toEqual([CART, DOCS]);
    expect(it.api.map((a) => a.path + (a.expansion ? "?" + a.expansion : ""))).toEqual(["/api/v2/expansions", "/api/v2/blueprints/export?" + fixture("expansions.json").find((e) => e.name === "Arabian Nights").id]);
    expect(it.stored("banner-cardtrader-ids")).toEqual(KEPT);
    expect(it.tip()).toBe("Loaded ids from 1 expansion: 2 of 2 lines have one");
    expect(it.button(".ban-ids").textContent).toBe("Refresh ids");
  });

  test("Load ids says which lines' sets the API does not list", async () => {
    const lost = { ...CARTED, subcarts: [{ ...CARTED.subcarts[0], cart_items: [ITEMS[0], { ...ITEMS[1], expansion_translated_name: "Nowhere" }] }] };
    const it = at({ cart: lost });
    it.button(".ban-ids").click();
    await it.done();
    expect(it.tip()).toBe("Loaded ids from 1 expansion: 1 of 2 lines have one; 1 line whose set CardTrader's API does not list");
    it.csv();
    await it.done();
    expect(it.tip()).toBe("Saved " + it.saved[0].name + ": 2 lines; no dollar prices, since the cart is in EUR; 1 line whose set CardTrader's API does not list");
  });

  test("Send to BAN hands mtgban the cart's Magic", async () => {
    const it = at({ stored: STORED });
    it.send();
    expect(it.tabs.map((t) => t.url)).toEqual(["https://mtgban.com/upload/handoff"]);
    await it.settle();
    it.ready();
    await it.settle();
    const csv = it.tabs[0].posted[0].data.csv.trim().split("\n");
    expect(csv[0]).toBe(HEADER);
    expect(csv.length).toBe(3);
    expect(it.tip()).toBe("Sent 3 cards to BAN; no dollar prices, since the cart is in EUR");
  });

  test("refuses a cart with no Magic, and a page with no cart", async () => {
    const none = at({ cart: { ...CARTED, subcarts: [{ ...more, cart_items: [more.cart_items[1]] }] } });
    none.csv();
    await none.done();
    expect(none.saved.length).toBe(0);
    expect(none.tip()).toBe("Your cart holds no Magic; left out: 1 line of other games");
    const empty = at({ cart: "<p>Sign in</p>" });
    empty.csv();
    await empty.done();
    expect(empty.failed()).toBe(true);
    expect(empty.tip()).toBe("CardTrader's cart page holds no cart");
  });
});
