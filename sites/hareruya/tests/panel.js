// Stands Hareruya's content script up the way the browser does: one window
// at an order page, the manifest's scripts in order, evaluated in that
// window. The list and the orders are served from the fixtures, the rate
// from rate; everything else that leaves the page is recorded.

import { Window } from "happy-dom";
import { readFileSync } from "fs";
import { clock } from "../../../tests/clock.js";
import { siteManifest } from "../../../tests/manifest.js";

const SITE = "https://www.hareruyamtg.com";
export const LIST = "/en/mypage/shopping_history";
export const ORDER = "/en/mypage/shopping_history/detail/";
export const FEED = "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json";

export function text(name) {
  return readFileSync(new URL("./fixtures/" + name, import.meta.url), "utf8");
}

function source(name) {
  return readFileSync(new URL("../" + name, import.meta.url), "utf8");
}

const number = (id) => String(Number(id) + 8000000).padStart(8, "0");

// orderPage is the fixture's order as order id of the list: its number the
// list's, change(doc) altering it further, canceled where the list says so.
export function orderPage(id = "1000001", change) {
  const window = new Window({ url: SITE + ORDER + id });
  const doc = new window.DOMParser().parseFromString(text("order-1000001.html"), "text/html");
  doc.querySelector(".order_id_").textContent = number(id);
  if (["1000007", "1000009"].includes(String(id))) {
    doc.querySelector(".processimage_ img").setAttribute("src", "/en/assets/img/sys_en/shopping_status_3.gif");
  }
  if (change) change(doc);
  return doc.body.innerHTML;
}

function aged(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return String(d.getMonth() + 1).padStart(2, "0") + "/" + String(d.getDate()).padStart(2, "0") + "/" + d.getFullYear();
}

// listPages cuts the fixture's ten orders into pages of size, each saying
// the list holds ten; ages, when given, dates the orders that many days ago.
export function listPages(size = 10, ages) {
  const window = new Window({ url: SITE + LIST });
  const total = Math.ceil(10 / size);
  return Array.from({ length: total }, (_, p) => {
    const doc = new window.DOMParser().parseFromString(text("list.html"), "text/html");
    const entries = [...doc.querySelectorAll("li.ec-orderHistory__list__item")].filter((e) => !e.classList.contains("ec-orderHistory__list__item--th"));
    entries.forEach((entry, i) => {
      if (ages) entry.querySelector(".ec-orderHistory__list__item__date .ec-orderHistory__list__item__content__rightSideInSp").textContent = aged(ages[i]);
      if (Math.floor(i / size) !== p) entry.remove();
    });
    return doc.body.innerHTML;
  });
}

// pastLast is the list as Hareruya answers a page after its last: the list,
// its count, and no order.
export function pastLast() {
  const window = new Window({ url: SITE + LIST });
  const doc = new window.DOMParser().parseFromString(text("list.html"), "text/html");
  doc.querySelectorAll("li.ec-orderHistory__list__item:not(.ec-orderHistory__list__item--th)").forEach((e) => e.remove());
  return doc.body.innerHTML;
}

// mount opens path. pages are the list's, by its page parameter; orders the
// order pages by id, the fixture's order otherwise; rate the feed's quote,
// null for a feed that fails; answer(url, options), when given, answers
// instead where it answers at all.
export function mount({ path = LIST, pages = listPages(), orders = {}, rate = 156.25, answer, blockPopups, here } = {}) {
  const window = new Window({ url: SITE + path });
  const time = clock(window);
  const asked = [];
  function page(url) {
    const u = new URL(url, SITE);
    if (u.pathname === LIST) {
      return pages[Number(u.searchParams.get("page") || 1) - 1] ?? pastLast();
    }
    const id = u.pathname.slice(ORDER.length);
    return orders[id] || orderPage(id);
  }
  window.document.body.innerHTML = here !== undefined ? here : page(path);
  window.fetch = (url, options) => {
    asked.push(String(url).replace(SITE, ""));
    const own = answer && answer(String(url), options);
    if (own) return own;
    if (String(url) === FEED) {
      if (rate === null) return Promise.resolve({ ok: false, status: 503, json: () => Promise.reject(new Error("no")) });
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ date: "2026-11-28", usd: { eur: 0.95, jpy: rate } }) });
    }
    return Promise.resolve({ ok: true, status: 200, headers: { get: () => null }, text: () => Promise.resolve(page(String(url))) });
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
  for (const entry of siteManifest("hareruya").content_scripts) {
    for (const script of entry.js) {
      window.eval(source(script));
    }
  }
  window.HAB.PACE = 0;
  const panel = () => window.document.getElementById("ban-panel");
  const at = (s) => panel() && panel().querySelector(s);
  return {
    window,
    HAB: window.HAB,
    asked,
    saved,
    tabs,
    doc: (html) => new window.DOMParser().parseFromString(html, "text/html"),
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
