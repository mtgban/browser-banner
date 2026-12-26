// An order's cards, from the buttons each order on the account page carries.

import { test, expect, describe } from "bun:test";
import { mount, listPages, PRODUCTS, ORDERS, EMPTY, LIST, FEED } from "./panel.js";

const HEADER = "TCGplayer Product ID,Name,Set,Number,Finish,Condition,Language,Quantity,Price,CAD,Title";
const CSV = [
  HEADER,
  "14656,Tormod's Crypt,TSB,115,Foil,MP,,1,69.64,97.50,Tormod's Crypt - Timeshifted (Foil) (TSP) - MP",
  "9331,Tireless Tribe,ODY,056,Foil,MP,,6,22.50,31.50,Tireless Tribe (Foil) (ODY) - MP",
  "7421,Armadillo Cloak,INV,229,Foil,MP,,1,16.61,23.25,Armadillo Cloak (Foil) (INV) - MP",
  "7421,Armadillo Cloak,INV,229,Foil,SP,,4,19.93,27.90,Armadillo Cloak (Foil) (INV) - SP",
  "",
].join("\n");
const recap = (p) => p.tip();

describe("an order's buttons", () => {
  test("are Send to BAN and CSV, in the order's own row", () => {
    const p = mount();
    expect(p.orderButtons()).toEqual(["Send to BAN", "CSV"]);
  });

  test("come back when the account page draws its orders again, once each", async () => {
    const p = mount();
    p.draw(listPages({ count: 2 })[0]);
    await p.settle(2000);
    expect([p.orderButtons(0), p.orderButtons(1)]).toEqual([["Send to BAN", "CSV"], ["Send to BAN", "CSV"]]);
  });

  test("are not on the copies the account page keeps to draw from", async () => {
    const p = mount();
    const doc = p.window.document;
    const hidden = doc.createElement("div");
    hidden.className = "flits-hidden-divs";
    hidden.appendChild(doc.querySelector(".flits-order-card").cloneNode(true));
    doc.body.appendChild(hidden);
    hidden.querySelectorAll(".ban-order").forEach((b) => b.remove());
    await p.settle(2000);
    expect(hidden.querySelectorAll(".ban-order").length).toBe(0);
  });

  test("work on a card the page copied with them", async () => {
    const p = mount();
    const doc = p.window.document;
    const box = doc.getElementById("flits_tab_order");
    const copy = doc.querySelector(".flits-order-card").cloneNode(true);
    box.innerHTML = "";
    box.appendChild(copy);
    p.orderCSV();
    await p.done();
    expect((await p.file()).name).toBe("401games-order-401-1000001.csv");
  });

  test("are not on the placeholder the account page draws while it loads", async () => {
    const p = mount({ drawn: listPages({ change: (card) => card.classList.add("flits-skeleton-order-card") })[0] });
    await p.settle(2000);
    expect(p.window.document.querySelectorAll(".ban-order").length).toBe(0);
  });
});

describe("an order's CSV", () => {
  test("is its Magic singles, priced in dollars at the day's rate beside what each cost", async () => {
    const p = mount();
    p.orderCSV();
    await p.done();
    expect(await p.file()).toEqual({ name: "401games-order-401-1000001.csv", text: CSV });
    expect(recap(p)).toBe("Saved 401games-order-401-1000001.csv");
  });

  test("reads the list as the server sends it, each product once, then the rate", async () => {
    const p = mount();
    p.orderCSV();
    await p.done();
    expect(p.asked).toEqual([
      LIST + "1",
      "/products/tormods-crypt-timeshifted-foil-tsp.js",
      "/products/tireless-tribe-foil-ody.js",
      "/products/armadillo-cloak-foil-inv.js",
      FEED,
    ]);
  });

  test("finds an order on a later page of the list", async () => {
    const pages = listPages({ count: 12 });
    const p = mount({ pages, drawn: pages[1] });
    p.orderCSV(1);
    await p.done();
    expect((await p.file()).name).toBe("401games-order-401-1000012.csv");
    expect(p.asked.slice(0, 2)).toEqual([LIST + "1", LIST + "2"]);
  });

  test("leaves every price empty without a rate, and says so", async () => {
    const p = mount({ rate: null });
    p.orderCSV();
    await p.done();
    const lines = (await p.file()).text.split("\n");
    expect(lines[1]).toBe("14656,Tormod's Crypt,TSB,115,Foil,MP,,1,,97.50,Tormod's Crypt - Timeshifted (Foil) (TSP) - MP");
    expect(recap(p)).toBe("Saved 401games-order-401-1000001.csv; 4 lines without a price (no exchange rate)");
  });

  test("takes the feed's rate only as a positive number", () => {
    const G4B = mount().G4B;
    expect([G4B.cadPerDollar({ usd: { cad: 1.37 } }), G4B.cadPerDollar({ usd: { cad: 0 } }), G4B.cadPerDollar({ usd: { cad: "1.37" } }), G4B.cadPerDollar({ usd: {} }), G4B.cadPerDollar(null)]).toEqual([1.37, null, null, null, null]);
  });

  test("leaves out what the store no longer lists, and says so", async () => {
    const products = { ...PRODUCTS };
    delete products["tireless-tribe-foil-ody"];
    const p = mount({ products });
    p.orderCSV();
    await p.done();
    expect((await p.file()).text.split("\n").length).toBe(5);
    expect(recap(p)).toBe("Saved 401games-order-401-1000001.csv; left out: 1 line the store no longer lists");
  });

  test("is refused, saving nothing, where the lines do not come to the subtotal", async () => {
    const pages = listPages({ change: (card) => (card.querySelector(".flits-price-row .flits-strong").textContent = "$421.36") });
    const p = mount({ pages });
    p.orderCSV();
    await p.done();
    expect([p.saved.length, p.failed(), recap(p)]).toEqual([0, true, p.G4B.SHORT]);
  });

  test("is refused where the list no longer holds the order", async () => {
    const p = mount({ pages: [EMPTY], drawn: ORDERS });
    p.orderCSV();
    await p.done();
    expect([p.saved.length, recap(p)]).toEqual([0, "The order list does not hold 401-1000001"]);
  });

  test("says so where the order holds no Magic single", async () => {
    const products = Object.fromEntries(Object.entries(PRODUCTS).map(([h, r]) => [h, { ...r, type: "Board Games" }]));
    const p = mount({ products });
    p.orderCSV();
    await p.done();
    expect([p.saved.length, recap(p)]).toEqual([0, "No Magic singles in this order; left out: 4 lines of other products"]);
  });

  test("says so where the store has signed the visitor out", async () => {
    const p = mount({ answer: (url) => (url.startsWith(LIST) ? Promise.resolve({ ok: true, status: 200, url: "https://store.401games.ca/account/login", headers: { get: () => null } }) : null) });
    p.orderCSV();
    await p.done();
    expect([p.saved.length, recap(p)]).toEqual([0, p.G4B.SIGNED_OUT]);
  });

  test("stops on Escape, saving nothing", async () => {
    const p = mount();
    p.window.G4B.PACE = 500;
    p.orderCSV();
    await p.settle(10);
    p.escape();
    await p.settle(3000);
    expect([p.saved.length, p.busy()]).toEqual([0, false]);
  });
});

describe("an order's Send to BAN", () => {
  test("opens mtgban's upload on the click and hands it the CSV once the order is read", async () => {
    const p = mount();
    p.orderSend();
    expect(p.tabs.length).toBe(1);
    await p.settle(200);
    p.ready();
    await p.settle(200);
    const posted = p.tabs[0].posted[0].data;
    expect([posted.type, posted.rows, posted.csv]).toEqual(["mtgban-handoff-rows", 4, CSV]);
    expect(recap(p)).toBe("Sent 12 cards to BAN");
  });

  test("closes the tab and says why where the order cannot be read", async () => {
    const pages = listPages({ change: (card) => card.querySelector(".flits-order-item").remove() });
    const p = mount({ pages });
    p.orderSend();
    await p.settle(200);
    expect([p.tabs[0].closed, p.failed(), recap(p)]).toEqual([true, true, p.G4B.SHORT]);
  });

  test("Escape while a send waits closes its tab and hands over nothing", async () => {
    const it = mount();
    it.orderSend();
    await it.settle(500);
    it.escape();
    expect(it.tabs[0].closed).toBe(true);
    it.tabs[0].closed = false;
    it.ready();
    await it.settle(500);
    expect(it.tabs[0].posted).toEqual([]);
  });

  test("asks once where Send is pressed again while the order is read", async () => {
    const it = mount();
    it.orderSend();
    it.orderSend();
    await it.settle(500);
    expect(it.tabs.length).toBe(1);
    expect(it.asked.filter((u) => u === LIST + "1").length).toBe(1);
  });

  test("says so when pop-ups are blocked", async () => {
    const p = mount({ blockPopups: true });
    p.orderSend();
    await p.settle(200);
    expect([p.failed(), recap(p)]).toEqual([true, p.G4B.BLOCKED]);
  });
});
