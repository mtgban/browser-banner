// The shared sender (core/handoff.js) given rows that never come: a read
// that rejects instead of answering with rows or null. No store's read does
// that on purpose, so it is provoked here, on the sender alone.

import { test, expect, describe } from "bun:test";
import { Window } from "happy-dom";
import { readFileSync } from "fs";

const core = readFileSync(new URL("../../../core/handoff.js", import.meta.url), "utf8");

function sender() {
  const window = new Window({ url: "https://www.cardmarket.com/en/Magic/Users/Seller/Offers/Singles" });
  const tab = { closed: false, posted: [], postMessage: (data) => tab.posted.push(data), close: () => (tab.closed = true) };
  window.open = () => tab;
  window.eval(core);
  const handoff = window.BAN.handoff({ games: ["magic"], words: { blocked: "blocked", closed: "closed", replaced: "replaced" } });
  const ready = () =>
    window.dispatchEvent(Object.assign(new window.Event("message"), { source: tab, origin: "https://mtgban.com", data: { type: "mtgban-handoff-ready" } }));
  return { handoff, tab, ready };
}

describe("a read that fails", () => {
  test("closes the tab it opened and says what went wrong", async () => {
    const { handoff, tab, ready } = sender();
    const said = [];
    handoff.handOff("magic", Promise.reject(new Error("the read broke")), (s) => said.push(s));
    await Promise.resolve();
    await Promise.resolve();
    expect(said).toEqual(["the read broke"]);
    expect(tab.closed).toBe(true);
    // Its listener is gone: the page answering late is given nothing.
    ready();
    expect(tab.posted.length).toBe(0);
  });
});
