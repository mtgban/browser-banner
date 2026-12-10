// Stands Game Nerdz's content script up the way the browser does: one window
// at a store page, the manifest's scripts in order, evaluated in that window.
// Pages are served from the fixtures, the catalogue from its fixture by the
// ids asked; everything else that leaves the page is recorded.

import { Window } from "happy-dom";
import { readFileSync, existsSync } from "fs";
import { clock } from "../../../tests/clock.js";
import { siteManifest } from "../../../tests/manifest.js";

export const SITE = "https://www.gamenerdz.com";
export const STOREPASS = "https://store.storepass.com/saas/search";
export const LIST = "/account.php?action=order_status";
export const ORDER = "/account.php?action=view_order&order_id=";

export function text(name) {
  return readFileSync(new URL("./fixtures/" + name, import.meta.url), "utf8");
}

function source(name) {
  return readFileSync(new URL("../" + name, import.meta.url), "utf8");
}

// CATALOGUE is the catalogue fixture's products, and CART the cart's, as
// the store's cart endpoint answers.
export const CATALOGUE = JSON.parse(text("catalogue.json")).products;
export const CART = JSON.parse(text("cart.json"));

// orderBody is fixture n's page, numbered id, change(doc) altering it.
export function orderBody(id = "1000001", change, n = "1000001") {
  const window = new Window();
  const doc = new window.DOMParser().parseFromString(text("order-" + n + ".html"), "text/html");
  doc.querySelector(".page-heading").textContent = "Order #" + id;
  if (change) change(doc);
  return doc.body.innerHTML;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// printed is a date as the list prints it, "Nov 25th 2026".
export function printed(d) {
  const n = d.getDate();
  const th = n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th";
  return MONTHS[d.getMonth()] + " " + n + th + " " + d.getFullYear();
}

// aged is the date n days ago, as the list prints it.
export function aged(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return printed(d);
}

// listPages is the list fixture's order made count orders, 1000001 down,
// in pages of size: each but the last with BigCommerce's pager, its current
// page marked and a link to the next. ages, when given, dates the orders
// that many days ago. It answers with the pages by their path.
export function listPages({ count = 1, size = 10, ages } = {}) {
  const window = new Window();
  const total = Math.ceil(count / size);
  const pages = {};
  for (let p = 0; p < total; p++) {
    const doc = new window.DOMParser().parseFromString(text("list.html"), "text/html");
    const list = doc.querySelector(".account-list");
    const model = list.querySelector(".account-listItem");
    model.remove();
    for (let i = p * size; i < Math.min(count, (p + 1) * size); i++) {
      const entry = model.cloneNode(true);
      const id = String(1000001 + i);
      const a = entry.querySelector(".account-product-title a");
      a.setAttribute("href", "/account.php?action=view_order&order_id=" + id);
      a.textContent = "Order #" + id;
      if (ages) entry.querySelector(".account-product-detail span").textContent = aged(ages[i]);
      list.appendChild(entry);
    }
    if (total > 1) {
      const items = Array.from({ length: total }, (_, k) =>
        '<li class="pagination-item' + (k === p ? " pagination-item--current" : "") + '"><a class="pagination-link" href="' + LIST + "&page=" + (k + 1) + '">' + (k + 1) + "</a></li>",
      ).join("");
      const next = p < total - 1 ? '<li class="pagination-item pagination-item--next"><a class="pagination-link" href="' + LIST + "&page=" + (p + 2) + '">Next</a></li>' : "";
      doc.querySelector(".pagination-list").innerHTML = items + next;
    }
    pages[p ? LIST + "&page=" + (p + 1) : LIST] = doc.body.innerHTML;
  }
  return pages;
}

// line is the nth line of an order's page.
export const line = (doc, n) => doc.querySelectorAll(".account-content .account-list > .account-listItem")[n];

// mount opens path with body, or the page path names. pages answers a path
// with a page's body; catalogue is the catalogue's products, catalogueFails
// has it answer 503; cart is what the cart endpoint answers; answer(url),
// when given, answers instead where it answers at all.
export function mount({ path = ORDER + "1000001", body, pages = {}, catalogue = CATALOGUE, catalogueFails, cart = CART, answer, blockPopups } = {}) {
  const window = new Window({ url: SITE + path, settings: { disableJavaScriptFileLoading: true, disableCSSFileLoading: true } });
  const time = clock(window);
  const asked = [];
  function page(url) {
    const u = new URL(url, SITE);
    const at = u.pathname + u.search;
    if (pages[at] !== undefined) return pages[at];
    const id = u.searchParams.get("order_id");
    if (id && u.searchParams.get("action") === "print_invoice") {
      return existsSync(new URL("./fixtures/invoice-" + id + ".html", import.meta.url)) ? text("invoice-" + id + ".html") : "<p>Not here</p>";
    }
    return id ? orderBody(id) : "<p>Not here</p>";
  }
  window.document.body.innerHTML = body !== undefined ? body : page(path);
  window.fetch = (url) => {
    const s = String(url);
    asked.push(s.replace(SITE, ""));
    const own = answer && answer(s);
    if (own) return own;
    if (s === "/api/storefront/carts") {
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => null }, json: () => Promise.resolve(cart) });
    }
    if (s.startsWith(STOREPASS + "?")) {
      if (catalogueFails) return Promise.resolve({ ok: false, status: 503, json: () => Promise.reject(new Error("no")) });
      const ids = (new URL(s).searchParams.get("product_ids") || "").split(",");
      const products = catalogue.filter((p) => ids.includes(String(p.product_id)));
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => null }, json: () => Promise.resolve({ count: products.length, products }) });
    }
    return Promise.resolve({ ok: true, status: 200, headers: { get: () => null }, text: () => Promise.resolve(page(s)) });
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
  const host = new URL(SITE + path).pathname;
  for (const entry of siteManifest("gamenerdz").content_scripts) {
    if (!entry.matches.some((m) => new URL(m.replace(/\*$/, "")).pathname === host)) continue;
    for (const script of entry.js) {
      window.eval(source(script));
    }
  }
  if (window.GNB) window.GNB.PACE = 0;
  const panel = () => window.document.getElementById("ban-panel");
  const at = (s) => panel() && panel().querySelector(s);
  return {
    window,
    GNB: window.GNB,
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
    // done waits for a run to end.
    done: () => time.until(() => !panel().classList.contains("ban-busy")),
    settle: (ms = 40) => time.settle(ms),
  };
}
