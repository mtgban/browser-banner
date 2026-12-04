// Stands MTGMintCard's content script up the way the browser does: one
// window at a page of the store, the manifest's scripts in order, evaluated
// in that window. The history's pages and the records are served from the
// fixtures; everything else that leaves the page is recorded.

import { Window } from "happy-dom";
import { readFileSync } from "fs";
import { clock } from "../../../tests/clock.js";
import { siteManifest } from "../../../tests/manifest.js";

export const SITE = "https://www.mtgmintcard.com";
export const LIST = "/account-order-history";
export const ORDER = "/account-history-info";
export const SALE = "/buylist-account-history-info";
export const CART = "/shopping-cart";

export function text(name) {
  return readFileSync(new URL("./fixtures/" + name, import.meta.url), "utf8");
}

function source(name) {
  return readFileSync(new URL("../" + name, import.meta.url), "utf8");
}

// chosen puts each list on doc at the option its page marks selected, as a
// browser does; happy-dom 21 puts it at the second option instead.
export function chosen(doc) {
  for (const select of doc.querySelectorAll("select")) {
    const option = select.querySelector("option[selected]");
    if (option) select.value = option.value;
  }
  return doc;
}

function parse(html) {
  const window = new Window({ url: SITE });
  return new window.DOMParser().parseFromString(html, "text/html");
}

// The fixture each record of the first page is, by its number; every other
// is order-plain or sale-graded as its path says, renumbered.
export const RECORDS = {
  700001: "order-plain.html",
  700002: "order-coupon.html",
  700003: "sale-pending.html",
  700004: "sale-graded.html",
  700005: "sale-refused.html",
  700007: "order-cut.html",
  700009: "order-pickup.html",
  700010: "order-cancelled.html",
};

// page is a fixture, change(doc) altering it.
export function page(name, change) {
  const doc = parse(text(name));
  if (change) change(doc);
  return doc.body.innerHTML;
}

// record is the page of record id at path, change(doc) altering it.
export function record(path, id, change) {
  const name = RECORDS[id] || (path === SALE ? "sale-graded.html" : "order-plain.html");
  return page(name, (doc) => {
    [...doc.querySelectorAll("dl")].find((dl) => dl.querySelector("dt").textContent === "Sales Record").querySelector("dd").textContent = id;
    if (change) change(doc);
  });
}

// dated sets each record's date on a page of the history to days ago, as
// the history prints it.
export const dated = (days) => (doc) => {
  [...doc.querySelectorAll("table tr")].slice(1).forEach((tr, i) => {
    const d = new Date();
    d.setDate(d.getDate() - days[i]);
    const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()];
    tr.cells[0].textContent = month + " " + String(d.getDate()).padStart(2, "0") + ", " + d.getFullYear();
  });
};

export const PAGES = [page("list-first.html"), page("list-last.html")];

// mount opens path, a purchase unless said. pages are the history's, by its
// page parameter; records the records' pages by path and id, record()
// otherwise; here the page in front, where it is not one of those;
// answer(url), when given, answers instead where it answers at all.
export function mount({ path = ORDER + "?order_id=700001", pages = PAGES, records = {}, here, answer, blockPopups } = {}) {
  const window = new Window({ url: SITE + path });
  const time = clock(window);
  const asked = [];
  function serve(url) {
    const u = new URL(url, SITE);
    if (u.pathname === LIST) {
      return pages[Number(u.searchParams.get("page") || 1) - 1] ?? "<p>No orders</p>";
    }
    const id = u.searchParams.get("order_id");
    return records[u.pathname + "?" + id] ?? record(u.pathname, id);
  }
  window.document.body.innerHTML = here !== undefined ? here : serve(path);
  chosen(window.document);
  window.fetch = (url, options) => {
    asked.push(String(url).replace(SITE, ""));
    const own = answer && answer(String(url), options);
    if (own) return own;
    return Promise.resolve({ ok: true, status: 200, headers: { get: () => null }, text: () => Promise.resolve(serve(String(url))) });
  };
  const saved = [];
  window.URL.createObjectURL = (blob) => {
    saved.push({ blob });
    return "blob:none";
  };
  window.URL.revokeObjectURL = () => {};
  const create = window.document.createElement.bind(window.document);
  window.document.createElement = (name, options) => {
    const element = create(name, options);
    if (String(name).toLowerCase() === "a") {
      element.click = function () {
        saved[saved.length - 1].name = this.download;
      };
    }
    return element;
  };
  const tabs = [];
  window.open = (url) => {
    if (blockPopups) return null;
    const tab = { url, closed: false, posted: [], postMessage: (data, origin) => tab.posted.push({ data, origin }), close: () => (tab.closed = true) };
    tabs.push(tab);
    return tab;
  };
  // The entries whose matches fit the page, as the browser picks them.
  const fits = (match) => new RegExp("^" + match.replace(/[.?+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$").test(SITE + path);
  for (const entry of siteManifest("mtgmintcard").content_scripts.filter((e) => e.matches.some(fits))) {
    for (const script of entry.js) {
      window.eval(source(script));
    }
  }
  if (window.MMCB) window.MMCB.PACE = 0;
  const panel = () => window.document.getElementById("ban-panel");
  const at = (s) => panel() && panel().querySelector(s);
  return {
    window,
    MMCB: window.MMCB,
    asked,
    saved,
    tabs,
    doc: (html) => chosen(new window.DOMParser().parseFromString(html, "text/html")),
    ready: (i = 0) =>
      window.dispatchEvent(new window.MessageEvent("message", { data: { type: "mtgban-handoff-ready" }, origin: "https://mtgban.com", source: tabs[i] })),
    send: () => at(".ban-send").click(),
    csv: () => at(".ban-csv").click(),
    shown: () => panel() !== null,
    heading: () => [...at(".ban-label").childNodes].filter((n) => !n.hidden).map((n) => n.textContent).join(""),
    tip: () => at(".ban-tip").textContent,
    choose: (value) => {
      at(".ban-year").value = value;
    },
    go: () => at(".ban-go").click(),
    busy: () => panel().classList.contains("ban-busy"),
    failed: () => !at(".ban-mark").hidden && at(".ban-mark").classList.contains("ban-failed"),
    escape: () => window.document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape" })),
    file: async (i = 0) => ({ name: saved[i].name, text: await saved[i].blob.text() }),
    done: () => time.until(() => !panel().classList.contains("ban-busy")),
    settle: (ms = 40) => time.settle(ms),
  };
}
