// A replacement package sent on its own: its cards from its page's data,
// priced by the items of the package it replaces.

import { test, expect, describe } from "bun:test";
import { mount, text } from "./panel.js";
import { packageBody, pageItem } from "./pages.js";

const WHOLE = "3e28cf57-6020-47e1-89ca-f4ee167de083";
const REPLACED = "c86308a3-429b-4def-959c-11d466f6d437";
const ID = "9a1f3c2e-4b5d-4e6f-8a7b-1c2d3e4f5a6b";
const PATH = "/settings/orders/suborder/" + ID;
const HEADER = "Scryfall ID,Name,Set,Number,Finish,Condition,Language,Quantity,Price";

const detail = () => JSON.parse(text("order.json")).order;
const GEARHULK = { name: "Verdurous Gearhulk", set: "PKLD", number: "172s", scryfallId: "e179f773-a6e0-43c0-9514-b7dde2ad0478", finish: "FO", condition: "NM", price: 250 };

// The replacement's own page: its heading and the alert linking what it replaces.
const page = (links = `<a href="https://manapool.com/settings/orders/suborder/${REPLACED}">this sub-order</a>`) =>
  `<main><div><div><h1>Replacement or Remedial Order #9001</h1></div></div>
   <div role="alert"><div>This is a replacement or remediation for ${links}.</div></div>
   <a href="https://manapool.com/shop/seller-z">Seller Z</a>
   <a href="/settings/orders/suborder/254746ab-089b-48a5-9583-dbe120d1ec6b">another package</a></main>`;

function open({ items = [pageItem(GEARHULK)], reports, status, order, replacement = {}, replaced = {}, links } = {}) {
  return mount({
    path: PATH,
    page: page(links),
    order: order ? { order } : undefined,
    pages: {
      [ID]: packageBody({ id: ID, buyerOrderId: "11111111-2222-4333-8444-555555555555", remediates: REPLACED, items, reports, status, ...replacement }),
      [REPLACED]: packageBody({ id: REPLACED, buyerOrderId: WHOLE, ...replaced }),
    },
  });
}

describe("a replacement package's panel", () => {
  test("sends the cards it sent, at what was paid for those they replace", async () => {
    const it = open();
    it.send();
    await it.settle();
    expect(it.asked).toEqual([
      PATH + "/__data.json",
      "/settings/orders/suborder/" + REPLACED + "/__data.json",
      "/api/v1/buyer/orders/" + WHOLE,
    ]);
    expect(it.sent().csv.trimEnd().split("\n")).toEqual([HEADER, "e179f773-a6e0-43c0-9514-b7dde2ad0478,Verdurous Gearhulk,PKLD,172s,Foil,NM,EN,1,0.75"]);
    expect(it.tip()).toBe("Opened mtgban's upload with 1 card");
  });

  test("CSV is named for the package's number in the order it replaces part of", async () => {
    const it = open();
    it.csv();
    await it.settle();
    expect((await it.file()).name).toBe("mp-package-1999-9001.csv");
  });

  test("asks for each page PACE apart", async () => {
    const it = open();
    it.window.MPB.PACE = 1000;
    it.csv();
    await it.settle(60);
    expect(it.asked.length).toBe(1);
    await it.settle(1000);
    expect(it.asked.length).toBe(2);
    await it.settle(1000);
    expect(it.asked.length).toBe(3);
  });

  test("leaves out a sealed product and a card whose quantity ManaPool overrode", async () => {
    const it = open({ items: [pageItem(GEARHULK), pageItem({ name: "Box", type: "mtg_sealed" }), pageItem({ ...GEARHULK, override: 1 })] });
    it.csv();
    await it.settle();
    expect(it.tip()).toBe("Saved mp-package-1999-9001.csv; left out: 1 sealed product, 1 unreadable line");
  });

  test("prices a card by the item of its own Scryfall id where the items it replaces cost apart", async () => {
    const o = detail();
    const items = o.order_seller_details[1].items;
    const flash = items[2];
    flash.replacement = { ...items[0].replacement, separate_shipments: [{ ...items[0].replacement.separate_shipments[0] }] };
    const it = open({ order: o, items: [pageItem({ name: "Flashfires", set: "5ED", number: "226", scryfallId: flash.product.single.scryfall_id }), pageItem({ name: "Other", set: "M10", number: "1", scryfallId: "00000000-0000-4000-8000-00000000000a" })] });
    it.csv();
    await it.settle();
    expect(it.tip()).toBe("Saved mp-package-1999-9001.csv; left out: 1 unreadable line");
    expect((await it.file()).text.trimEnd().split("\n").slice(1).map((l) => [l.split(",")[1], l.split(",").at(-1)])).toEqual([["Flashfires", "0.26"]]);
  });

  test("whose cards do not add up to what it replaces saves nothing", async () => {
    const it = open({ items: [pageItem({ ...GEARHULK, quantity: 2 })] });
    it.csv();
    await it.settle();
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("This package's cards do not add up to what it replaces");
    expect(it.saved).toEqual([]);
  });

  test("that the order does not name saves nothing", async () => {
    const o = detail();
    o.order_seller_details[1].items[0].replacement.separate_shipments[0].seller_order_id = "254746ab-089b-48a5-9583-dbe120d1ec6b";
    for (const order of [o, { ...detail(), order_seller_details: [] }]) {
      const it = open({ order });
      it.csv();
      await it.settle();
      expect(it.tip()).toBe("ManaPool's order does not say what this package replaces");
      expect(it.saved).toEqual([]);
    }
  });

  test("with a report of its own saves nothing, and asks for nothing more", async () => {
    const it = open({ reports: [{ id: "r" }] });
    it.csv();
    await it.settle();
    expect(it.tip()).toBe("This package has a report of its own; its cards are not read");
    expect(it.asked).toEqual([PATH + "/__data.json"]);
  });

  test("a refunded replacement sent nothing", async () => {
    const it = open({ status: "refunded" });
    it.csv();
    await it.settle();
    expect(it.tip()).toBe("No cards to save; left out: 1 refunded card");
  });

  test("whose page is another package's, or replaces another, does not read", async () => {
    for (const replacement of [{ id: REPLACED }, { remediates: "00000000-0000-4000-8000-000000000000" }]) {
      const it = open({ replacement });
      it.csv();
      await it.settle();
      expect(it.tip()).toBe("ManaPool's page for this package did not read");
      expect(it.asked.length).toBe(1);
    }
  });

  test("whose replaced package's page names no order does not read", async () => {
    for (const replaced of [{ buyerOrderId: null }, { id: ID }]) {
      const it = open({ replaced });
      it.csv();
      await it.settle();
      expect(it.tip()).toBe("ManaPool's page for the package this one replaces did not read");
      expect(it.asked.length).toBe(2);
    }
  });

  test("that links no package it replaces, or two, asks for nothing", async () => {
    for (const links of ["this sub-order", `<a href="/settings/orders/suborder/${REPLACED}">a</a> <a href="/settings/orders/suborder/254746ab-089b-48a5-9583-dbe120d1ec6b">b</a>`]) {
      const it = open({ links });
      it.csv();
      await it.settle();
      expect(it.asked).toEqual([]);
      expect(it.tip()).toBe("This page does not say which order the package is part of");
    }
  });

  test("a page that sends the visitor to sign in asks to sign in", async () => {
    const it = open();
    it.window.fetch = () => Promise.resolve({ ok: true, status: 200, headers: { get: () => null }, text: () => Promise.resolve(JSON.stringify({ type: "redirect", location: "/auth?next=x" })) });
    it.csv();
    await it.settle();
    expect(it.tip()).toBe("Sign in to ManaPool to read your orders");
  });
});
