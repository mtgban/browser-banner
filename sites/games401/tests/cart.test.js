// The cart's Magic singles.

import { test, expect, describe } from "bun:test";
import { mount, CART, PRODUCTS, FEED } from "./panel.js";

const HEADER = "TCGplayer Product ID,Name,Set,Number,Finish,Condition,Language,Quantity,Price,CAD,Title";
const cart = (change) => {
  const c = JSON.parse(JSON.stringify(CART));
  if (change) change(c);
  return c;
};
async function csv(options) {
  const p = mount({ path: "/cart", ...options });
  p.csv();
  await p.done();
  return p;
}

describe("the cart's rows", () => {
  const it = mount({ path: "/cart" });
  test("are each line's product, variant, title, count and price once discounted", () => {
    expect(it.G4B.cartRows(cart()).rows[0]).toEqual({
      handle: "ajani-unyielding-prerelease-promo-foil-paer",
      variant: "44673480523963",
      title: "Ajani Unyielding - Prerelease Promo (Foil) (PAER) - SP",
      quantity: 1,
      each: 405,
    });
  });

  test("count a line without a product, variant, count or price", () => {
    const got = it.G4B.cartRows(cart((c) => {
      c.items[0].handle = "";
      c.items[1].variant_id = "1";
      c.items[2].quantity = 0;
      c.items[3].final_price = 1.5;
    }));
    expect([got.rows.length, got.unreadable]).toEqual([13, 4]);
  });

  test("are refused in another currency", () => {
    expect(() => it.G4B.cartRows(cart((c) => (c.currency = "USD")))).toThrow(it.G4B.NOT_CAD);
  });
});

describe("the cart's CSV", () => {
  test("is its Magic singles, priced in dollars at the day's rate", async () => {
    const p = await csv();
    const { name, text } = await p.file();
    expect(name).toMatch(/^401games-cart-\d{4}-\d\d-\d\d\.csv$/);
    expect(text.split("\n").slice(0, 3)).toEqual([
      HEADER,
      "126823,Ajani Unyielding,PAER,127,Foil,SP,,1,2.89,4.05,Ajani Unyielding - Prerelease Promo (Foil) (PAER) - SP",
      "14205,\"Dralnu, Lich Lord\",TSP,237,Foil,SP,,4,0.49,0.68,\"Dralnu, Lich Lord (Foil) (TSP) - SP\"",
    ]);
    expect(text.split("\n").length).toBe(19);
    expect(p.heading()).toBe("401 BANner - 31 cards✓");
  });

  test("asks for the cart, each product once, then the rate", async () => {
    const p = await csv();
    expect(p.asked[0]).toBe("/cart.js");
    expect(p.asked.slice(1, -1)).toEqual([...new Set(CART.items.map((i) => "/products/" + i.handle + ".js"))]);
    expect(p.asked.at(-1)).toBe(FEED);
  });

  test("says what it left out", async () => {
    const p = await csv({ cart: cart((c) => (c.items[0].quantity = 0)), products: { ...PRODUCTS, "dralnu-lich-lord-foil-tsp": undefined } });
    expect(p.tip()).toMatch(/; left out: 1 line the store no longer lists, 1 unreadable line$/);
  });

  test("says so where the cart is empty", async () => {
    const p = await csv({ cart: { currency: "CAD", items: [] } });
    expect([p.saved.length, p.failed(), p.tip()]).toEqual([0, true, p.G4B.EMPTY]);
  });

  test("says so where the cart holds no Magic single", async () => {
    const products = Object.fromEntries(Object.entries(PRODUCTS).map(([h, r]) => [h, { ...r, type: "Board Games" }]));
    const p = await csv({ products });
    expect([p.saved.length, p.tip()]).toEqual([0, "No Magic singles in your cart; left out: 17 lines of other products"]);
  });
});

describe("the cart's Send to BAN", () => {
  test("hands mtgban's upload the cart's CSV", async () => {
    const p = mount({ path: "/cart" });
    p.send();
    await p.settle(500);
    p.ready();
    await p.settle(200);
    const posted = p.tabs[0].posted[0].data;
    expect([posted.type, posted.rows, posted.csv.split("\n")[0]]).toEqual(["mtgban-handoff-rows", 17, HEADER]);
    expect(p.tip()).toBe("Sent 31 cards to BAN");
  });
});

describe("the panel", () => {
  test("is on the account page and the cart alone", () => {
    expect([mount({ path: "/account" }).shown(), mount({ path: "/cart" }).shown(), mount({ path: "/account/addresses" }).shown()]).toEqual([true, true, false]);
  });
});

describe("a discount on the whole cart", () => {
  test("leaves every price empty, and says why", async () => {
    const p = await csv({ cart: cart((c) => c.cart_level_discount_applications.push({ type: "discount_code", value: "10.0" })) });
    const lines = (await p.file()).text.split("\n");
    expect(lines[1]).toBe("126823,Ajani Unyielding,PAER,127,Foil,SP,,1,,4.05,Ajani Unyielding - Prerelease Promo (Foil) (PAER) - SP");
    expect(p.tip()).toMatch(/; 17 lines without a price \(a discount on the whole cart\)$/);
  });

  test("is assumed where the cart does not say", async () => {
    const p = await csv({ cart: cart((c) => delete c.cart_level_discount_applications) });
    expect(p.tip()).toMatch(/\(a discount on the whole cart\)$/);
  });
});
