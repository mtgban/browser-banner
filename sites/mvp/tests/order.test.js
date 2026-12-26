// An order's panel: its Magic sealed products, as CSV or sent to BAN.

import { test, expect, describe } from "bun:test";
import { mount, text } from "./panel.js";

const HEADER = "Name,Set,Condition,Quantity,Price,MVP Title,MVP Item";
const at = (id, options) => mount({ path: "/OrderDetails/" + id, ...options });

describe("the order panel", () => {
  test("shows on an order's page alone", () => {
    expect(at("ORDW9000001").shown()).toBe(true);
    expect(at("ordw9000001", { body: text("order-ORDW9000001.html") }).shown()).toBe(true);
    expect(mount({ path: "/OrderDetails/" }).shown()).toBe(false);
    expect(mount({ path: "/OrderDetails/ORDW9000001/Print" }).shown()).toBe(false);
    expect(mount({ path: "/PrintInvoice?orderno=ORDW9000001" }).shown()).toBe(false);
  });

  test("says what it does", () => {
    expect(at("ORDW9000001").tip()).toBe("Send this order's Magic sealed products to BAN, or save them as CSV");
  });
});

describe("CSV", () => {
  test("saves the order's Magic sealed products, one line each", async () => {
    const it = at("ORDW9000007");
    it.csv();
    await it.done();
    const file = await it.file();
    expect(file.name).toBe("mvp-order-ORDW9000007.csv");
    const csv = file.text.trim().split("\n");
    expect(csv[0]).toBe(HEADER);
    expect(csv[2]).toBe("Bloomburrow Collector Booster Box,,Sealed,2,185.96,* FIRST FLASH * MTG Magic Bloomburrow Collector Booster Box - 12 packs,CGM24BLBCLX");
    expect(csv.length).toBe(6);
    expect(it.heading()).toBe("MVP BANner - 6 products✓");
    expect(it.tip()).toBe("Saved mvp-order-ORDW9000007.csv; the lines come to $674.44 of the order's $681.18");
  });

  test("an order's page whose address is in lower case is still its order", async () => {
    const it = at("ordw9000001", { body: text("order-ORDW9000001.html") });
    it.csv();
    await it.done();
    expect((await it.file()).name).toBe("mvp-order-ORDW9000001.csv");
  });

  test("says where the lines do not come to the order's total", async () => {
    const it = at("ORDW9000006");
    it.csv();
    await it.done();
    expect(it.tip()).toBe("Saved mvp-order-ORDW9000006.csv; the lines come to $117.52 of the order's $118.70");
  });

  test("says where a line is missing from the page, by the order's items and total", async () => {
    const it = at("ORDW9000018");
    it.window.document.querySelector("table.table-orders tbody tr").remove();
    it.csv();
    await it.done();
    expect(it.heading()).toBe("MVP BANner - 6 products✓");
    expect(it.tip()).toBe("Saved mvp-order-ORDW9000018.csv; the lines come to 6 items of the order's 8 and $680.69 of the order's $740.13");
  });

  test("says where the order's own count and total do not read", async () => {
    const it = at("ORDW9000018", { body: text("order-ORDW9000018.html").replace(/Total \(\d+ items?\)/, "Sum") });
    it.csv();
    await it.done();
    expect(it.tip()).toBe("Saved mvp-order-ORDW9000018.csv; the lines come to 8 items of the order's count, which does not read and $740.13 of the order's total, which does not read");
  });

  test("says what was left out", async () => {
    const page = text("order-ORDW9000019.html").replace(
      "<tr><td colspan",
      '<tr><td><a href="/Item/CGMTGSNGLX/">CGMTGSNGLX</a></td><td>Magic Opt</td><td class="text-c">2</td><td>$0.10</td><td>$0.20</td></tr>\n' +
        '<tr><td><a href="/Item/CGPKM25X/">CGPKM25X</a></td><td>Pokemon Box</td><td class="text-c">1</td><td>$1.00</td><td>$1.00</td></tr>\n' +
        '<tr><td><a href="/Item/CGM25X/">CGM25X</a></td><td>Box</td><td class="text-c">1</td><td>$1.00</td><td>$2.00</td></tr>\n<tr><td colspan',
    );
    const it = at("ORDW9000019", { body: page });
    it.csv();
    await it.done();
    expect(it.tip()).toBe("Saved mvp-order-ORDW9000019.csv; left out: 2 singles, which name no set, 1 product of other games, 1 unreadable line; the lines come to 16 items of the order's 13 and $1,138.32 of the order's $1,137.12");
  });

  test("an order with no Magic sealed product saves nothing, and says why", async () => {
    const it = at("ORDT9000008");
    it.csv();
    await it.done();
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("No Magic sealed products in this order; left out: 1 single, which names no set");
    expect(it.saved).toEqual([]);
  });

  test("a page with no order says to sign in", async () => {
    const it = at("ORDW9000001", { body: "<p>Sign in</p>" });
    it.csv();
    await it.done();
    expect(it.tip()).toBe(it.MVPB.NO_ORDER);
    expect(it.saved).toEqual([]);
  });

  test("reads the page as it is on each click", async () => {
    const it = at("ORDW9000001");
    it.window.document.querySelector("table.table-orders tbody td:nth-child(3)").textContent = "2";
    it.window.document.querySelectorAll("table.table-orders tbody td")[4].textContent = "$1,365.32";
    it.csv();
    await it.done();
    expect((await it.file()).text.split("\n")[1].split(",")[3]).toBe("2");
  });
});

describe("Send to BAN", () => {
  test("opens mtgban's upload page on the click and hands it the CSV once it listens", async () => {
    const it = at("ORDW9000018");
    it.send();
    expect(it.tabs.map((t) => t.url)).toEqual(["https://mtgban.com/upload/handoff"]);
    expect(it.tip()).toBe("Waiting for mtgban's upload page to take the order");
    await it.settle();
    it.ready();
    await it.settle();
    const posted = it.tabs[0].posted;
    expect(posted.length).toBe(1);
    expect(posted[0].origin).toBe("https://mtgban.com");
    expect(posted[0].data.type).toBe("mtgban-handoff-rows");
    expect(posted[0].data.rows).toBe(4);
    expect(posted[0].data.csv.split("\n")[0]).toBe(HEADER);
    expect(it.heading()).toBe("MVP BANner - 8 products✓");
    expect(it.tip()).toBe("Sent 8 products to BAN");
  });

  test("closes the tab it opened when there is nothing to send", async () => {
    const it = at("ORDT9000008");
    it.send();
    await it.settle();
    expect(it.tabs.length === 0 || it.tabs[0].closed).toBe(true);
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("No Magic sealed products in this order; left out: 1 single, which names no set");
  });

  test("says so when the tab is blocked", async () => {
    const it = at("ORDW9000001", { blockPopups: true });
    it.send();
    await it.settle();
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe(it.MVPB.BLOCKED);
  });

  test("Escape stops waiting for the upload page", async () => {
    const it = at("ORDW9000001");
    it.send();
    await it.settle();
    it.escape();
    expect(it.tip()).toBe("Send this order's Magic sealed products to BAN, or save them as CSV");
    it.ready();
    await it.settle();
    expect(it.tip()).toBe("Send this order's Magic sealed products to BAN, or save them as CSV");
  });

  test("Escape while a send waits closes its tab and hands over nothing", async () => {
    const it = at("ORDW9000001");
    it.send();
    await it.settle(30);
    it.escape();
    expect(it.tabs[0].closed).toBe(true);
    it.tabs[0].closed = false;
    it.ready();
    await it.settle(30);
    expect(it.tabs[0].posted).toEqual([]);
  });

  test("Escape after a second send still stops waiting", async () => {
    const it = at("ORDW9000001");
    it.send();
    it.send();
    await it.settle();
    expect(it.tip()).toBe("Waiting for mtgban's upload page to take the order");
    it.escape();
    expect(it.tip()).toBe("Send this order's Magic sealed products to BAN, or save them as CSV");
    expect(it.tabs.map((t) => t.closed)).toEqual([true, true]);
  });

  test("a second send takes over from one still waiting", async () => {
    const it = at("ORDW9000001");
    it.send();
    await it.settle();
    it.send();
    await it.settle();
    it.ready(it.tabs.length - 1);
    await it.settle();
    expect(it.tip()).toBe("Sent 1 product to BAN");
  });
});
