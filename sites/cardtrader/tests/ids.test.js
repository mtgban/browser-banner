// Ids from CardTrader's API, loaded on their own click with the token its API
// page shows the account, and kept for Send to BAN and CSV.

import { test, expect, describe } from "bun:test";
import { mount, fixture, scryfallOf, tcgOf, TOKEN, KEPT_TOKEN, DOCS } from "./panel.js";

const ORDER = fixture("order.json");
const MAGIC = ORDER.order_items.filter((i) => i.game_id === 1);
const BLUEPRINTS = [...new Set(MAGIC.map((i) => i.blueprint.id))];
const EXPANSIONS = [...new Set(MAGIC.map((i) => String(i.blueprint.expansion.id)))].sort((a, b) => a - b);
const KEPT = Object.fromEntries(BLUEPRINTS.map((id) => [id, scryfallOf(id)]));
const STORED = { "banner-cardtrader-ids": KEPT, "banner-cardtrader-token": KEPT_TOKEN };
const at = (opts = {}) => mount({ path: "/en-EU/orders/1000001", ...opts });
const firstColumn = async (it, i = 0) => (await it.file(i)).text.trim().split("\n").slice(1).map((r) => r.split(",")[0]);
const load = (it) => it.button(".ban-ids").click();

describe("Load ids", () => {
  test("asks four expansions at a time with the account's token, and keeps what it finds", async () => {
    const it = at();
    load(it);
    await it.done();
    expect(it.asked.map((a) => a.path)).toEqual(["/en-EU/orders/1000001.json", DOCS]);
    expect(it.api.map((a) => a.expansion)).toEqual(EXPANSIONS);
    expect(it.api.every((a) => a.auth === "Bearer " + TOKEN)).toBe(true);
    const start = it.api[0].at;
    expect(it.api.map((a) => a.at - start)).toEqual([0, 10, 20, 30, 50, 60, 70, 80, 100]);
    expect(it.stored("banner-cardtrader-ids")).toEqual(KEPT);
    expect(it.stored("banner-cardtrader-token")).toEqual(KEPT_TOKEN);
    expect(it.tip()).toBe("Loaded ids from 9 expansions: 9 of 9 lines have one");
    expect(it.heading()).toContain("9/9 ids");
  });

  test("asks only for blueprints not kept, with the token kept", async () => {
    const one = MAGIC[0].blueprint;
    const kept = { ...KEPT };
    delete kept[one.id];
    const it = at({ stored: { ...STORED, "banner-cardtrader-ids": kept } });
    load(it);
    await it.done();
    expect(it.api.map((a) => a.expansion)).toEqual([String(one.expansion.id)]);
    expect(it.asked.map((a) => a.path)).toEqual(["/en-EU/orders/1000001.json"]);
  });

  test("refreshes every expansion of an order whose ids are all kept", async () => {
    const it = at({ stored: STORED });
    load(it);
    await it.done();
    expect(it.api.map((a) => a.expansion)).toEqual(EXPANSIONS);
    expect(it.tip()).toBe("Refreshed ids from 9 expansions: 9 of 9 lines have one");
  });

  test("takes the TCGplayer id where there is no Scryfall id, and counts a blueprint with neither", async () => {
    const [tcgOnly, neither] = [MAGIC[1].blueprint.id, MAGIC[2].blueprint.id];
    const it = at({ ids: (id) => (id === tcgOnly || id === neither ? null : scryfallOf(id)), tcg: (id) => (id === neither ? null : tcgOf(id)) });
    load(it);
    await it.done();
    const kept = it.stored("banner-cardtrader-ids");
    expect([kept[tcgOnly], kept[neither]]).toEqual([String(tcgOf(tcgOnly)), ""]);
    expect(it.tip()).toBe("Loaded ids from 9 expansions: 8 of 9 lines have one; 1 line CardTrader names no id for");
  });

  test("reads the token again, once, when the one kept is refused", async () => {
    const it = at({ stored: { "banner-cardtrader-token": { account: "tester", token: "old-token" } } });
    load(it);
    await it.done();
    expect(it.api.slice(0, 4).every((a) => a.auth === "Bearer old-token")).toBe(true);
    expect(it.api.slice(4).every((a) => a.auth === "Bearer " + TOKEN)).toBe(true);
    expect(it.api.length).toBe(4 + EXPANSIONS.length);
    expect(it.asked.filter((a) => a.path === DOCS).length).toBe(1);
    expect(it.stored("banner-cardtrader-token")).toEqual(KEPT_TOKEN);
    expect(it.stored("banner-cardtrader-ids")).toEqual(KEPT);
  });

  test("says why when the API refuses the token", async () => {
    const it = at({ answer: (path) => (path === DOCS ? Promise.resolve({ ok: true, status: 200, headers: { get: () => null }, text: () => Promise.resolve('<textarea id="token">wrong</textarea>') }) : null) });
    load(it);
    await it.done();
    expect(it.api.length).toBe(4);
    expect(it.asked.filter((a) => a.path === DOCS).length).toBe(2);
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("No ids loaded: CardTrader's API refused the token; 9 lines without ids loaded: Load ids first");
  });

  test("stops every request once one fails", async () => {
    const it = at({ apiStatus: (expansion) => (String(expansion) === EXPANSIONS[0] ? 500 : 200) });
    load(it);
    await it.done();
    expect(it.api.length).toBe(4);
    expect(it.tip()).toBe("Stopped after 3 of 9 expansions: CardTrader answered 500; 6 lines without ids loaded: Load ids first");
  });

  test("an answer that is no list fails, and marks no blueprint as having no id", async () => {
    const it = at({ exported: () => ({ error: "odd" }) });
    load(it);
    await it.done();
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("No ids loaded: CardTrader's API did not answer with a list; 9 lines without ids loaded: Load ids first");
    expect(it.stored("banner-cardtrader-ids")).toBe(null);
  });

  test("says why when the API asks to slow down", async () => {
    const it = at({ apiStatus: () => 429 });
    load(it);
    await it.done();
    expect(it.tip()).toBe("No ids loaded: CardTrader asked to slow down; wait a minute and try again; 9 lines without ids loaded: Load ids first");
  });

  test("says why when the API page shows no token", async () => {
    const it = at({ token: "" });
    load(it);
    await it.done();
    expect(it.api).toEqual([]);
    expect(it.tip()).toBe("No ids loaded: CardTrader's API page shows no token; 9 lines without ids loaded: Load ids first");
    expect(it.stored("banner-cardtrader-token")).toBe(null);
  });

  test("stops asking when Escape stops it, keeping what it found", async () => {
    const it = at();
    load(it);
    await it.settle(60);
    it.escape();
    await it.settle(1000);
    expect(it.api.length).toBeGreaterThan(0);
    expect(it.api.length).toBeLessThan(EXPANSIONS.length);
    expect(Object.keys(it.stored("banner-cardtrader-ids") || {}).length).toBeGreaterThan(0);
  });
});

describe("the token", () => {
  const tokens = (it) => [...new Set(it.api.map((a) => a.auth))];
  const docs = (it) => it.asked.filter((a) => a.path === DOCS).length;
  const other = { "banner-cardtrader-token": { account: "someone-else", token: "their-token" } };

  test("a token kept for another account is not used, and the one read is kept in its place", async () => {
    const it = at({ stored: other });
    load(it);
    await it.done();
    expect(tokens(it)).toEqual(["Bearer " + TOKEN]);
    expect(docs(it)).toBe(1);
    expect(it.stored("banner-cardtrader-token")).toEqual(KEPT_TOKEN);
  });

  test("a token kept with no account's name is read again", async () => {
    const it = at({ stored: { "banner-cardtrader-token": "whose-token" } });
    load(it);
    await it.done();
    expect(tokens(it)).toEqual(["Bearer " + TOKEN]);
    expect(it.stored("banner-cardtrader-token")).toEqual(KEPT_TOKEN);
  });

  test("where the page names no account the token is read afresh, and not kept", async () => {
    const it = at({ menu: "", stored: other });
    load(it);
    await it.done();
    expect(tokens(it)).toEqual(["Bearer " + TOKEN]);
    expect(it.stored("banner-cardtrader-token")).toEqual(other["banner-cardtrader-token"]);
    expect(it.tip()).toBe("Loaded ids from 9 expansions: 9 of 9 lines have one");
  });

  test("keeps a token under the account its API page names", async () => {
    const it = at({ docsMenu: '<div class="dropdown-menu"><a href="/en-EU/users/another">My items</a></div>' });
    load(it);
    await it.done();
    expect(it.stored("banner-cardtrader-token")).toEqual({ account: "another", token: TOKEN });
  });

  test("the account is the one profile the menu links to, or none", () => {
    const { CTB, window } = at();
    const menu = (...hrefs) => new window.DOMParser().parseFromString('<div class="dropdown-menu">' + hrefs.map((h) => '<a href="' + h + '">x</a>').join("") + '</div><a href="/en-EU/users/seller">x</a>', "text/html");
    expect(CTB.account(menu("/en-EU/orders", "/en-EU/users/tester", "/users/tester/"))).toBe("tester");
    expect(CTB.account(menu("/en-EU/users/tester", "/en-EU/users/another"))).toBe("");
    expect(CTB.account(menu("/en-EU/orders"))).toBe("");
  });
});

describe("the button's word", () => {
  test("is Load ids until the order shown is read with every id kept, then Refresh ids", async () => {
    const it = at();
    expect(it.button(".ban-ids").textContent).toBe("Load ids");
    load(it);
    await it.done();
    expect(it.button(".ban-ids").textContent).toBe("Refresh ids");
  });

  test("goes back to Load ids on another order, and to Refresh ids on the one read", async () => {
    const it = at({ stored: STORED });
    it.csv();
    await it.done();
    expect(it.button(".ban-ids").textContent).toBe("Refresh ids");
    it.visit("/en-EU/orders/1000002");
    await it.settle();
    expect(it.button(".ban-ids").textContent).toBe("Load ids");
    it.visit("/en-EU/orders/1000001");
    await it.settle();
    expect(it.button(".ban-ids").textContent).toBe("Refresh ids");
  });

  test("stays Load ids on an order read with ids missing", async () => {
    const it = at();
    it.csv();
    await it.done();
    expect(it.button(".ban-ids").textContent).toBe("Load ids");
  });
});

describe("Send to BAN and CSV", () => {
  test("carry the ids kept, asking the API nothing", async () => {
    const it = at({ stored: STORED });
    it.csv();
    await it.done();
    expect(await firstColumn(it)).toEqual(MAGIC.map((i) => scryfallOf(i.blueprint.id)));
    expect(it.api).toEqual([]);
    expect(it.asked.map((a) => a.path)).toEqual(["/en-EU/orders/1000001.json"]);
  });

  test("go without ids not loaded, and say so", async () => {
    const it = at();
    it.csv();
    await it.done();
    expect((await firstColumn(it)).every((c) => c === "")).toBe(true);
    expect(it.api).toEqual([]);
    expect(it.tip()).toBe("Saved cardtrader-order-20261105test00.csv; left out: 2 lines of other games; 9 lines without ids loaded: Load ids first");
  });

  test("carry the ids a Load ids click found", async () => {
    const it = at();
    load(it);
    await it.done();
    it.send();
    await it.settle();
    it.ready();
    await it.settle();
    const csv = it.tabs[0].posted[0].data.csv.split("\n");
    expect(csv[0].startsWith("Scryfall or TCGplayer ID,Name,Set,")).toBe(true);
    expect(csv[1].split(",")[0]).toBe(scryfallOf(MAGIC[0].blueprint.id));
    expect(it.tip()).toBe("Sent 9 cards to BAN; left out: 2 lines of other games");
  });
});
