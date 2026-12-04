// The panels on a purchase and a sale: Send to BAN and CSV of the cards,
// read from the page.

import { test, expect, describe } from "bun:test";
import { mount, page, record, ORDER, SALE } from "./panel.js";

const HEADER = "Name,Set,Variant,Finish,Condition,Language,Quantity,Price,Product ID,Title";
const lines = async (it) => (await it.file()).text.trim().split("\n");
const cell = (x, text) => [...x.querySelectorAll("td")].find((td) => td.textContent.trim() === text);

function at(path, name, change, more = {}) {
  return mount({ path: path + "?order_id=" + (name === "order-plain.html" ? "700001" : "700004"), here: page(name, change), ...more });
}

describe("the panels", () => {
  test("show on a purchase and a sale, and nowhere else", () => {
    expect(mount({ path: ORDER + "?order_id=700001" }).shown()).toBe(true);
    expect(mount({ path: SALE + "?order_id=700004" }).shown()).toBe(true);
    expect(mount({ path: "/account", here: "" }).shown()).toBe(false);
    expect(mount({ path: "/account-history", here: "" }).shown()).toBe(false);
    expect(mount({ path: "/account-order-history", here: "" }).shown()).toBe(false);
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
    expect(it.tip()).toBe("Saved mintcard-order-700001.csv; left out: 4 unreadable lines");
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
    expect(it.tip()).toBe("Saved mintcard-sale-700004.csv; left out: 3 copies the store found missing, 2 unreadable lines; 1 line whose name or set the page cut short");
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

  test("closes the tab it opened when there is nothing to send", async () => {
    const it = at(ORDER, "order-cancelled.html");
    it.send();
    await it.settle();
    expect(it.tabs[0].closed).toBe(true);
    expect(it.tip()).toBe("This purchase was cancelled; it has no cards to send");
  });

  test("says so when the tab is blocked", async () => {
    const it = at(SALE, "sale-graded.html", undefined, { blockPopups: true });
    it.send();
    await it.settle();
    expect(it.tip()).toBe(it.MMCB.BLOCKED);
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
