// An order's page: its cards, as CSV or sent to BAN, priced in dollars at
// the day's rate.

import { test, expect, describe } from "bun:test";
import { mount, orderPage, ORDER, FEED } from "./panel.js";

const HEADER = "Name,Set,Variant,Finish,Condition,Language,Quantity,Price,Yen,Title";
const at = (opts = {}) => mount({ path: ORDER + "1000001", ...opts });
const page = (change) => orderPage("1000001", change);

describe("an order's cards", () => {
  test("are one line per row, in the page's order, priced in dollars at the rate", async () => {
    const it = at();
    it.csv();
    await it.done();
    const { name, text } = await it.file();
    const rows = text.trim().split("\n");
    expect(name).toBe("hareruya-order-09000001.csv");
    expect(rows[0]).toBe(HEADER);
    expect(rows[1]).toBe("Aerid Konstrari,FRA,121,Nonfoil,NM,EN,8,1.28,200,【EN/NM】(121)《アエリド・コンストラリ/Aerid Konstrari》[FRA] 金R");
    expect(rows.length).toBe(48);
    expect(it.tip()).toBe("Saved hareruya-order-09000001.csv");
    expect(it.heading()).toContain("122 cards");
  });

  test("price a copy at its row's total over its count, to the sen where it does not part evenly", () => {
    const { HAB, doc } = at();
    const order = HAB.orderIn(doc(page((d) => {
      d.querySelector("td.qty_").textContent = "3";
      d.querySelector("td.amt_").textContent = "¥ 1,000";
    })));
    const line = HAB.orderLines(order, 150).lines[0];
    expect([line.yen, line.price]).toEqual([1000 / 3, 222]);
    expect(HAB.orderCSV([line]).split("\n")[1]).toContain(",3,2.22,333.33,");
  });

  test("leave the price empty, and say so, when there is no rate", async () => {
    const it = at({ rate: null });
    it.csv();
    await it.done();
    expect((await it.file()).text.split("\n")[1]).toContain(",8,,200,");
    expect(it.tip()).toBe("Saved hareruya-order-09000001.csv; no exchange rate, so 47 lines without a price");
  });

  test("are priced at a rate the browser checked with the feed, not a week-old copy", async () => {
    const options = [];
    const { HAB } = at({ answer: (url, o) => void (url === FEED && options.push(o)) });
    await HAB.fetchRate();
    expect(options.map((o) => o.cache)).toEqual(["no-cache"]);
  });

  test("take a rate only where the feed quotes the yen as a positive number", () => {
    const { HAB } = at();
    expect(HAB.yenPerDollar({ usd: { jpy: 156.25 } })).toBe(156.25);
    for (const bad of [{ usd: { jpy: 0 } }, { usd: { jpy: "156" } }, { usd: {} }, null]) {
      expect(HAB.yenPerDollar(bad)).toBe(null);
    }
  });

  test("leave out a row with no copies, and an unreadable one, and count each", async () => {
    const it = at({
      here: page((d) => {
        const q = d.querySelectorAll("td.qty_");
        q[0].textContent = "0";
        d.querySelectorAll("td.amt_")[0].textContent = "¥ 0";
        d.querySelectorAll("td.amt_")[1].textContent = "free";
        d.querySelectorAll("td.name_")[2].textContent = "【EN/NM】[CLU]";
      }),
    });
    it.csv();
    await it.done();
    expect((await it.file()).text.trim().split("\n").length).toBe(45);
    expect(it.tip()).toBe("Saved hareruya-order-09000001.csv; left out: 1 line with no copies, 2 unreadable lines");
  });

  test("count the lines that carry words BANner does not read, and send them still", async () => {
    const it = at({ here: page((d) => (d.querySelector("td.name_").textContent = "【EN/NM】(121)■謎の印■《Aerid Konstrari》[FRA]")) });
    it.csv();
    await it.done();
    expect((await it.file()).text.split("\n")[1]).toStartWith("Aerid Konstrari,FRA,121 謎の印,");
    expect(it.tip()).toBe("Saved hareruya-order-09000001.csv; 1 line carries words BANner does not read");
  });

  test("are none of a canceled order's", async () => {
    const it = at({ here: page((d) => d.querySelector(".processimage_ img").setAttribute("src", "/en/assets/img/sys_en/shopping_status_3.gif")) });
    it.csv();
    await it.done();
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("This order was canceled; it has no cards to send");
    expect(it.saved).toEqual([]);
  });

  test("a page with no order says to sign in", async () => {
    const it = at({ here: "<p>Sign in</p>" });
    it.csv();
    await it.done();
    expect(it.tip()).toBe(it.HAB.NO_ORDER);
  });
});

describe("Send to BAN", () => {
  test("Escape while a send waits closes its tab and hands over nothing", async () => {
    const it = at();
    it.send();
    await it.settle(50);
    it.escape();
    expect(it.tabs[0].closed).toBe(true);
    it.tabs[0].closed = false;
    it.ready();
    await it.settle(50);
    expect(it.tabs[0].posted).toEqual([]);
  });

  test("opens mtgban's upload page on the click and hands it the CSV once it listens", async () => {
    const it = at();
    it.send();
    expect(it.tabs.map((t) => t.url)).toEqual(["https://mtgban.com/upload/handoff"]);
    await it.settle();
    it.ready();
    await it.settle();
    const posted = it.tabs[0].posted;
    expect(posted.length).toBe(1);
    expect(posted[0].origin).toBe("https://mtgban.com");
    expect(posted[0].data.type).toBe("mtgban-handoff-rows");
    expect(posted[0].data.rows).toBe(47);
    expect(posted[0].data.csv.split("\n")[0]).toBe(HEADER);
    expect(it.tip()).toBe("Sent 122 cards to BAN");
  });

  test("closes the tab it opened when there is nothing to send", async () => {
    const it = at({ here: page((d) => d.querySelector(".processimage_ img").setAttribute("src", "/en/assets/img/sys_en/shopping_status_3.gif")) });
    it.send();
    await it.settle();
    expect(it.tabs[0].closed).toBe(true);
    expect(it.tip()).toBe("This order was canceled; it has no cards to send");
  });

  test("says so when the tab is blocked", async () => {
    const it = at({ blockPopups: true });
    it.send();
    await it.settle();
    expect(it.tip()).toBe(it.HAB.BLOCKED);
  });
});
