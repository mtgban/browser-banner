// Stands 401 Games' content script up the way the browser does: one window
// at a store page, the manifest's scripts in order, evaluated in that window.
// On the account page the orders are drawn as the account page draws them,
// from the list's first page. The list's pages, the products, the cart and
// the exchange rate are served from the fixtures; everything else that
// leaves the page is recorded.

import { Window } from "happy-dom";
import { readFileSync } from "fs";
import { clock } from "../../../tests/clock.js";
import { siteManifest } from "../../../tests/manifest.js";

export const SITE = "https://store.401games.ca";
export const FEED = "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json";
export const LIST = "/account?view=flits_order_template&page=";

export function text(name) {
  return readFileSync(new URL("./fixtures/" + name, import.meta.url), "utf8");
}

function source(name) {
  return readFileSync(new URL("../" + name, import.meta.url), "utf8");
}

export const ORDERS = text("orders-1.html");
export const PRODUCTS = JSON.parse(text("products.json"));
export const CART = JSON.parse(text("cart.json"));
export const EMPTY = '<div class="flits-desktop-content">\n<div class="flits-order-list">\n</div>\n</div>\n';

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// aged is the date n days ago, as the list prints it.
export function aged(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return MONTHS[d.getMonth()] + " " + d.getDate() + " " + d.getFullYear();
}

// listPages is the fixture's order made count orders, 401-1000001 down, in
// pages of size, then an empty page. ages, when given, dates each order that
// many days ago; change(card, i) alters the ith.
export function listPages({ count = 1, size = 10, ages, change } = {}) {
  const window = new Window();
  const pages = [];
  for (let p = 0; p * size < count; p++) {
    const doc = new window.DOMParser().parseFromString(ORDERS, "text/html");
    const box = doc.querySelector(".flits-order-list");
    const model = box.querySelector(".flits-order-card");
    model.remove();
    for (let i = p * size; i < Math.min(count, (p + 1) * size); i++) {
      const card = model.cloneNode(true);
      card.querySelector(".flits-order-number").textContent = "401-" + (1000001 + i);
      if (ages) card.querySelector(".flits-order-date").textContent = aged(ages[i]);
      if (change) change(card, i);
      box.appendChild(card);
    }
    pages.push(doc.body.innerHTML);
  }
  return [...pages, EMPTY];
}

function answer(status, body, url) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    url,
    headers: { get: () => null },
    text: () => Promise.resolve(typeof body === "string" ? body : JSON.stringify(body)),
    json: () => (typeof body === "string" ? Promise.reject(new SyntaxError("not JSON")) : Promise.resolve(body)),
  });
}

// mount opens path. pages are the order list's pages in order, a page past
// them empty; products the products by handle, one missing a 404; cart what
// the cart endpoint answers; rate Canadian dollars per US dollar, or null for
// a feed that fails. On the account page drawn is the list page whose orders
// the page shows. answer(url), when given, answers instead where it answers.
export function mount({ path = "/account", pages = [ORDERS, EMPTY], products = PRODUCTS, cart = CART, rate = 1.4, drawn = pages[0], answer: own, blockPopups } = {}) {
  const window = new Window({ url: SITE + path, settings: { disableJavaScriptFileLoading: true, disableCSSFileLoading: true } });
  const time = clock(window);
  const asked = [];
  if (/^\/account\/?$/.test(path)) {
    const doc = new window.DOMParser().parseFromString(drawn || EMPTY, "text/html");
    window.document.body.innerHTML = '<div id="flits_tab_order">' + doc.querySelector(".flits-order-list").outerHTML + "</div>";
  }
  window.fetch = (url) => {
    const s = String(url);
    asked.push(s.replace(SITE, ""));
    const mine = own && own(s);
    if (mine) return mine;
    if (s === FEED) {
      return rate === null ? answer(503, "", s) : answer(200, { date: "2026-12-09", usd: { cad: rate } }, s);
    }
    const u = new URL(s, SITE);
    if (u.pathname === "/account" && u.searchParams.get("view") === "flits_order_template") {
      const n = Number(u.searchParams.get("page"));
      return answer(200, pages[n - 1] || EMPTY, SITE + s);
    }
    const product = /^\/products\/([a-z0-9-]+)\.js$/.exec(u.pathname);
    if (product) {
      return products[product[1]] ? answer(200, products[product[1]], SITE + s) : answer(404, "", SITE + s);
    }
    if (u.pathname === "/cart.js") {
      return answer(200, cart, SITE + s);
    }
    return answer(404, "", SITE + s);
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
  // mtgban's handoff tab: what was opened, and what was posted to it.
  const tabs = [];
  window.open = (url) => {
    if (blockPopups) return null;
    const tab = { url, closed: false, posted: [], postMessage: (data, origin) => tab.posted.push({ data, origin }), close: () => (tab.closed = true) };
    tabs.push(tab);
    return tab;
  };
  for (const entry of siteManifest("games401").content_scripts) {
    for (const script of entry.js) {
      window.eval(source(script));
    }
  }
  window.G4B.PACE = 0;
  const panel = () => window.document.getElementById("ban-panel");
  const at = (s) => panel() && panel().querySelector(s);
  const card = (i = 0) => window.document.querySelectorAll("#flits_tab_order .flits-order-card")[i];
  return {
    window,
    G4B: window.G4B,
    asked,
    saved,
    tabs,
    doc: (html) => new window.DOMParser().parseFromString(html, "text/html"),
    ready: (i = 0) =>
      window.dispatchEvent(new window.MessageEvent("message", { data: { type: "mtgban-handoff-ready" }, origin: "https://mtgban.com", source: tabs[i] })),
    send: () => at(".ban-send").click(),
    csv: () => at(".ban-csv").click(),
    orderButtons: (i = 0) => [...card(i).querySelectorAll(".ban-order")].map((b) => b.textContent),
    orderSend: (i = 0) => card(i).querySelector(".ban-order-send").click(),
    orderCSV: (i = 0) => card(i).querySelector(".ban-order-csv").click(),
    draw: (html) => {
      const doc = new window.DOMParser().parseFromString(html, "text/html");
      window.document.getElementById("flits_tab_order").innerHTML = doc.querySelector(".flits-order-list").outerHTML;
    },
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
