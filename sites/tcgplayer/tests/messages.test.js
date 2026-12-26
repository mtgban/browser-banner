// The Message Center: a thread's order number, linked to the order history's
// search for it, and the history running that search.

import { test, expect, describe } from "bun:test";
import { readFileSync } from "fs";
import { mount } from "./panel.js";

const THREAD = "https://store.tcgplayer.com/myaccount/messagecenter/thread/1";
const HISTORY = "https://store.tcgplayer.com/myaccount/orderhistory";
const message = readFileSync(new URL("./fixtures/message.html", import.meta.url), "utf8");

const thread = (options = {}) => mount({ url: THREAD, body: (options.change ?? ((h) => h))(message), ...options });
const link = (p) => p.document.querySelector("#ThreadType a.ban-order");

describe("a thread's order number", () => {
  test("links to the order history's search for it, in the order's year", () => {
    const p = thread();
    expect(link(p).textContent).toBe("260704-1A2B");
    expect(link(p).getAttribute("href")).toBe("/myaccount/orderhistory#ban-search=260704-1A2B&year=2026");
    // The heading keeps its label, and the page gets no panel.
    expect(p.document.querySelector('label[for="ThreadType"]').textContent.trim()).toBe("Order Number:");
    expect(p.panel === null).toBe(true);
  });

  test("the link names the thread as its referrer whatever the page's policy", () => {
    expect(link(thread()).getAttribute("referrerpolicy") ?? link(thread()).referrerPolicy).toBe("same-origin");
  });

  test("a seller order links the same way", () => {
    const p = thread({ change: (h) => h.replaceAll("260704-1A2B", "1A2B3C4D-100000-10000") });
    expect(link(p).getAttribute("href")).toBe("/myaccount/orderhistory#ban-search=1A2B3C4D-100000-10000&year=2026");
  });

  test("a Details box naming another order gives no year", () => {
    const p = thread({ change: (h) => h.replace('<td class="textRight">260704-1A2B</td>', '<td class="textRight">260705-1A2C</td>') });
    expect(link(p).getAttribute("href")).toBe("/myaccount/orderhistory#ban-search=260704-1A2B");
  });

  test("a date it cannot read gives no year", () => {
    const p = thread({ change: (h) => h.replace("07/04/2026", "July 4, 2026") });
    expect(link(p).getAttribute("href")).toBe("/myaccount/orderhistory#ban-search=260704-1A2B");
  });

  test("a heading that is not an order number is left alone", () => {
    const p = thread({ change: (h) => h.replace(" 260704-1A2B </div>", " General Inquiry </div>") });
    expect(link(p)).toBeNull();
    expect(p.document.getElementById("ThreadType").textContent).toBe(" General Inquiry ");
  });

  test("is found under any spelling of the Message Center's path", () => {
    expect(link(thread({ url: "https://store.tcgplayer.com//MyAccount/MessageCenter" }))).not.toBeNull();
  });

  test("stays off a path that only begins like the Message Center's", () => {
    expect(link(thread({ url: "https://store.tcgplayer.com/myaccount/messagecenterarchive" }))).toBeNull();
    expect(link(thread({ url: "https://store.tcgplayer.com/myaccount/settings" }))).toBeNull();
  });
});

describe("the order history, asked by a link", () => {
  const asked = (options) => mount({ referrer: THREAD, ...options });

  test("searches the order in its year, as a click on its number does", () => {
    const p = asked({ url: HISTORY + "#ban-search=260704-1A2B&year=2025" });
    expect(p.submitted).toEqual([{ __RequestVerificationToken: "TOKEN", ClearSessionFilters: "False", SearchString: "260704-1A2B", DateRange: "2025" }]);
    // Taken from the address, so a reload does not search again.
    expect(p.window.location.hash).toBe("");
    expect(p.window.location.href).toBe(HISTORY);
  });

  test("keeps the range for a link with no year, or one the dropdown does not offer", () => {
    for (const hash of ["#ban-search=260704-1A2B", "#ban-search=260704-1A2B&year=2015"]) {
      const p = asked({ url: HISTORY + hash });
      expect(p.submitted.map((s) => [s.SearchString, s.DateRange])).toEqual([["260704-1A2B", "Last 30 Days"]]);
    }
  });

  test("posts nothing when the list already holds that search", () => {
    const p = asked({ url: HISTORY + "#ban-search=260704-1A2B&year=2025", range: "2025", search: "260704-1A2B" });
    expect(p.submitted).toEqual([]);
    expect(p.window.location.hash).toBe("");
  });

  test("searches nothing for a fragment that is not an order number", () => {
    for (const hash of ["#ban-search=<b>", "#ban-search=260704-1A2B&year=2025&x=1", "#search=260704-1A2B"]) {
      expect(asked({ url: HISTORY + hash }).submitted).toEqual([]);
    }
  });

  test("searches nothing for a link from anywhere but the Message Center", () => {
    for (const referrer of [
      "",
      "https://evil.example/myaccount/messagecenter/thread/1",
      "https://store.tcgplayer.com/myaccount/orderhistory",
      "https://www.tcgplayer.com/myaccount/messagecenter/thread/1",
    ]) {
      const p = asked({ url: HISTORY + "#ban-search=260704-1A2B&year=2025", referrer });
      expect(p.submitted).toEqual([]);
      expect(p.window.location.hash).toBe("");
    }
  });
});
