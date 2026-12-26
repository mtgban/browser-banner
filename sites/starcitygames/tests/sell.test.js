// Sell Your Cards: the requests, each request's cards, and the pages that
// follow the address.

import { test, expect, describe } from "bun:test";
import { mount, requestOf, requestsAged } from "./sell.js";

const CARDS = "Name,Set,Number,Finish,Condition,Language,Quantity,Price,SKU";
const ROWS = "Request Number,Date Submitted,Status,Delivery,Cards,Bulk,Submitted,Offer,Paid,Credit Bonus";
const HOME = "/nothing";

const lines = async (it, i = 0) => (await it.file(i)).text.trimEnd().split("\n");
const numbers = async (it) => (await lines(it)).slice(1).map((l) => l.split(",")[0]);
const data = (id) => requestOf(id).data;

describe("the API's shapes", () => {
  const it = mount({ path: HOME });

  test("an amount is dollars and two to four decimals, those past the cents zero", () => {
    const { sellCents } = it.SCGB;
    expect(sellCents("27.4500")).toBe(2745);
    expect(sellCents("262.000")).toBe(26200);
    expect(sellCents("0.08")).toBe(8);
    for (const bad of ["0.0850", "12", "12.5", "1,200.00", "-1.00", " 1.00", "", null, 12]) {
      expect(sellCents(bad)).toBe(null);
    }
  });

  test("a date is month first, and one of the month's days", () => {
    const { sellDate } = it.SCGB;
    expect(sellDate("11/15/2026")).toEqual({ year: 2026, month: 11, day: 15 });
    expect(sellDate("02/29/2024")).toEqual({ year: 2024, month: 2, day: 29 });
    for (const bad of ["02/29/2026", "13/01/2026", "00/10/2026", "11/31/2026", "2026-11-15", "1/5/2026", "", null]) {
      expect(sellDate(bad)).toBe(null);
    }
  });
});

describe("a request's cards", () => {
  const it = mount({ path: HOME });
  const read = (d) => it.SCGB.requestLines(d);
  const one = (change) => {
    const d = data("1000004");
    d.named_items_snapshot = [d.named_items_snapshot[3]];
    change(d.named_items_snapshot[0]);
    return read(d);
  };

  test("are one line per card submitted, at what was offered for each copy", () => {
    const r = read(data("1000004"));
    expect(r.lines.slice(0, 4).map((l) => [l.name, l.set, l.number, l.finish, l.condition, l.language, l.quantity, l.price])).toEqual([
      ["Island", "Star Trek", "308", "Foil", "NM", "EN", 1, 5],
      ["Island", "Star Trek", "483", "Foil", "NM", "EN", 1, 1],
      ["Teferi's Reproach", "Reality Fracture Commander", "091", "Nonfoil", "NM", "EN", 1, 10],
      ["Order of Whiteclay", "Shadowmoor", "16", "Foil", "NM", "EN", 1, 800],
    ]);
    expect(r.left).toEqual({ games: 0, sealed: 0, unreadable: 0, bulk: 0 });
    expect(r.lines.reduce((n, l) => n + l.quantity * l.price, 0)).toBe(it.SCGB.sellCents(data("1000004").buy_price_offer));
  });

  test("grade Played as SP and Heavily Played as HP", () => {
    const r = read(data("1000002"));
    expect(r.lines.slice(0, 4).map((l) => [l.name, l.condition])).toEqual([
      ["Disruptor Flute", "SP"],
      ["Myr Incubator", "SP"],
      ["Contagion Clasp", "SP"],
      ["Dominate", "HP"],
    ]);
    expect(r.lines.reduce((n, l) => n + l.quantity * l.price, 0)).toBe(9370);
  });

  test("find a promo under its set and the number with its kind, or under Promo", () => {
    const at = (sku) => {
      const l = read(data("1000002")).lines.find((x) => x.sku === sku);
      return [l.set, l.number];
    };
    expect(at("SGL-MTG-PRM-PP_BLB_385-ENN1")).toEqual(["BLB", "Promo Pack 385"]);
    expect(at("SGL-MTG-PRM-SECRET_SLD_1957-ENF1")).toEqual(["SLD", "1957"]);
    expect(at("SGL-MTG-PRM-FNM_2011_010-ENF2")).toEqual(["Promo", "FNM_2011_010"]);
  });

  test("count the cards sold in bulk, which name no card", () => {
    const r = read(data("1000001"));
    expect(r.lines).toEqual([]);
    expect(r.left).toEqual({ games: 0, sealed: 0, unreadable: 0, bulk: 177 });
  });

  test("leave out other games and what is not a single", () => {
    expect(one((i) => (i.sku = "SGL-FAB-AGB-014-ENN1")).left.games).toBe(1);
    expect(one((i) => (i.sku = "SUP-UPR-1")).left.sealed).toBe(1);
  });

  test("skip a line of no copies, as the store writes a card it took at no price", () => {
    const r = one((i) => {
      i.quantity = 0;
      i.buy_price = "0.0000";
    });
    expect(r.lines).toEqual([]);
    expect(r.left).toEqual({ games: 0, sealed: 0, unreadable: 0, bulk: 0 });
  });

  test("count a line with no reading quantity, grade, price, name or finish", () => {
    const changes = [
      (i) => (i.quantity = 1.5),
      (i) => (i.quantity = "1"),
      (i) => (i.option_value = "MP"),
      (i) => (i.option_name = "language"),
      (i) => (i.buy_price = "8"),
      (i) => (i.name = " "),
      (i) => (i.sku = "SGL-MTG-SHM-16-ENX1"),
      (i) => (i.sku = null),
    ];
    for (const change of changes) {
      const r = one(change);
      expect(r.lines).toEqual([]);
      expect(r.left.unreadable).toBe(1);
    }
  });
});

describe("a request's line", () => {
  const it = mount({ path: HOME });
  const entry = (id) => requestsAged().find((e) => String(e.id) === id);
  const row = (id, d = data(id)) => it.SCGB.requestRow(entry(id), it.SCGB.sellDate(entry(id).request_placed), d);
  const csv = (rows) => it.SCGB.requestsCSV(rows).trimEnd().split("\n");

  test("is what was submitted, offered and paid, and the credit's bonus", () => {
    expect(csv(["1000004", "1000003", "1000002", "1000001"].map((id) => row(id)))).toEqual([
      ROWS,
      "1000004,2026-11-15,Paid at Event,store,12,0,27.45,21.41,21.41,6.40",
      "1000003,2026-11-14,Cancelled,store,9,0,32.00,32.00,,",
      "1000002,2026-06-07,Paid,mail,87,0,120.85,93.70,93.70,27.98",
      "1000001,2023-04-03,Paid,mail,0,177,14.16,14.16,14.16,",
    ]);
  });

  test("has nothing paid, and no bonus, unless the request was paid", () => {
    const e = { ...entry("1000004"), status: "Cancelled", status_id: 8 };
    const r = it.SCGB.requestRow(e, { year: 2026, month: 11, day: 15 }, data("1000004"));
    expect([r.paid, r.bonus]).toEqual([null, null]);
  });

  test("is null when an amount, the status or the cards do not read", () => {
    const { requestRow } = it.SCGB;
    const date = { year: 2026, month: 11, day: 15 };
    expect(requestRow({ ...entry("1000004"), submitted_buy_price_total: "27.45001" }, date, data("1000004"))).toBe(null);
    expect(requestRow({ ...entry("1000004"), status: "" }, date, data("1000004"))).toBe(null);
    expect(requestRow(entry("1000004"), date, { ...data("1000004"), buy_price_offer: null })).toBe(null);
    expect(requestRow(entry("1000004"), date, { ...data("1000004"), payment_totals: {} })).toBe(null);
    expect(requestRow(entry("1000004"), date, { ...data("1000004"), named_items_snapshot: null })).toBe(null);
    const d = data("1000004");
    d.payments[0].trade_bonus = "lots";
    expect(requestRow(entry("1000004"), date, d)).toBe(null);
    const q = data("1000004");
    q.named_items_snapshot[0].quantity = -1;
    expect(requestRow(entry("1000004"), date, q)).toBe(null);
  });

  test("counts no copies for a line of none", () => {
    const d = data("1000004");
    d.named_items_snapshot.push({ ...d.named_items_snapshot[0], quantity: 0, buy_price: "0.0000" });
    expect(it.SCGB.requestRow(entry("1000004"), { year: 2026, month: 11, day: 15 }, d).cards).toBe(12);
  });
});

describe("reading the API", () => {
  test("a request that is another, or an error, is refused", async () => {
    const it = mount({ path: HOME, answers: { 1000002: { error: false, data: data("1000004") }, 1000003: { error: true, data: data("1000003") } } });
    const { getRequest, NO_REQUEST } = it.SCGB;
    expect((await getRequest("1000004")).id).toBe(1000004);
    await expect(getRequest("1000002")).rejects.toThrow(NO_REQUEST);
    await expect(getRequest("1000003")).rejects.toThrow(NO_REQUEST);
  });

  test("a list that is not one is refused", async () => {
    const it = mount({ path: HOME, requests: { requests: [] } });
    await expect(it.SCGB.listRequests()).rejects.toThrow(it.SCGB.NO_REQUESTS);
  });

  test("asks with the page's own session, for JSON", async () => {
    const it = mount({ path: HOME });
    let seen = null;
    const fetch = it.window.fetch;
    it.window.fetch = (url, init) => {
      seen = init;
      return fetch(url, init);
    };
    await it.SCGB.listRequests();
    expect(seen.credentials).toBe("same-origin");
    expect(seen.headers.Accept).toBe("application/json");
  });
});

describe("the requests' panel", () => {
  test("offers the recent days, every year, and the years back to 2023, this one chosen", () => {
    const it = mount();
    expect(it.heading()).toBe("SCG BANner");
    const options = [...it.window.document.querySelectorAll(".ban-year option")].map((o) => o.value);
    expect(options.slice(0, 5)).toEqual(["days:30", "days:90", "days:120", "all", String(new Date().getFullYear())]);
    expect(options[options.length - 1]).toBe("2023");
    expect(it.tip()).toBe("Save your sell requests as CSV, one line per request; each request is opened for what was offered and paid");
    expect(it.asked).toEqual([]);
  });

  test("a year opens each of its requests, one at a time, and saves one line each", async () => {
    const it = mount();
    it.choose("2026");
    it.go();
    await it.done();
    expect(it.asked).toEqual(["/api/user/requests", "/api/user/request/1000004", "/api/user/request/1000003", "/api/user/request/1000002"]);
    expect((await it.file()).name).toBe("scg-sales-2026.csv");
    expect(await lines(it)).toEqual([
      ROWS,
      "1000004,2026-11-15,Paid at Event,store,12,0,27.45,21.41,21.41,6.40",
      "1000003,2026-11-14,Cancelled,store,9,0,32.00,32.00,,",
      "1000002,2026-06-07,Paid,mail,87,0,120.85,93.70,93.70,27.98",
    ]);
    expect(it.heading()).toBe("SCG BANner - 3 requests✓");
    expect(it.tip()).toBe("Saved scg-sales-2026.csv: 3 requests");
  });

  test("recent days are counted back from today", async () => {
    const it = mount({ requests: requestsAged([0, 29, 30, 31]) });
    it.choose("days:30");
    it.go();
    await it.done();
    expect(await numbers(it)).toEqual(["1000004", "1000003", "1000002"]);
    expect((await it.file()).name).toMatch(/^scg-sales-last-30-days-\d{4}-\d\d-\d\d\.csv$/);
  });

  test("every year is every request listed", async () => {
    const it = mount();
    it.choose("all");
    it.go();
    await it.done();
    expect(await numbers(it)).toEqual(["1000004", "1000003", "1000002", "1000001"]);
    expect((await it.file()).name).toBe("scg-sales-all.csv");
  });

  test("waits PACE before each request after the first, and says which it is on", async () => {
    const it = mount();
    it.window.SCGB.PACE = 1000;
    it.choose("2026");
    it.go();
    await it.settle(60);
    expect(it.asked.length).toBe(2);
    expect(it.heading()).toBe("SCG BANner - request 2/3");
    await it.settle(1000);
    expect(it.asked.length).toBe(3);
    it.escape();
    expect(it.busy()).toBe(false);
    await it.settle(3000);
    expect(it.asked.length).toBe(3);
    expect(it.saved).toEqual([]);
  });

  test("an unreadable request is counted and left out, from the list or its own answer", async () => {
    const requests = requestsAged();
    requests[0].request_placed = "soon";
    const it = mount({ requests, answers: { 1000003: { error: false, data: { ...data("1000003"), buy_price_offer: "a lot" } } } });
    it.choose("2026");
    it.go();
    await it.done();
    expect(await numbers(it)).toEqual(["1000002"]);
    expect(it.tip()).toBe("Saved scg-sales-2026.csv: 1 request; 2 requests unreadable, left out");
  });

  test("a range with no request it can read fails, and does not say it has none", async () => {
    const requests = requestsAged().map((r) => ({ ...r, request_placed: "soon" }));
    const it = mount({ requests });
    it.choose("2024");
    it.go();
    await it.done();
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("Nothing saved: 4 requests could not be read");
    expect(it.saved).toEqual([]);
  });

  test("a range whose requests' own answers do not read fails", async () => {
    const it = mount({ answers: { 1000001: { error: false, data: { ...data("1000001"), buy_price_offer: null } } } });
    it.choose("2023");
    it.go();
    await it.done();
    expect(it.failed()).toBe(true);
    expect(it.heading()).toBe("SCG BANner - 1 unreadable✗");
    expect(it.tip()).toBe("Nothing saved: 1 request could not be read");
  });

  test("a range with no requests saves nothing", async () => {
    const it = mount();
    it.choose("2024");
    it.go();
    await it.done();
    expect(it.saved).toEqual([]);
    expect(it.failed()).toBe(false);
    expect(it.tip()).toBe("No requests in that range");
  });

  test("a visitor not signed in is told to sign in, and nothing is saved", async () => {
    const it = mount({ answer: (url) => (url === "/api/user/requests" ? Promise.resolve({ ok: false, status: 401, headers: { get: () => null }, json: () => Promise.resolve({}) }) : null) });
    it.go();
    await it.done();
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("Sign in to Star City Games to read your requests");
    const other = mount({ answers: { 1000004: 401 } });
    other.choose("2026");
    other.go();
    await other.done();
    expect(other.tip()).toBe("Sign in to Star City Games to read your requests");
    expect(other.saved).toEqual([]);
  });

  test("another refusal is said as the store's, and nothing is saved", async () => {
    const it = mount({ answers: { 1000003: 500 } });
    it.choose("2026");
    it.go();
    await it.done();
    expect(it.failed()).toBe(true);
    expect(it.tip()).toMatch(/^Star City Games/);
    expect(it.saved).toEqual([]);
  });
});

describe("a request's panel", () => {
  const open = (options = {}) => mount({ path: "/requests/1000004", ...options });

  test("CSV saves the request's cards, read on the click", async () => {
    const it = open();
    expect(it.tip()).toBe("Send this request's cards to BAN, or save them as CSV");
    expect(it.asked).toEqual([]);
    it.csv();
    await it.done();
    expect(it.asked).toEqual(["/api/user/request/1000004"]);
    const file = await it.file();
    expect(file.name).toBe("scg-sale-1000004.csv");
    const out = await lines(it);
    expect(out[0]).toBe(CARDS);
    expect(out[1]).toBe("Island,Star Trek,308,Foil,NM,EN,1,0.05,SGL-MTG-TRK-308-ENF1");
    expect(out.length).toBe(13);
    expect(it.heading()).toBe("SCG BANner - 12 cards✓");
    expect(it.tip()).toBe("Saved scg-sale-1000004.csv");
  });

  test("says what it left out, the bulk among it", async () => {
    const d = data("1000004");
    d.named_items_snapshot[0].sku = "SGL-FAB-AGB-014-ENN1";
    d.named_items_snapshot[1].sku = "SUP-UPR-1";
    d.named_items_snapshot[2].option_value = "MP";
    d.bulk_items_snapshot = [{ quantity: 40, buy_price: "0.0800" }];
    d.payment_totals.payment_total = "24.61";
    const it = open({ answers: { 1000004: { error: false, data: d } } });
    it.csv();
    await it.done();
    expect(it.tip()).toBe(
      "Saved scg-sale-1000004.csv; left out: 1 card of other games, 1 product that is not a single, 1 unreadable line, 40 cards sold in bulk, which name no card",
    );
  });

  test("a request of bulk alone has no cards to save, and says why", async () => {
    const it = open({ path: "/requests/1000001" });
    it.csv();
    await it.done();
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("No cards to save; left out: 177 cards sold in bulk, which name no card");
    expect(it.saved).toEqual([]);
  });

  test("Send to BAN opens mtgban's upload on the click and hands it the CSV's rows", async () => {
    const it = open();
    it.send();
    expect(it.tabs[0].url).toBe("https://mtgban.com/upload/handoff");
    expect(it.tip()).toBe("Waiting for mtgban's upload page to take the request");
    await it.settle();
    it.ready();
    await it.settle();
    const posted = it.tabs[0].posted[0];
    expect(posted.origin).toBe("https://mtgban.com");
    expect(posted.data.rows).toBe(12);
    expect(posted.data.source).toBe("https://sellyourcards.starcitygames.com/requests/1000004");
    expect(posted.data.csv.split("\n")[0]).toBe(CARDS);
    expect(it.tip()).toBe("Sent 12 cards to BAN");
  });

  test("a request with no cards to send closes the tab and says why", async () => {
    const it = open({ path: "/requests/1000001" });
    it.send();
    await it.settle();
    it.ready();
    await it.settle();
    expect(it.tabs[0].posted).toEqual([]);
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("No cards to send; left out: 177 cards sold in bulk, which name no card");
  });

  test("says what the cards come to where it is not what was paid", async () => {
    const d = data("1000004");
    d.payment_totals.payment_total = "25.41";
    const it = open({ answers: { 1000004: { error: false, data: d } } });
    it.csv();
    await it.done();
    expect(it.tip()).toBe("Saved scg-sale-1000004.csv; the cards come to $21.41 of the $25.41 paid");
    it.send();
    await it.settle();
    it.ready();
    await it.settle();
    expect(it.tip()).toBe("Sent 12 cards to BAN; the cards come to $21.41 of the $25.41 paid");
  });

  test("counts bulk and a price to a tenth of a cent toward what was paid", async () => {
    const d = data("1000004");
    d.named_items_snapshot.push({ ...d.named_items_snapshot[0], quantity: 2, buy_price: "0.005" });
    d.payment_totals.payment_total = "21.42";
    const it = open({ answers: { 1000004: { error: false, data: d } } });
    it.csv();
    await it.done();
    expect(it.tip()).toBe("Saved scg-sale-1000004.csv; left out: 1 unreadable line");
    const bulk = open({ path: "/requests/1000001" });
    bulk.csv();
    await bulk.done();
    expect(bulk.tip()).toBe("No cards to save; left out: 177 cards sold in bulk, which name no card");
  });

  test("a request not paid is not held to what was paid", async () => {
    const d = data("1000004");
    d.requests_status_id = 8;
    d.payment_totals.payment_total = "25.41";
    const it = open({ answers: { 1000004: { error: false, data: d } } });
    it.csv();
    await it.done();
    expect(it.tip()).toBe("Saved scg-sale-1000004.csv");
  });

  test("a visitor not signed in is told to sign in", async () => {
    const it = open({ answers: { 1000004: 401 } });
    it.csv();
    await it.done();
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("Sign in to Star City Games to read your requests");
  });

  test("a blocked pop-up is a red cross saying so", async () => {
    const it = open({ blockPopups: true });
    it.send();
    await it.settle();
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("The upload page was blocked; allow pop-ups here and try again");
  });

  test("Escape while a send waits closes its tab and hands over nothing, on a request", async () => {
    const it = open();
    it.send();
    await it.settle(30);
    it.escape();
    expect(it.tabs[0].closed).toBe(true);
    it.tabs[0].closed = false;
    it.ready();
    await it.settle(30);
    expect(it.tabs[0].posted).toEqual([]);
  });

  test("saves the CSV while a send waits, which still goes", async () => {
    const it = open();
    it.send();
    await it.settle();
    it.csv();
    await it.done();
    expect(it.tip()).toStartWith("Saved scg-sale-1000004.csv");
    it.ready();
    await it.settle();
    expect(it.tabs[0].posted.length).toBe(1);
  });

  test("Escape gives up waiting for the upload page", async () => {
    const it = open();
    it.send();
    it.escape();
    expect(it.tip()).toBe("Send this request's cards to BAN, or save them as CSV");
  });
});

describe("the pages", () => {
  test("no panel on a page that is neither the requests nor one request", () => {
    for (const path of ["/", "/sell-list", "/requests/new", HOME]) {
      expect(mount({ path }).shown()).toBe(false);
    }
  });

  test("the panel follows the address as the store moves between its pages", async () => {
    const it = mount({ path: "/" });
    expect(it.shown()).toBe(false);
    it.visit("/requests");
    await it.settle(600);
    expect(it.window.document.querySelector("#ban-panel .ban-year") !== null).toBe(true);
    it.visit("/requests/1000004");
    await it.settle(600);
    expect(it.window.document.querySelectorAll("#ban-panel").length).toBe(1);
    expect(it.window.document.querySelector("#ban-panel .ban-year") === null).toBe(true);
    expect(it.tip()).toBe("Send this request's cards to BAN, or save them as CSV");
    it.visit("/sell-list");
    await it.settle(600);
    expect(it.shown()).toBe(false);
  });

  test("leaving the requests stops the read and saves nothing", async () => {
    const it = mount();
    it.window.SCGB.PACE = 1000;
    it.choose("2026");
    it.go();
    await it.settle(60);
    it.visit("/requests/1000004");
    await it.settle(3000);
    expect(it.asked.length).toBe(2);
    expect(it.saved).toEqual([]);
  });

  test("a panel the page's own redraw takes is put back", async () => {
    const it = mount();
    it.window.document.body.innerHTML = '<div id="app"></div>';
    await it.settle(600);
    expect(it.shown()).toBe(true);
  });
});
