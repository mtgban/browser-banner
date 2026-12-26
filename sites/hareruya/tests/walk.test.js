// The shared walk (core/walk.js) alone, on a list made up here: what a store's
// own list cannot be made to do from its fixtures.

import { test, expect, describe } from "bun:test";
import { Window } from "happy-dom";
import { readFileSync } from "fs";
import { clock } from "../../../tests/clock.js";

const core = (name) => readFileSync(new URL("../../../core/" + name, import.meta.url), "utf8");

// mount stands up BAN.walk on a counted list: pages maps each list page to
// its order ids, "?" for one that does not read, and every list page says the
// list holds count, a number or one for each page. An order whose page is in
// broken does not read. extra is the walk's options over these.
function mount(pages, count, { broken = [], pace = 0, extra = {} } = {}) {
  const window = new Window({ url: "https://store.example/orders" });
  const time = clock(window);
  for (const name of ["money.js", "ranges.js", "ui.js", "walk.js"]) window.eval(core(name));
  const BAN = window.BAN;
  const asked = [];
  const at = [];
  let held = null;
  const saved = [];
  BAN.download = (text) => saved.push(text);
  const year = new window.Date().getFullYear();
  const shown = BAN.walk({
    panel: BAN.panel("XX"),
    hint: "",
    firstYear: year,
    recent: [30],
    stem: "orders",
    net: {
      PACE: pace,
      after: (ms) => (ms ? new Promise((done) => window.setTimeout(done, ms)) : Promise.resolve()),
      fetchPage: (url) => {
        asked.push(url);
        at.push(window.Date.now());
        if (held) return held.then(() => ({ page: url, ids: pages[url] }));
        // An order's page: anything but nothing, since readOrder reads none.
        return Promise.resolve(url in pages ? { page: url, ids: pages[url] } : { order: url });
      },
    },
    first: () => "p1",
    next: (doc, href, n) => (pages["p" + (n + 1)] ? "p" + (n + 1) : ""),
    readList: (doc) => ({
      orders: doc.ids.filter((id) => id !== "?").map((id) => ({ id, number: id, date: { year, month: 1, day: 1 } })),
      unreadable: doc.ids.filter((id) => id === "?").length,
      count: Array.isArray(count) ? count[Number(doc.page.slice(1)) - 1] : count,
    }),
    counted: count === undefined ? undefined : { none: "no count", short: (read, of) => "read " + read + " of " + of },
    orderURL: (o) => "o" + o.id,
    readOrder: (doc, o) => (broken.includes(o.id) ? null : { number: o.number, cost: {} }),
    csv: (rows) => rows.map((r) => r.number).join(),
    ...extra,
  });
  window.document.body.appendChild(shown.panel.root);
  return {
    asked,
    at,
    saved,
    pages,
    MOVED: BAN.MOVED,
    escape: () => shown.cancel(),
    // hold keeps every later request unanswered until what it returns is called.
    hold: () => {
      let release;
      held = new Promise((done) => (release = done));
      return release;
    },
    failed: () => shown.panel.root.querySelector(".ban-mark").classList.contains("ban-failed"),
    click: () => shown.panel.root.querySelector(".ban-go").click(),
    tip: () => shown.panel.root.querySelector(".ban-tip").textContent,
    settle: (ms) => time.settle(ms),
  };
}

describe("a counted list", () => {
  test("whose pages run out short of its count fails and saves nothing", async () => {
    const it = mount({ p1: ["1", "2"], p2: ["3"] }, 5);
    it.click();
    await it.settle(100);
    expect(it.asked).toEqual(["p1", "p2"]);
    expect(it.tip()).toBe("read 3 of 5");
    expect(it.saved).toEqual([]);
  });

  test("read to its count is saved", async () => {
    const it = mount({ p1: ["1", "2"], p2: ["3"] }, 3);
    it.click();
    await it.settle(100);
    expect(it.saved.length).toBe(1);
  });
});

describe("a list that moves while it is read", () => {
  test("shows an order again on a later page, and nothing is saved", async () => {
    const it = mount({ p1: ["b", "c"], p2: ["c", "d"] });
    it.click();
    await it.settle(100);
    expect(it.asked).toEqual(["p1", "p2"]);
    expect(it.tip()).toBe(it.MOVED);
    expect(it.saved).toEqual([]);
  });

  test("changes its count, though every order it reads is new, and nothing is saved", async () => {
    const it = mount({ p1: ["b", "?"], p2: ["?", "c"] }, [3, 4]);
    it.click();
    await it.settle(100);
    expect(it.tip()).toBe(it.MOVED);
    expect(it.saved).toEqual([]);
  });

  test("has its first page asked for, not read from the tab", async () => {
    const it = mount({ "https://store.example/orders": ["a"] }, undefined, { extra: { first: () => "", next: () => "" } });
    it.click();
    await it.settle(100);
    expect(it.asked).toEqual(["https://store.example/orders", "oa"]);
    expect(it.saved).toEqual(["a"]);
  });
});

test("orders of one number are told apart by the store's key", async () => {
  const it = mount({ p1: ["812/buy", "812/sell"] }, undefined, {
    extra: {
      readList: (doc) => ({
        orders: doc.ids.map((id) => ({ id: "812", type: id, number: id, date: { year: new Date().getFullYear(), month: 1, day: 1 } })),
        unreadable: 0,
      }),
      key: (o) => o.type + o.id,
    },
  });
  it.click();
  await it.settle(100);
  expect(it.saved).toEqual(["812/buy,812/sell"]);
});

describe("an order whose page does not read", () => {
  test("is left out once the list still answers", async () => {
    const it = mount({ p1: ["a", "b", "c"] }, undefined, { broken: ["b"] });
    it.click();
    await it.settle(100);
    expect(it.asked).toEqual(["p1", "oa", "ob", "oc", "p1"]);
    expect(it.saved).toEqual(["a,c"]);
    expect(it.tip()).toContain("1 order unreadable, left out");
  });

  test("fails the walk when the list no longer answers, as when the session ended", async () => {
    let lists = 0;
    const year = new Date().getFullYear();
    const it = mount({ p1: ["a"] }, undefined, {
      broken: ["b", "c"],
      extra: {
        readList: () => {
          if (++lists > 1) throw new Error("sign in");
          return { orders: ["a", "b", "c"].map((id) => ({ id, number: id, date: { year, month: 1, day: 1 } })), unreadable: 0 };
        },
      },
    });
    it.click();
    await it.settle(100);
    expect(it.tip()).toBe("sign in");
    expect(it.failed()).toBe(true);
    expect(it.saved).toEqual([]);
  });
});

test("Escape while the list is asked for again saves nothing", async () => {
  const it = mount({ p1: ["a", "b"] }, undefined, { broken: ["b"], pace: 1000 });
  it.click();
  await it.settle(2500);
  const answer = it.hold();
  await it.settle(1000);
  expect(it.asked).toEqual(["p1", "oa", "ob", "p1"]);
  it.escape();
  answer();
  await it.settle(100);
  expect(it.saved).toEqual([]);
});

test("a file that cannot be written fails the walk", async () => {
  const it = mount({ p1: ["a"] }, undefined, {
    extra: {
      csv: () => {
        throw new Error("no line");
      },
    },
  });
  it.click();
  await it.settle(100);
  expect([it.failed(), it.tip(), it.saved]).toEqual([true, "no line", []]);
});

test("a walk stopped and started again still waits PACE between requests", async () => {
  const it = mount({ p1: ["a"] }, undefined, { pace: 1000 });
  it.click();
  await it.settle(100);
  it.escape();
  it.click();
  await it.settle(850);
  expect(it.asked).toEqual(["p1"]);
  await it.settle(100);
  expect(it.asked).toEqual(["p1", "p1"]);
  expect(it.at[1] - it.at[0]).toBe(1000);
});
