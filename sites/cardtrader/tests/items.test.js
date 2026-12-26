// The account's own items: every product it lists, from CardTrader's API, as
// CSV or sent to BAN, with the ids kept.

import { test, expect, describe } from "bun:test";
import { mount, fixture, scryfallOf, TOKEN, KEPT_TOKEN, DOCS, ITEMS } from "./panel.js";

const PRODUCTS = fixture("inventory.json");
const EXPANSIONS = [...new Set(PRODUCTS.map((p) => String(p.expansion.id)))].sort((a, b) => a - b);
const KEPT = Object.fromEntries(PRODUCTS.map((p) => [p.blueprint_id, scryfallOf(p.blueprint_id)]));
const HEADER = "Scryfall or TCGplayer ID,Name,Set,Variant,Finish,Condition,Language,Quantity,Price,EUR,Set Code,Blueprint";
const LISTS = ["/api/v2/products/export", "/api/v2/expansions"];
const at = (opts = {}) => mount({ path: ITEMS, ...opts });
const rows = async (it, i = 0) => (await it.file(i)).text.trim().split("\n");

describe("the inventory's lines", () => {
  const { CTB } = at();
  const read = CTB.inventoryLines(PRODUCTS, fixture("expansions.json"));

  test("are every Magic product with copies, in CardTrader's words where the upload reads them", () => {
    expect(read.lines.length).toBe(10);
    expect(read.lines.map((l) => l.condition)).toEqual(["NM", "NM", "SP", "MP", "HP", "PO", "NM", "SP", "", ""]);
    expect(read.lines[1]).toMatchObject({ name: "Enthusiastic Mechanaut", set: "Kamigawa: Neon Dynasty", code: "neo", variant: "218", finish: "Foil", language: "en", quantity: 5, paid: 41, price: null });
    expect(read.lines[2]).toMatchObject({ name: "Junún Efreet", set: "Rinascimento", language: "it" });
    expect(read.lines[8]).toMatchObject({ name: "Core 2020 Booster", set: "Core Set 2020", variant: "" });
    expect(read.lines.every((l, i) => l.blueprint === PRODUCTS[i].blueprint_id && l.expansion === PRODUCTS[i].expansion.id)).toBe(true);
  });

  test("carry no dollars where the account lists in another currency", () => {
    expect(read.currency).toBe("EUR");
    expect(read.why).toBe("they are listed in EUR");
    expect(read.lines.every((l) => l.price === null)).toBe(true);
  });

  test("carry the price where the account lists in dollars", () => {
    const usd = CTB.inventoryLines(PRODUCTS.map((p) => ({ ...p, price_currency: "USD" })), []);
    expect(usd.why).toBe("");
    expect(usd.lines.map((l) => l.price)).toEqual(PRODUCTS.map((p) => p.price_cents));
  });

  test("carry no price at all where the account lists in two currencies", () => {
    const two = CTB.inventoryLines(PRODUCTS.map((p, i) => ({ ...p, price_currency: i ? "EUR" : "USD" })), []);
    expect(two.why).toBe("they are listed in more than one currency");
    expect(two.lines.every((l) => l.paid === null && l.price === null)).toBe(true);
  });

  test("leave other games out, and count them, and skip a product with no copies", () => {
    const other = CTB.inventoryLines([...PRODUCTS, { ...PRODUCTS[0], game_id: 5 }, { ...PRODUCTS[0], quantity: 0 }], []);
    expect(other.lines.length).toBe(10);
    expect(other.left).toEqual({ games: 1, graded: 0 });
  });

  test("leave graded copies out, and count them", () => {
    const graded = CTB.inventoryLines(PRODUCTS.map((p, i) => (i < 2 ? { ...p, graded: true } : p)), []);
    expect(graded.lines.length).toBe(8);
    expect(graded.lines[0].name).toBe(PRODUCTS[2].name_en);
    expect(graded.left).toEqual({ games: 0, graded: 2 });
  });
});

describe("the account's own items", () => {
  const { CTB, window } = at();
  const doc = new window.DOMParser().parseFromString(window.document.body.innerHTML, "text/html");

  test("are the profile the account menu links to", () => {
    expect(CTB.ownItems(doc, ITEMS)).toBe(true);
    expect(CTB.ownItems(doc, ITEMS + "/")).toBe(true);
  });

  test("and not another's profile, nor a page under one", () => {
    expect(CTB.ownItems(doc, "/en-EU/users/someone")).toBe(false);
    expect(CTB.ownItems(doc, ITEMS + "/edit")).toBe(false);
    expect(CTB.ownItems(doc, "/en-EU/users/sign_out")).toBe(false);
  });

  test("put the panel up, and nowhere else", () => {
    expect(at().shown()).toBe(true);
    expect(at({ path: "/en-EU/users/someone" }).shown()).toBe(false);
    expect(at({ html: "" }).shown()).toBe(false);
  });
});

describe("CSV", () => {
  test("asks the API for the products and the expansions with the account's token, and saves them", async () => {
    const it = at();
    expect(it.tip()).toBe("Load ids, once, for everything you list, then Send to BAN or save it as CSV");
    it.csv();
    await it.done();
    expect(it.asked.map((a) => a.path)).toEqual([DOCS]);
    expect(it.api.map((a) => a.path)).toEqual(LISTS);
    expect(it.api.every((a) => a.auth === "Bearer " + TOKEN)).toBe(true);
    const name = it.saved[0].name;
    expect(name).toMatch(/^cardtrader-inventory-\d{4}-\d\d-\d\d\.csv$/);
    const lines = await rows(it);
    expect(lines[0]).toBe(HEADER);
    expect(lines.length).toBe(11);
    expect(lines[1]).toBe(",Heroes' Bane,The List - Mystery Booster 2,,,NM,en,2,,0.10,plist2," + PRODUCTS[0].blueprint_id);
    expect(it.heading()).toContain("23 cards");
    expect(it.tip()).toBe("Saved " + name + ": 10 lines; no dollar prices, since they are listed in EUR; 10 lines without ids loaded: Load ids first");
  });

  test("carries the ids kept, and asks for no more", async () => {
    const it = at({ stored: { "banner-cardtrader-ids": KEPT, "banner-cardtrader-token": KEPT_TOKEN } });
    it.csv();
    await it.done();
    expect(it.asked).toEqual([]);
    expect(it.api.map((a) => a.path)).toEqual(LISTS);
    expect((await rows(it)).slice(1).map((r) => r.split(",")[0])).toEqual(PRODUCTS.map((p) => scryfallOf(p.blueprint_id)));
  });

  test("writes no price in a currency whose decimals are not known", async () => {
    const it = at({ products: PRODUCTS.map((p) => ({ ...p, price_currency: "JPY" })), stored: { "banner-cardtrader-ids": KEPT } });
    it.csv();
    await it.done();
    expect((await rows(it))[1]).toContain(",NM,en,2,,,plist2,");
    expect(it.tip()).toContain("; no dollar prices, since they are listed in JPY; no JPY prices, since its decimals are not known");
  });

  test("lists the signed-in account's items, whoever's token is kept", async () => {
    const it = at({ stored: { "banner-cardtrader-token": { account: "someone-else", token: "their-token" } } });
    it.csv();
    await it.done();
    expect(it.api.map((a) => a.auth)).toEqual(["Bearer " + TOKEN, "Bearer " + TOKEN]);
    expect(it.asked.map((a) => a.path)).toEqual([DOCS]);
  });

  test("reads the token again when the one kept is refused", async () => {
    const it = at({ stored: { "banner-cardtrader-token": { account: "tester", token: "old-token" } } });
    it.csv();
    await it.done();
    expect(it.api.map((a) => a.auth)).toEqual(["Bearer old-token", "Bearer " + TOKEN, "Bearer " + TOKEN]);
    expect(it.asked.map((a) => a.path)).toEqual([DOCS]);
    expect(it.saved.length).toBe(1);
  });

  test("says why when the API will not list the products", async () => {
    const it = at({ listStatus: (path) => (path === LISTS[0] ? 500 : 200) });
    it.csv();
    await it.done();
    expect(it.saved.length).toBe(0);
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("CardTrader answered 500");
  });

  test("says the API gave no list rather than that no Magic is listed", async () => {
    const it = at({ products: { products: [] } });
    it.csv();
    await it.done();
    expect(it.saved.length).toBe(0);
    expect(it.tip()).toBe("CardTrader's API did not answer with a list");
  });

  test("refuses an inventory with no Magic", async () => {
    const it = at({ products: PRODUCTS.map((p) => ({ ...p, game_id: 5 })) });
    it.csv();
    await it.done();
    expect(it.saved.length).toBe(0);
    expect(it.tip()).toBe("You list no Magic items; left out: 10 lines of other games");
  });
});

describe("graded copies", () => {
  test("are left out of the CSV, and the panel says how many", async () => {
    const it = at({ products: PRODUCTS.map((p, i) => (i < 2 ? { ...p, graded: true } : { ...p, game_id: i === 2 ? 5 : p.game_id })) });
    it.csv();
    await it.done();
    expect((await rows(it)).length).toBe(8);
    expect(it.tip()).toBe("Saved " + it.saved[0].name + ": 7 lines; left out: 1 line of other games, 2 graded; no dollar prices, since they are listed in EUR; 7 lines without ids loaded: Load ids first");
  });
});

describe("Load ids", () => {
  test("asks for the expansions of every product, and keeps what it finds", async () => {
    const it = at();
    it.button(".ban-ids").click();
    await it.done();
    expect(it.api.slice(0, 2).map((a) => a.path)).toEqual(LISTS);
    expect(it.api.slice(2).map((a) => a.expansion)).toEqual(EXPANSIONS);
    expect(it.stored("banner-cardtrader-ids")).toEqual(KEPT);
    expect(it.tip()).toBe("Loaded ids from 8 expansions: 10 of 10 lines have one");
    expect(it.heading()).toContain("10/10 ids");
  });

  test("asks them all again where every one is kept", async () => {
    const it = at({ stored: { "banner-cardtrader-ids": KEPT, "banner-cardtrader-token": KEPT_TOKEN } });
    it.button(".ban-ids").click();
    await it.done();
    expect(it.api.slice(2).map((a) => a.expansion)).toEqual(EXPANSIONS);
    expect(it.tip()).toBe("Refreshed ids from 8 expansions: 10 of 10 lines have one");
  });

  test("says how far it got when an expansion fails", async () => {
    const it = at({ apiStatus: (expansion) => (String(expansion) === EXPANSIONS[0] ? 500 : 200) });
    it.button(".ban-ids").click();
    await it.done();
    expect(it.failed()).toBe(true);
    expect(it.tip()).toMatch(/^Stopped after 3 of 8 expansions: CardTrader answered 500; \d+ lines without ids loaded: Load ids first$/);
  });
});

describe("the button's word", () => {
  test("is Load ids until the items are read with every id kept, then Refresh ids", async () => {
    const it = at();
    it.csv();
    await it.done();
    expect(it.button(".ban-ids").textContent).toBe("Load ids");
    it.button(".ban-ids").click();
    await it.done();
    expect(it.button(".ban-ids").textContent).toBe("Refresh ids");
  });

  test("is Refresh ids once a CSV finds every id kept", async () => {
    const it = at({ stored: { "banner-cardtrader-ids": KEPT, "banner-cardtrader-token": KEPT_TOKEN } });
    expect(it.button(".ban-ids").textContent).toBe("Load ids");
    it.csv();
    await it.done();
    expect(it.button(".ban-ids").textContent).toBe("Refresh ids");
  });
});

describe("Send to BAN", () => {
  test("opens mtgban's page on the click and hands it the products", async () => {
    const it = at({ stored: { "banner-cardtrader-ids": KEPT, "banner-cardtrader-token": KEPT_TOKEN } });
    it.send();
    expect(it.tabs.map((t) => t.url)).toEqual(["https://mtgban.com/upload/handoff"]);
    await it.settle();
    it.ready();
    await it.settle();
    const csv = it.tabs[0].posted[0].data.csv.trim().split("\n");
    expect(csv[0]).toBe(HEADER);
    expect(csv.length).toBe(11);
    expect(it.tip()).toBe("Sent 23 cards to BAN; no dollar prices, since they are listed in EUR");
  });

  test("runs one thing at a time, a send still waiting included", async () => {
    const it = at();
    it.send();
    it.csv();
    it.button(".ban-ids").click();
    await it.settle();
    expect(it.api.map((a) => a.path)).toEqual(LISTS);
    expect(it.saved.length).toBe(0);
  });

  test("Escape while a send waits closes its tab and hands over nothing", async () => {
    const it = at({ stored: { "banner-cardtrader-ids": KEPT, "banner-cardtrader-token": TOKEN } });
    it.send();
    await it.settle(100);
    it.escape();
    expect(it.tabs[0].closed).toBe(true);
    it.tabs[0].closed = false;
    it.ready();
    await it.settle(100);
    expect(it.tabs[0].posted).toEqual([]);
  });

  test("Escape stops what runs", async () => {
    const it = at({ apiDelay: 500 });
    it.csv();
    await it.settle(100);
    it.escape();
    await it.settle(2000);
    expect(it.busy()).toBe(false);
    expect(it.saved.length).toBe(0);
  });
});
