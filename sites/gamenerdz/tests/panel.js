// Stands Game Nerdz's content script up the way the browser does: one window
// at a store page, the manifest's scripts in order, evaluated in that window.
// Pages are served from the fixtures, the catalogue from its fixture by the
// ids asked; everything else that leaves the page is recorded.

import { Window } from "happy-dom";
import { readFileSync } from "fs";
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

// CATALOGUE is the catalogue fixture's products.
export const CATALOGUE = JSON.parse(text("catalogue.json")).products;

// orderBody is fixture n's page, numbered id, change(doc) altering it.
export function orderBody(id = "1000001", change, n = "1000001") {
  const window = new Window();
  const doc = new window.DOMParser().parseFromString(text("order-" + n + ".html"), "text/html");
  doc.querySelector(".page-heading").textContent = "Order #" + id;
  if (change) change(doc);
  return doc.body.innerHTML;
}

// line is the nth line of an order's page.
export const line = (doc, n) => doc.querySelectorAll(".account-content .account-list > .account-listItem")[n];

// mount opens path with body, or the page path names. pages answers a path
// with a page's body; catalogue is the catalogue's products, catalogueFails
// has it answer 503; answer(url), when given, answers instead where it
// answers at all.
export function mount({ path = ORDER + "1000001", body, pages = {}, catalogue = CATALOGUE, catalogueFails, answer, blockPopups } = {}) {
  const window = new Window({ url: SITE + path, settings: { disableJavaScriptFileLoading: true, disableCSSFileLoading: true } });
  const time = clock(window);
  const asked = [];
  function page(url) {
    const u = new URL(url, SITE);
    const at = u.pathname + u.search;
    if (pages[at] !== undefined) return pages[at];
    const id = u.searchParams.get("order_id");
    return id ? orderBody(id) : "<p>Not here</p>";
  }
  window.document.body.innerHTML = body !== undefined ? body : page(path);
  window.fetch = (url) => {
    const s = String(url);
    asked.push(s.replace(SITE, ""));
    const own = answer && answer(s);
    if (own) return own;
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
