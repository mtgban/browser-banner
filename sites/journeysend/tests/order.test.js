// An order's page: its Magic singles, as CSV or sent to BAN.

import { test, expect, describe } from "bun:test";
import { mount, orderBody, CATALOGUE } from "./panel.js";

const HEADER = "TCGplayer Product ID,Name,Set,Variant,Finish,Condition,Language,Quantity,Price,Title";

describe("an order's cards", () => {
  test("are one line per Magic single, every line drawn, in the page's order", async () => {
    const it = mount();
    expect(it.lines()).toBe(15);
    it.csv();
    await it.done();
    expect(it.lines()).toBe(54);
    const { name, text } = await it.file();
    const rows = text.trim().split("\n");
    expect(name).toBe("journeysend-order-100003.csv");
    expect(rows[0]).toBe(HEADER);
    expect(rows[1]).toBe(",Shadow of the Second Sun,Modern Horizons 3,Retro Frame,Nonfoil,NM,,1,0.90,Shadow of the Second Sun (Retro Frame) (Modern Horizons 3) Near Mint");
    expect(rows[3]).toBe("82206,Scourge of Fleets,Promos: Prerelease Cards,,Foil,NM,,1,1.05,Scourge of Fleets (Promos: Prerelease Cards) Near Mint Foil");
    expect(rows.length).toBe(54);
    expect(it.tip()).toBe("Saved journeysend-order-100003.csv; left out: 1 line not a Magic single");
    expect(it.heading()).toContain("53 cards");
  });

  test("price a copy at the page's price each, before any discount code", async () => {
    const it = mount({ body: orderBody("100001") });
    it.csv();
    await it.done();
    const rows = (await it.file()).text.trim().split("\n");
    expect(rows[1]).toBe(
      ",\"Torgal, Clive's Companion - Yoshimaru, Ever Faithful\",Promos: Unique and Miscellaneous,MagicCon: Las Vegas 2025,Foil,NM,,2,67.99,\"Torgal, Clive's Companion - Yoshimaru, Ever Faithful (MagicCon: Las Vegas 2025) (Promos: Unique and Miscellaneous) Near Mint Foil\"",
    );
    expect(rows[2]).toBe("484511,Fatal Push,Secret Lair Showdown,,Foil,NM,,1,124.00,Fatal Push (Secret Lair Showdown) Near Mint Foil");
    expect(it.tip()).toBe("Saved journeysend-order-100001.csv");
  });

  test("price a copy at its row's total over its count where the page gives no price each, and none where that does not part evenly", () => {
    const { JEB } = mount();
    const products = { a: { type: JEB.SINGLE, tid: "" } };
    const row = (total) => ({ title: "Duress (7th Edition) Medium Play", handle: "a", quantity: 3, each: null, total, paid: total });
    const r = JEB.orderLines({ lines: [row(150), row(100)], unreadable: 0 }, products);
    expect(r.lines.map((l) => l.price)).toEqual([50, null]);
    expect(r.unpriced).toBe(1);
    expect(JEB.orderCSV(r.lines).split("\n")[2]).toContain(",3,,");
  });

  test("leave out what is not a Magic single, what the store no longer lists, and an unreadable title, and count each", async () => {
    const body = orderBody("100003");
    const gone = /products\/([^"]+)"/.exec(body.split('role="row"')[3])[1];
    expect(Object.keys(CATALOGUE)).toContain(gone);
    const it = mount({ body, products: (h) => (h === gone ? null : CATALOGUE[h]) });
    it.csv();
    await it.done();
    expect(it.tip()).toBe("Saved journeysend-order-100003.csv; left out: 1 line not a Magic single, 1 line the store no longer lists");
    const { JEB } = it;
    const order = JEB.orderIn(it.window.document);
    order.lines[4].title = "Bolt (Magic 2010) New";
    const products = Object.fromEntries(order.lines.map((l) => [l.handle, { type: CATALOGUE[l.handle].productType, tid: "" }]));
    expect(JEB.orderLines(order, products).left).toEqual({ other: 1, unlisted: 0, unreadable: 1 });
  });

  test("say what the lines that read come to where one does not", async () => {
    const it = mount({
      body: orderBody("100001", (d) => {
        d.querySelector('[role="row"]').querySelectorAll('[role="cell"]')[2].textContent = "soon";
      }),
    });
    it.csv();
    await it.done();
    expect(it.tip()).toBe("Saved journeysend-order-100001.csv; left out: 1 unreadable line; the lines that read come to $111.60 of the order's $234.00");
  });

  test("leave out a line with no product link as one the store no longer lists, without looking it up", () => {
    const it = mount();
    const asked = [];
    it.window.fetch = (url, options) => {
      asked.push(options.body);
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ data: { p0: null } }) });
    };
    it.JEB.products(["", "a-card"], () => true);
    expect(asked.length).toBe(1);
    expect(asked[0]).not.toContain('handle: \\"\\"');
    const r = it.JEB.orderLines({ lines: [{ title: "Hour of Devastation Booster Pack", handle: "", quantity: 1, each: 405, total: 405 }], unreadable: 0 }, {});
    expect(r.left).toEqual({ other: 0, unlisted: 1, unreadable: 0 });
  });

  test("ask the catalogue once for every fifty products, not at all for the page", async () => {
    const it = mount();
    const sizes = [];
    const fetch = it.window.fetch;
    it.window.fetch = (url, options) => {
      sizes.push([...JSON.parse(options.body).query.matchAll(/product\(/g)].length);
      return fetch(url, options);
    };
    it.csv();
    await it.done();
    expect(sizes).toEqual([50, 4]);
    expect(it.asked.filter((u) => !u.includes("graphql"))).toEqual([]);
  });

  test("ask for each product once, however many lines name it", () => {
    const it = mount();
    let asked = 0;
    it.window.fetch = (url, options) => {
      asked += [...JSON.parse(options.body).query.matchAll(/product\(/g)].length;
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ data: {} }) });
    };
    it.JEB.products(["a", "b", "a"], () => true);
    expect(asked).toBe(2);
  });

  test("are refused, saying so, where the catalogue does not answer", async () => {
    const it = mount({ catalogueFails: true });
    it.csv();
    await it.done();
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("Journey's End Games' catalogue did not answer; try again");
    expect(it.saved).toEqual([]);
  });

  test("are refused where the catalogue answers with errors", async () => {
    const it = mount();
    it.window.fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve({ data: {}, errors: [{ message: "Throttled" }] }) });
    it.csv();
    await it.done();
    expect(it.tip()).toBe("Journey's End Games' catalogue did not answer; try again");
  });

  test("say so when the order holds no Magic single", async () => {
    const it = mount({ products: (h) => ({ ...CATALOGUE[h], productType: "Pokemon Single" }) });
    it.csv();
    await it.done();
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("No Magic singles in this order; left out: 54 lines not a Magic single");
  });
});

describe("Send to BAN", () => {
  test("opens mtgban's upload on the click when every line is already loaded, and hands it the CSV once the order is read", async () => {
    const it = mount({ page: 0 });
    it.send();
    expect(it.tabs.map((t) => t.url)).toEqual(["https://mtgban.com/upload/handoff"]);
    await it.done();
    expect(it.tip()).toBe("Waiting for mtgban's upload page to take the order");
    it.ready();
    await it.settle();
    const posted = it.tabs[0].posted[0];
    expect(posted.origin).toBe("https://mtgban.com");
    expect(posted.data.rows).toBe(53);
    expect(posted.data.csv.split("\n")[0]).toBe(HEADER);
    expect(it.tip()).toBe("Sent 53 cards to BAN; left out: 1 line not a Magic single");
  });

  test("loads every line, counting them, before opening mtgban's upload in front of the page", async () => {
    const it = mount();
    // How many lines were loaded when each tab opened.
    const loaded = [];
    const open = it.window.open;
    it.window.open = (...args) => (loaded.push(it.lines()), open(...args));
    it.send();
    expect([it.tabs.length, it.busy()]).toEqual([0, true]);
    await it.settle(450);
    expect([it.tabs.length, it.busy()]).toEqual([0, true]);
    expect(it.heading()).toContain("30 lines");
    await it.done();
    expect(loaded).toEqual([54]);
    it.ready();
    await it.settle();
    expect(it.tabs[0].posted[0].data.rows).toBe(53);
    expect(it.heading()).toContain("53 cards");
  });

  test("asks for a second click when loading takes too long for the first, and sends on it", async () => {
    const it = mount();
    let active = true;
    Object.defineProperty(it.window.navigator, "userActivation", { value: { get isActive() { return active; } }, configurable: true });
    it.send();
    active = false;
    await it.done();
    expect([it.tabs.length, it.failed(), it.tip()]).toEqual([0, false, "Every line is loaded; press Send to BAN again"]);
    expect(it.heading()).toContain("press again");
    active = true;
    it.send();
    expect(it.tabs.length).toBe(1);
    await it.done();
    it.ready();
    await it.settle();
    expect(it.tabs[0].posted[0].data.rows).toBe(53);
  });

  test("opens no tab if the lines do not load, or if Escape is pressed while they do", async () => {
    const stuck = mount({ grow: false });
    stuck.JEB.MORE_WAIT = 2000;
    stuck.send();
    await stuck.done();
    expect([stuck.tabs.length, stuck.failed(), stuck.tip()]).toEqual([0, true, "The order's other lines did not load; reload the page and try again"]);
    const it = mount();
    it.send();
    it.escape();
    await it.settle(5000);
    expect([it.tabs.length, it.busy()]).toEqual([0, false]);
  });

  test("closes the tab and says why where the order cannot be read", async () => {
    const it = mount({ catalogueFails: true });
    it.send();
    await it.done();
    expect(it.tabs[0].closed).toBe(true);
    expect(it.tip()).toBe("Journey's End Games' catalogue did not answer; try again");
  });

  test("Escape while a send waits closes its tab and hands over nothing", async () => {
    const it = mount({ page: 0 });
    it.send();
    await it.settle(1000);
    it.escape();
    expect(it.tabs[0].closed).toBe(true);
    it.tabs[0].closed = false;
    it.ready();
    await it.settle(1000);
    expect(it.tabs[0].posted).toEqual([]);
  });

  test("saves the CSV while a send waits, which still goes", async () => {
    const it = mount({ page: 0 });
    it.send();
    await it.settle(1000);
    it.csv();
    await it.settle(1000);
    expect(it.saved.length).toBe(1);
    it.ready();
    await it.settle();
    expect(it.tabs[0].posted.length).toBe(1);
    expect(it.tip()).toStartWith("Saved ");
  });

  test("says so when pop-ups are blocked", async () => {
    const it = mount({ blockPopups: true });
    it.send();
    await it.done();
    expect(it.tip()).toBe("The upload page was blocked; allow pop-ups here and try again");
  });
});

describe("the panel", () => {
  test("is an order's on an order, the history's on the list, and none elsewhere, following the app", async () => {
    const it = mount({ path: "/orders" });
    expect(it.shown()).toBe(true);
    expect(it.tip()).toBe("Save your orders as CSV, one line per order; each order is opened in turn for its date and totals");
    it.go("/orders/7837799022748");
    await it.settle(600);
    expect(it.tip()).toBe("Send this order's Magic singles to BAN, or save them as CSV");
    it.go("/profile");
    await it.settle(600);
    expect(it.shown()).toBe(false);
  });

  test("starts afresh on another order", async () => {
    const it = mount();
    it.csv();
    await it.done();
    expect(it.heading()).toContain("53 cards");
    it.go("/orders/2");
    await it.settle(600);
    expect(it.heading()).not.toContain("cards");
    expect(it.tip()).toBe("Send this order's Magic singles to BAN, or save them as CSV");
  });

  test("stops a read on Escape, saving nothing", async () => {
    const it = mount();
    it.csv();
    expect(it.busy()).toBe(true);
    it.escape();
    expect(it.busy()).toBe(false);
    await it.settle(5000);
    expect(it.saved).toEqual([]);
  });
});
