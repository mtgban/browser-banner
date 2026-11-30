// Stands Journey's End's content script up the way the browser does: one
// window at an account page, the manifest's scripts in order, evaluated in
// that window. The order is a fixture, drawn a page of lines at a time as
// the account app draws it; the catalogue answers from the fixtures'
// products; everything else that leaves the page is recorded.

import { Window } from "happy-dom";
import { readFileSync, readdirSync } from "fs";
import { clock } from "../../../tests/clock.js";
import { siteManifest } from "../../../tests/manifest.js";

const SITE = "https://account.journeysendgames.com";
export const SHOP = "https://journeysendgames.com";
export const STOREFRONT = "https://journey-s-end-cafe.myshopify.com/api/2026-07/graphql.json";
export const ORDER = "/orders/";

export function text(name) {
  return readFileSync(new URL("./fixtures/" + name, import.meta.url), "utf8");
}

function source(name) {
  return readFileSync(new URL("../" + name, import.meta.url), "utf8");
}

// CATALOGUE is every fixture's products, by handle.
export const CATALOGUE = Object.fromEntries(
  readdirSync(new URL("./fixtures/", import.meta.url))
    .filter((name) => name.endsWith(".json") && name !== "cart.json")
    .flatMap((name) => Object.values(JSON.parse(text(name)).data).filter(Boolean))
    .map((p) => [p.handle, p]),
);

// IDS are the list fixture's orders, by the id in their address.
export const IDS = { "9000000000001": "100001", "9000000000002": "100002", "9000000000003": "100003" };

// listBody is the list fixture's body, change(doc) altering it.
export function listBody(change) {
  const window = new Window({ url: SITE + "/orders" });
  const doc = new window.DOMParser().parseFromString(text("list.html"), "text/html");
  if (change) change(doc);
  return doc.body.innerHTML;
}

// dated is change(doc) giving fixture n's date line the text given.
export const dated = (line) => (doc) => {
  doc.querySelector("h1 + span").textContent = line;
};

// orderBody is fixture n's body, change(doc) altering it.
export function orderBody(n = "100003", change) {
  const window = new Window({ url: SITE + ORDER + n });
  const doc = new window.DOMParser().parseFromString(text("order-" + n + ".html"), "text/html");
  if (change) change(doc);
  return doc.body.innerHTML;
}

// mount opens path with body drawn in the app's own element. page is how
// many lines the app draws at first and at each "Show more", 0 for all at
// once; grow false has the button draw nothing. catalogue answers by
// handle, products(handles) instead when given; catalogueFails has it
// answer 503. Moved to another address as its links move it, the app draws
// draw(path), 300 ms later: the list on /orders, a fixture on an order,
// orders[n] changing fixture n; listed is how many orders the list shows
// before each "Load more", 0 for all.
export function mount({ site = SITE, path = ORDER + "1", body, page = 15, grow = true, catalogue = CATALOGUE, products, catalogueFails, blockPopups, orders = {}, listed = 0, draw, cart = JSON.parse(text("cart.json")) } = {}) {
  const window = new Window({ url: site + path });
  const time = clock(window);
  const asked = [];
  const doc = window.document;
  const app = doc.createElement("div");
  app.id = "app";
  doc.body.appendChild(app);
  const drawing = draw || ((at) => {
    if (/^\/orders\/?$/.test(at)) return listBody();
    const id = /^\/orders\/(\d+)$/.exec(at);
    if (!id) return "<h1>Profile</h1>";
    const n = IDS[id[1]] || "100003";
    return orderBody(n, orders[n]);
  });
  let items = null;

  // The subtotal's items are the copies drawn so far, as the app counts them.
  function recount() {
    const head = [...app.querySelectorAll('[role="rowheader"]')].find((h) => /^Subtotal/.test(h.textContent.trim()));
    if (!head || !items) return;
    const copies = [...items.querySelectorAll('[role="row"]')].reduce((n, r) => n + Number((/Quantity\s*(\d+)/.exec(r.textContent) || [0, 0])[1]), 0);
    head.textContent = "Subtotal · " + copies + " items";
  }

  // The app draws page lines, then page more for each press of its button,
  // which goes once every line is drawn; the list, listed orders a press.
  function show(html) {
    app.innerHTML = html;
    items = app.querySelector('[role="table"]');
    const hidden = page && items ? [...items.querySelectorAll('[role="row"]')].slice(page) : [];
    hidden.forEach((row) => row.remove());
    if (hidden.length) {
      const more = doc.createElement("button");
      more.textContent = "Show more";
      more.addEventListener("click", () => {
        if (!grow) return;
        window.setTimeout(() => {
          hidden.splice(0, page).forEach((row) => items.appendChild(row));
          if (!hidden.length) more.remove();
          recount();
        }, 300);
      });
      items.after(more);
    }
    recount();
    const cards = listed ? [...app.querySelectorAll("div")].filter((d) => d.querySelector('a[href^="/orders/"]')).slice(listed) : [];
    cards.forEach((card) => card.remove());
    if (cards.length) {
      const more = doc.createElement("button");
      more.textContent = "Load more";
      more.addEventListener("click", () => {
        window.setTimeout(() => {
          cards.splice(0, listed).forEach((card) => app.insertBefore(card, more));
          if (!cards.length) more.remove();
        }, 300);
      });
      app.appendChild(more);
    }
  }
  show(body !== undefined ? body : drawing(path));
  const moves = [];
  window.addEventListener("popstate", () => {
    const at = window.location.pathname;
    moves.push(at);
    window.setTimeout(() => show(drawing(at)), 300);
  });

  window.fetch = (url, options = {}) => {
    asked.push(String(url).replace(site, ""));
    if (String(url) === "/cart.js") {
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => null }, json: () => Promise.resolve(typeof cart === "function" ? cart() : cart) });
    }
    if (String(url) === STOREFRONT) {
      if (catalogueFails) return Promise.resolve({ ok: false, status: 503, json: () => Promise.reject(new SyntaxError("Unexpected token '<'")) });
      const handles = [...JSON.parse(options.body).query.matchAll(/(p\d+): product\(handle: ("[^"]*")\)/g)].map((m) => [m[1], JSON.parse(m[2])]);
      const data = Object.fromEntries(handles.map(([key, h]) => [key, products ? products(h) : catalogue[h] || null]));
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ data }) });
    }
    return Promise.resolve({ ok: false, status: 404, headers: { get: () => null }, text: () => Promise.resolve("") });
  };
  const saved = [];
  window.URL.createObjectURL = (blob) => {
    saved.push({ blob });
    return "blob:none";
  };
  window.URL.revokeObjectURL = () => {};
  const create = doc.createElement.bind(doc);
  doc.createElement = (name, opts) => {
    const element = create(name, opts);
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
  const fits = (match) => new RegExp("^" + match.replace(/[.?+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$").test(site + path);
  for (const entry of siteManifest("journeysend").content_scripts.filter((e) => e.matches.some(fits))) {
    for (const script of entry.js) {
      window.eval(source(script));
    }
  }
  const panel = () => doc.getElementById("ban-panel");
  const at = (s) => panel() && panel().querySelector(s);
  return {
    window,
    JEB: window.JEB,
    asked,
    saved,
    tabs,
    doc: (html) => new window.DOMParser().parseFromString(html, "text/html"),
    moves,
    lines: () => items.querySelectorAll('[role="row"]').length,
    go: (to) => window.history.pushState({}, "", SITE + to),
    choose: (value) => {
      at(".ban-year").value = value;
    },
    download: () => at(".ban-go").click(),
    ready: (i = 0) =>
      window.dispatchEvent(new window.MessageEvent("message", { data: { type: "mtgban-handoff-ready" }, origin: "https://mtgban.com", source: tabs[i] })),
    send: () => at(".ban-send").click(),
    csv: () => at(".ban-csv").click(),
    shown: () => panel() !== null,
    heading: () => [...at(".ban-label").childNodes].filter((n) => !n.hidden).map((n) => n.textContent).join(""),
    tip: () => at(".ban-tip").textContent,
    busy: () => panel().classList.contains("ban-busy"),
    failed: () => !at(".ban-mark").hidden && at(".ban-mark").classList.contains("ban-failed"),
    escape: () => doc.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape" })),
    file: async (i = 0) => ({ name: saved[i].name, text: await saved[i].blob.text() }),
    done: () => time.until(() => !panel().classList.contains("ban-busy")),
    settle: (ms = 40) => time.settle(ms),
  };
}
