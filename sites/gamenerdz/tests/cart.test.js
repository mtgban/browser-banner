// The cart: its Magic singles, as CSV or sent to BAN.

import { test, expect, describe } from "bun:test";
import { mount, CART, STOREPASS } from "./panel.js";

const HEADER = "TCGplayer Product ID,Name,Set,Variant,Finish,Condition,Quantity,Price,Title";
const CSV = HEADER + "\n" +
  "557921,Llanowar Elves,Foundations,227,Nonfoil,NM,2,0.30,Llanowar Elves (FDN-227) - Foundations\n" +
  "1483,Llanowar Elves,Revised Edition,211,Nonfoil,NM,1,0.72,Llanowar Elves (3ED-211) - Revised Edition\n";

// cartWith is the cart fixture, change(cart) altering a copy of it.
const cartWith = (change) => {
  const c = JSON.parse(JSON.stringify(CART));
  change(c[0]);
  return c;
};

const it = mount({ path: "/cart.php" });

describe("the cart", () => {
  test("is its lines, each a copy's price before discounts, in cents", () => {
    expect(it.GNB.cartIn(CART)).toEqual({
      lines: [
        { title: "Llanowar Elves (FDN-227) - Foundations", quantity: 2, each: 30, product: "255046", sku: "MTG-FDN-227-N4JKKPXEBL" },
        { title: "Llanowar Elves (3ED-211) - Revised Edition", quantity: 1, each: 72, product: "95058", sku: "MTG-3ED-211-DQO2GZRCRX" },
      ],
      unreadable: 0,
      other: 0,
      currency: "USD",
      why: "",
    });
    expect(it.GNB.cartIn([]).lines).toEqual([]);
  });

  test("counts a line whose count, name or price does not read, and what is not a physical product", () => {
    const c = it.GNB.cartIn(cartWith((cart) => {
      cart.lineItems.physicalItems[0].quantity = 1.5;
      cart.lineItems.physicalItems[1].listPrice = 0.725;
      cart.lineItems.giftCertificates = [{ name: "Gift" }];
    }));
    expect([c.lines.length, c.unreadable, c.other]).toEqual([0, 2, 1]);
  });

  test("has no prices in another currency, or under a discount", () => {
    expect(it.GNB.cartIn(cartWith((cart) => (cart.currency.code = "CAD"))).why).toBe("the cart is in CAD");
    expect(it.GNB.cartIn(cartWith((cart) => (cart.lineItems.physicalItems[1].couponAmount = 0.07))).why).toBe("a discount the lines do not show");
    expect(it.GNB.cartIn(cartWith((cart) => (cart.discountAmount = 1))).why).toBe("a discount the lines do not show");
  });
});

describe("the cart's panel", () => {
  test("saves the cart's Magic singles as CSV, the game told by each line's own SKU", async () => {
    const p = mount({ path: "/cart.php" });
    expect(p.tip()).toBe("Send your cart's Magic singles to BAN, or save them as CSV");
    p.csv();
    await p.done();
    const f = await p.file();
    expect(f.name).toMatch(/^gamenerdz-cart-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(f.text).toBe(CSV);
    expect(p.asked.map((u) => u.split("&product_ids=")[1] || u)).toEqual(["/api/storefront/carts", "255046%2C95058"]);
    expect(p.asked[1].startsWith(STOREPASS + "?")).toBe(true);
    expect(p.tip()).toMatch(/^Saved gamenerdz-cart-[\d-]+\.csv$/);
  });

  test("leaves out another game's line by its SKU, whatever the catalogue says", async () => {
    const p = mount({ path: "/cart.php", cart: cartWith((cart) => (cart.lineItems.physicalItems[1].sku = "SCR-B-N-X")) });
    p.csv();
    await p.done();
    expect(p.tip()).toMatch(/; left out: 1 line of other games$/);
  });

  test("writes no price, and says why, for a cart in another currency", async () => {
    const p = mount({ path: "/cart.php", cart: cartWith((cart) => (cart.currency.code = "CAD")) });
    p.csv();
    await p.done();
    expect((await p.file()).text.split("\n")[1]).toBe("557921,Llanowar Elves,Foundations,227,Nonfoil,NM,2,,Llanowar Elves (FDN-227) - Foundations");
    expect(p.tip()).toMatch(/; 2 lines without a price \(the cart is in CAD\)$/);
  });

  test("says so when the cart is empty, asking the catalogue nothing", async () => {
    const p = mount({ path: "/cart.php", cart: [] });
    p.csv();
    await p.done();
    expect([p.failed(), p.tip(), p.asked]).toEqual([true, "Your cart is empty", ["/api/storefront/carts"]]);
  });

  test("stops on a challenge, saying so", async () => {
    const p = mount({
      path: "/cart.php",
      answer: (u) => (u === "/api/storefront/carts" ? Promise.resolve({ ok: false, status: 403, headers: { get: (h) => (h === "cf-mitigated" ? "challenge" : null) } }) : null),
    });
    p.csv();
    await p.done();
    expect(p.tip()).toBe("Game Nerdz is checking the browser; reload and try again");
  });

  test("sends the cart to mtgban's upload", async () => {
    const p = mount({ path: "/cart.php" });
    p.send();
    await p.done();
    p.ready();
    await p.settle();
    expect(p.tabs[0].posted[0].data.csv).toBe(CSV);
    expect(p.tip()).toBe("Sent 3 cards to BAN");
  });

  test("is up on the cart alone", () => {
    expect(mount({ path: "/cart.php" }).shown()).toBe(true);
    expect(mount({ path: "/cart.php/x", body: "<p></p>" }).shown()).toBe(false);
  });
});
