// The shared walk (core/walk.js) on a counted list whose pages run out short
// of its count. Hareruya's list always has a next page, so this is provoked
// on the walk alone, with a list of its own.

import { test, expect, describe } from "bun:test";
import { Window } from "happy-dom";
import { readFileSync } from "fs";
import { clock } from "../../../tests/clock.js";

const core = (name) => readFileSync(new URL("../../../core/" + name, import.meta.url), "utf8");

// mount stands up BAN.walk on a counted list: pages maps each list page to
// its order ids, and every list page says the list holds count.
function mount(pages, count) {
  const window = new Window({ url: "https://store.example/orders" });
  const time = clock(window);
  for (const name of ["money.js", "ranges.js", "ui.js", "walk.js"]) window.eval(core(name));
  const BAN = window.BAN;
  const asked = [];
  const saved = [];
  BAN.download = (text, name) => saved.push(name);
  const year = new window.Date().getFullYear();
  const shown = BAN.walk({
    panel: BAN.panel("XX"),
    hint: "",
    firstYear: year,
    recent: [30],
    stem: "orders",
    net: {
      PACE: 0,
      after: () => Promise.resolve(),
      fetchPage: (url) => {
        asked.push(url);
        // An order's page: anything but nothing, since readOrder reads none.
        return Promise.resolve(url in pages ? pages[url] : {});
      },
    },
    first: () => "p1",
    next: (doc, href, n) => (pages["p" + (n + 1)] ? "p" + (n + 1) : ""),
    readList: (doc) => ({ orders: doc.map((id) => ({ id, number: id, date: { year, month: 1, day: 1 } })), unreadable: 0, count }),
    counted: { none: "no count", short: (read, of) => "read " + read + " of " + of },
    orderURL: (o) => "o" + o.id,
    readOrder: (doc, o) => ({ number: o.number, cost: {} }),
    csv: () => "",
  });
  window.document.body.appendChild(shown.panel.root);
  return {
    asked,
    saved,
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
