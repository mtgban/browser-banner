// The storefront's cart: its Magic singles, as CSV or sent to BAN.

import { test, expect, describe } from "bun:test";
import { mount, SHOP, text } from "./panel.js";

const HEADER = "TCGplayer Product ID,Name,Set,Variant,Finish,Condition,Language,Quantity,Price,Title";
const CART = () => JSON.parse(text("cart.json"));
const at = (opts = {}) => mount({ site: SHOP, path: "/cart", ...opts });

describe("the cart", () => {
  test("is one line per Magic single, read from the shop's cart, with its TCGplayer id", async () => {
    const it = at();
    expect(it.tip()).toBe("Send your cart's Magic singles to BAN, or save them as CSV");
    it.csv();
    await it.done();
    const { name, text: csv } = await it.file();
    const rows = csv.trim().split("\n");
    expect(name).toMatch(/^journeysend-cart-\d{4}-\d\d-\d\d\.csv$/);
    expect(rows).toEqual([
      HEADER,
      "58309,Slayers' Stronghold,Avacyn Restored,,Nonfoil,MP,,1,0.50,Slayers' Stronghold (Avacyn Restored) Medium Play",
      "79213,Arbiter of the Ideal,Promos: Prerelease Cards,,Foil,NM,,3,0.50,Arbiter of the Ideal (Promos: Prerelease Cards) Near Mint Foil",
    ]);
    expect(it.tip()).toMatch(/^Saved journeysend-cart-\d{4}-\d\d-\d\d\.csv; left out: 1 line not a Magic single$/);
    expect(it.heading()).toContain("4 cards");
    expect(it.asked.filter((u) => u === "/cart.js").length).toBe(1);
  });

  test("is read afresh on each click", async () => {
    let cart = CART();
    const it = at({ cart: () => cart });
    it.csv();
    await it.done();
    cart = { ...cart, items: cart.items.slice(0, 1) };
    it.csv();
    await it.done();
    expect((await it.file(1)).text.trim().split("\n").length).toBe(2);
  });

  test("leaves the prices empty, and says why, where the cart is not in dollars", async () => {
    const it = at({ cart: { ...CART(), currency: "CAD" } });
    it.csv();
    await it.done();
    expect((await it.file()).text.split("\n")[1]).toContain(",MP,,1,,");
    expect(it.tip()).toMatch(/; left out: 1 line not a Magic single; 2 lines without a price \(the cart is in CAD\)$/);
  });

  test("counts a line that does not read", () => {
    const { JEB } = at();
    const cart = CART();
    cart.items[0].quantity = "1";
    cart.items[1].price = 0.5;
    expect(JEB.cartIn(cart)).toMatchObject({ unreadable: 2, currency: "USD" });
  });

  test("says so when the cart is empty", async () => {
    const it = at({ cart: { ...CART(), items: [] } });
    it.csv();
    await it.done();
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("Your cart is empty");
    expect(it.saved).toEqual([]);
  });

  test("sends its cards to BAN", async () => {
    const it = at();
    it.send();
    expect(it.tabs.map((t) => t.url)).toEqual(["https://mtgban.com/upload/handoff"]);
    await it.done();
    it.ready();
    await it.settle();
    expect(it.tabs[0].posted[0].data.rows).toBe(2);
    expect(it.tip()).toBe("Sent 4 cards to BAN; left out: 1 line not a Magic single");
  });

  test("is on the cart and on no other storefront page", () => {
    expect(at().shown()).toBe(true);
    expect(mount({ site: SHOP, path: "/cart/change" }).shown()).toBe(false);
  });
});
