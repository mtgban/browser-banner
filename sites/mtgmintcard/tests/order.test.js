// The panels on a purchase, a sale and the cart: Send to BAN and CSV of the
// cards, read from the page.

import { test, expect, describe } from "bun:test";
import { mount, page, record, ORDER, SALE, CART, LIST } from "./panel.js";

const HEADER = "Name,Set,Variant,Finish,Condition,Language,Quantity,Price,Product ID,Title";
const lines = async (it) => (await it.file()).text.trim().split("\n");
const cell = (x, text) => [...x.querySelectorAll("td")].find((td) => td.textContent.trim() === text);

function at(path, name, change, more = {}) {
  return mount({ path: path + (path === CART ? "" : "?order_id=" + (name === "order-plain.html" ? "700001" : "700004")), here: page(name, change), ...more });
}

describe("the panels", () => {
  test("show on a purchase, a sale, the cart and the history, and nowhere else", () => {
    expect(mount({ path: ORDER + "?order_id=700001" }).shown()).toBe(true);
    expect(mount({ path: SALE + "?order_id=700004" }).shown()).toBe(true);
    expect(mount({ path: CART, here: page("cart.html") }).shown()).toBe(true);
    expect(mount({ path: LIST }).shown()).toBe(true);
    expect(mount({ path: "/account", here: "" }).shown()).toBe(false);
    expect(mount({ path: "/account-history", here: "" }).shown()).toBe(false);
  });
});

describe("a purchase's cards", () => {
  test("are one line a row, at what a copy cost", async () => {
    const it = at(ORDER, "order-plain.html");
    it.csv();
    const got = await lines(it);
    expect((await it.file()).name).toBe("mintcard-order-700001.csv");
    expect(got[0]).toBe(HEADER);
    expect(got[1]).toBe("Duskmantle Guildmage,Gatecrash,,Nonfoil,NM,English,8,0.39,313313,Duskmantle Guildmage");
    expect(got[4]).toBe("Lightning Axe,Innistrad Remastered,Retro Frame,Nonfoil,NM,English,8,0.29,896627,Lightning Axe (Retro Frame)");
    expect(got.length).toBe(6);
    expect(it.tip()).toBe("Saved mintcard-order-700001.csv");
    expect(it.heading()).toContain("34 cards");
  });

  test("are priced after a coupon that takes its whole percent off", async () => {
    const it = at(ORDER, "order-coupon.html");
    it.csv();
    const got = await lines(it);
    expect(got[1]).toBe("Black Vise,Beta,,Nonfoil,NM,English,1,180.49,95965,Black Vise");
    expect(it.tip()).toBe("Saved mintcard-order-700002.csv");
  });

  test("have no price where the coupon is not its percent of the whole", async () => {
    const it = at(ORDER, "order-coupon.html", (x) => (cell(x, "-$17.98").textContent = "-$17.00"));
    it.csv();
    const got = await lines(it);
    expect(got[1]).toBe("Black Vise,Beta,,Nonfoil,NM,English,1,,95965,Black Vise");
    expect(it.tip()).toEndWith("; " + (got.length - 1) + " lines without a price, the coupon not known for each");
  });

  test("read Played as MP, and the condition from its column", async () => {
    const it = at(ORDER, "order-cancelled.html", (x) => {
      x.querySelectorAll("dd")[2].textContent = "Shipped by USPS";
      x.querySelectorAll("tr")[2].cells[5].textContent = "Played";
    });
    it.csv();
    const got = await lines(it);
    expect(got[1]).toBe("Rabble Rousing,Promo: Promo Pack,SNC Promo Pack,Foil,SP,English,1,0.99,762396,Rabble Rousing (SNC Promo Pack) (SP)");
    expect(got[2]).toStartWith("Thragtusk,Time Spiral Remastered,,Foil,MP,");
  });

  test("count a line the page cut short, and send it still", async () => {
    const it = at(ORDER, "order-cut.html");
    it.csv();
    expect((await lines(it)).length).toBe(6);
    expect(it.tip()).toBe("Saved mintcard-order-700007.csv; 1 line whose name or set the page cut short");
  });

  test("leave out a line whose condition, finish, copies or price does not read, and count it", async () => {
    const it = at(ORDER, "order-plain.html", (x) => {
      const r = x.querySelectorAll("tr");
      r[1].cells[5].textContent = "Mint";
      r[2].cells[4].textContent = "Etched";
      r[3].cells[7].textContent = "0";
      r[4].cells[6].textContent = "free";
    });
    it.csv();
    expect((await lines(it)).length).toBe(2);
    expect(it.tip()).toBe("Saved mintcard-order-700001.csv; left out: 4 unreadable lines; check the lines against the page: its lines do not come to its Sub Total");
  });

  test("say so where a row does not read as a card or a total", async () => {
    for (const change of [(r) => (r.cells[0].textContent = "B313313"), (r) => r.appendChild(r.ownerDocument.createElement("td"))]) {
      const it = at(ORDER, "order-plain.html", (x) => change(x.querySelectorAll("tr")[1]));
      it.csv();
      expect(it.heading()).toContain("26 cards");
      expect(it.tip()).toBe("Saved mintcard-order-700001.csv; check the lines against the page: a row that does not read");
    }
  });

  test("say so where a row is missing", async () => {
    const it = at(ORDER, "order-plain.html", (x) => x.querySelectorAll("tr")[1].remove());
    it.csv();
    expect(it.tip()).toBe("Saved mintcard-order-700001.csv; check the lines against the page: its lines do not come to its Sub Total");
  });

  test("are none of a cancelled or refunded purchase's", async () => {
    for (const status of ["Cancelled", "Refund"]) {
      const it = at(ORDER, "order-cancelled.html", (x) => (x.querySelectorAll("dd")[2].textContent = status));
      it.csv();
      expect(it.failed()).toBe(true);
      expect(it.tip()).toBe("This purchase was " + status.toLowerCase() + "; it has no cards to send");
      expect(it.saved).toEqual([]);
    }
  });

  test("a page with no purchase says to sign in", () => {
    const it = mount({ path: ORDER + "?order_id=700001", here: "<p>Sign in</p>" });
    it.csv();
    expect(it.tip()).toBe(it.MMCB.NO_ORDER);
  });
});

describe("a sale's cards", () => {
  test("are one line a card and grade, at what the store paid, the missing left out", async () => {
    const it = at(SALE, "sale-graded.html");
    it.csv();
    const got = await lines(it);
    expect((await it.file()).name).toBe("mintcard-sale-700004.csv");
    expect(got).toContain("Lightning Bolt,Beatdown,,Nonfoil,NM,English,2,0.50,20452,Lightning Bolt");
    expect(got).toContain("Reforge the Soul,Avacyn Restored,,Nonfoil,SP,English,1,3.38,307647,Reforge the Soul");
    expect(got.filter((l) => /,MP,/.test(l)).length).toBeGreaterThan(0);
    expect(got.filter((l) => /,HP,/.test(l)).length).toBeGreaterThan(0);
    expect(it.tip()).toBe("Saved mintcard-sale-700004.csv; left out: 3 copies the store found missing; 1 line whose name or set the page cut short");
  });

  test("split a line's copies by grade", async () => {
    const it = at(SALE, "sale-graded.html", (x) => {
      const bolt = cell(x, "P20452").parentNode;
      bolt.nextElementSibling.cells[1].textContent = "Played";
      bolt.nextElementSibling.cells[2].textContent = "$0.30";
    });
    it.csv();
    const got = await lines(it);
    expect(got).toContain("Lightning Bolt,Beatdown,,Nonfoil,NM,English,1,0.50,20452,Lightning Bolt");
    expect(got).toContain("Lightning Bolt,Beatdown,,Nonfoil,MP,English,1,0.30,20452,Lightning Bolt");
  });

  test("not yet graded go at the offer with no condition, and are counted", async () => {
    const it = mount({ path: SALE + "?order_id=700003", here: record(SALE, "700003") });
    it.csv();
    const got = await lines(it);
    expect(got[1]).toBe("Archfiend of Spite,Commander 2019,,Nonfoil,,English,1,0.35,658459,Archfiend of Spite");
    expect(it.tip()).toBe("Saved mintcard-sale-700003.csv; 9 copies not yet graded, at the offer with no condition");
  });

  test("leave out the copies the store graded nothing", async () => {
    const it = mount({ path: SALE + "?order_id=700005", here: record(SALE, "700005") });
    it.csv();
    expect((await lines(it)).length).toBe(2);
    expect(it.tip()).toBe("Saved mintcard-sale-700005.csv; left out: 6 copies the store did not take");
  });

  test("leave out a line whose grades are not its copies, or a grade not known", async () => {
    const it = at(SALE, "sale-graded.html", (x) => {
      cell(x, "P20452").parentNode.cells[6].textContent = "3";
      cell(x, "P19064").parentNode.cells[7].textContent = "Mint";
    });
    it.csv();
    expect(it.tip()).toBe("Saved mintcard-sale-700004.csv; left out: 3 copies the store found missing, 2 unreadable lines; 1 line whose name or set the page cut short; check the lines against the page: its lines do not come to its offer");
  });

  test("say so where a row is missing or does not read", async () => {
    const it = at(SALE, "sale-graded.html", (x) => (cell(x, "P19064").textContent = "B19064"));
    it.csv();
    expect(it.tip()).toEndWith("; check the lines against the page: a row that does not read");
    const short = mount({ path: SALE + "?order_id=700003", here: record(SALE, "700003", (x) => cell(x, "P658459").parentNode.remove()) });
    short.csv();
    expect(short.tip()).toEndWith("; check the lines against the page: its lines do not come to its offer");
  });

  test("say so where none was bought", async () => {
    const it = at(SALE, "sale-graded.html", (x) => {
      for (const td of x.querySelectorAll("td")) if (["New", "Slightly Played", "Played", "Poor"].includes(td.textContent)) td.textContent = "Missing";
    });
    it.csv();
    expect(it.failed()).toBe(true);
    expect(it.tip()).toMatch(/^No cards the store bought in this sale; left out: \d+ copies the store found missing$/);
  });
});

describe("the cart's cards", () => {
  test("are one line a row, the grade the name carries, the quantity as chosen", async () => {
    const it = mount({ path: CART, here: page("cart.html") });
    it.csv();
    const got = await lines(it);
    expect((await it.file()).name).toMatch(/^mintcard-cart-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(got).toEqual([
      HEADER,
      "Aladdin,Arabian Nights,,Nonfoil,SP,English,3,54.99,845762,Aladdin (SP)",
      '"Lathiel, the Bounteous Dawn",March of the Machine: Multiverse Legends,Halo Foil,Foil,SP,English,1,18.99,901718,"Lathiel, the Bounteous Dawn (Halo Foil) (SP)"',
    ]);
    expect(it.tip()).toMatch(/^Saved mintcard-cart-[\d-]+\.csv$/);
  });

  test("read no grade as NM, Played as MP, and a cut name as no condition", async () => {
    const it = mount({
      path: CART,
      here: page("cart.html", (x) => {
        const names = x.querySelectorAll("input[type=hidden]");
        names[0].setAttribute("value", "Aladdin");
        names[1].setAttribute("value", "Lathiel, the Bounteous Dawn (Halo Foil) (Played)");
      }),
    });
    it.csv();
    const got = await lines(it);
    expect(got[1]).toStartWith("Aladdin,Arabian Nights,,Nonfoil,NM,");
    expect(got[2]).toStartWith('"Lathiel, the Bounteous Dawn",March of the Machine: Multiverse Legends,Halo Foil,Foil,MP,');
    const cut = mount({ path: CART, here: page("cart.html", (x) => x.querySelector("input[type=hidden]").setAttribute("value", "Aladdin (Some Very Long Treatment Name That Runs) (Extended Art) (S")) });
    cut.csv();
    expect((await lines(cut))[1]).toStartWith("Aladdin,Arabian Nights,Some Very Long Treatment Name That Runs Extended Art,Nonfoil,,");
    expect(cut.tip()).toEndWith("; 1 line whose name or set the page cut short");
  });

  test("refuse a cart that does not come to its Sub Total", async () => {
    const it = mount({ path: CART, here: page("cart.html", (x) => (cell(x, "4").textContent = "5")) });
    it.csv();
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe(it.MMCB.UNEVEN);
    const priced = mount({ path: CART, here: page("cart.html", (x) => (cell(x, "$18.99").textContent = "$18.98")) });
    priced.csv();
    expect(priced.tip()).toBe(it.MMCB.UNEVEN);
  });

  test("a page with no cart says so", () => {
    const it = mount({ path: CART, here: "<p>Your cart is empty</p>" });
    it.csv();
    expect(it.tip()).toBe(it.MMCB.NO_CART);
  });
});

describe("Send to BAN", () => {
  test("opens mtgban's upload page on the click and hands it the CSV once it listens", async () => {
    const it = at(ORDER, "order-plain.html");
    it.send();
    expect(it.tabs.map((t) => t.url)).toEqual(["https://mtgban.com/upload/handoff"]);
    expect(it.tip()).toBe("Waiting for mtgban's upload page to take the purchase");
    await it.settle();
    it.ready();
    await it.settle();
    const posted = it.tabs[0].posted;
    expect(posted.length).toBe(1);
    expect(posted[0].origin).toBe("https://mtgban.com");
    expect(posted[0].data.rows).toBe(5);
    expect(posted[0].data.csv.split("\n")[0]).toBe(HEADER);
    expect(it.tip()).toBe("Sent 34 cards to BAN");
  });

  test("opens no tab when there is nothing to send", async () => {
    const it = at(ORDER, "order-cancelled.html");
    it.send();
    await it.settle();
    expect(it.tabs.length).toBe(0);
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("This purchase was cancelled; it has no cards to send");
  });

  test("says so when the tab is blocked", async () => {
    const it = at(SALE, "sale-graded.html", undefined, { blockPopups: true });
    it.send();
    await it.settle();
    expect(it.tip()).toBe(it.MMCB.BLOCKED);
  });

  test("Escape while a send waits closes its tab and hands over nothing", async () => {
    const it = at(SALE, "sale-graded.html");
    it.send();
    await it.settle(30);
    it.escape();
    expect(it.tabs[0].closed).toBe(true);
    it.tabs[0].closed = false;
    it.ready();
    await it.settle(30);
    expect(it.tabs[0].posted).toEqual([]);
  });

  test("Escape stops waiting for the page", async () => {
    const it = at(SALE, "sale-graded.html");
    it.send();
    expect(it.tip()).toBe("Waiting for mtgban's upload page to take the sale");
    it.escape();
    const hint = "Send the cards of this sale to BAN at what the store paid, or save them as CSV";
    expect(it.tip()).toBe(hint);
    await it.settle();
    it.ready();
    await it.settle();
    expect(it.tip()).toBe(hint);
  });
});
