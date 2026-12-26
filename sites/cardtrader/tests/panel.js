// Stands CardTrader's content script up the way the browser does: one
// window on the orders, the manifest's scripts in order, evaluated in that
// window, those of the manifest's entries that match the page. The Done tab
// is served from list.json, fifty or PER_PAGE orders a page and filtered by
// its one bound as CardTrader does; an order from order.json under any id;
// the API page with TOKEN; the API's export of an expansion with the
// blueprints order.json and inventory.json hold of it, each with
// scryfallOf(id); the account's products and the expansions from
// inventory.json and expansions.json; and the cart page with cart.json as
// its app's props. Everything that leaves the page is recorded.

import { Window } from "happy-dom";
import { readFileSync } from "fs";
import { clock } from "../../../tests/clock.js";
import { siteManifest } from "../../../tests/manifest.js";

const SITE = "https://www.cardtrader.com";
export const DONE = "/en-EU/orders/buyer_done";
export const DOCS = "/en-EU/docs/api/full/reference";
export const ITEMS = "/en-EU/users/tester";
export const CART = "/en-EU/cart/edit";
export const TOKEN = "test-token";
// KEPT_TOKEN is TOKEN as it is kept for the account the pages' menu names.
export const KEPT_TOKEN = { account: "tester", token: TOKEN };
export const MENU = '<div class="dropdown-menu"><a class="dropdown-item" href="/en-EU/users/tester">My items</a></div>';
export const scryfallOf = (id) => "00000000-0000-4000-8000-" + String(id).padStart(12, "0");
export const tcgOf = (id) => 700000 + id;

export function fixture(name) {
  return JSON.parse(readFileSync(new URL("./fixtures/" + name, import.meta.url), "utf8"));
}

function source(name) {
  return readFileSync(new URL("../" + name, import.meta.url), "utf8");
}

// mount opens path. orders are the Done tab's, newest first; count is what
// the tab says it holds, the orders in range by default; order(id), when
// given, is what an order answers with; menu is the account menu of a page
// whose fixture has none; answer(url), when given, answers
// instead where it answers at all; perPage is CTB.PER_PAGE; token is what the
// API page shows and accepts, docsMenu its account menu; ids and tcg the Scryfall and TCGplayer ids of
// each blueprint, by id, where the export names them, stored what
// localStorage holds at load, apiDelay how long the API takes to answer, and
// apiStatus(expansion) what it answers with where the token is accepted;
// products and expansions are what the API lists of the account's, and
// listStatus(path) what it answers those with; exported(expansion), when
// given, is what the API answers for an expansion; cart is the cart page's
// props, or a string for the page itself.
export function mount({ cart = fixture("cart.json"), path = DONE, orders = fixture("list.json").orders, count, order, answer, perPage = 50, blockPopups, html, menu = MENU, docsMenu = "", token = TOKEN, ids = scryfallOf, tcg = tcgOf, stored = {}, apiDelay = 50, apiStatus = () => 200, products = fixture("inventory.json"), expansions = fixture("expansions.json"), listStatus = () => 200, exported } = {}) {
  const window = new Window({ url: SITE + path });
  const time = clock(window);
  const asked = [];
  const page = path.includes("/users/") ? "items.html" : path.includes("/cart/") ? null : "orders.html";
  window.document.body.innerHTML = html !== undefined ? html : page ? readFileSync(new URL("./fixtures/" + page, import.meta.url), "utf8") : "";
  if (page !== "items.html") window.document.body.insertAdjacentHTML("beforeend", menu);
  for (const [key, value] of Object.entries(stored)) window.localStorage.setItem(key, JSON.stringify(value));
  const json = (body, status = 200) => Promise.resolve({ ok: status < 400, status, headers: { get: () => null }, json: () => Promise.resolve(body), text: () => Promise.resolve(typeof body === "string" ? body : JSON.stringify(body)) });
  const api = [];
  window.fetch = (url, init = {}) => {
    const u = new URL(String(url), SITE);
    const auth = init.headers && init.headers.Authorization;
    if (u.host === "api.cardtrader.com") {
      api.push({ path: u.pathname, expansion: u.searchParams.get("expansion_id"), auth, at: window.Date.now() });
      const later = (answer) => new Promise((done) => window.setTimeout(() => done(answer()), apiDelay));
      if (auth !== "Bearer " + token) return later(() => json({ error: "unauthorized" }, 401));
      const lists = { "/api/v2/products/export": products, "/api/v2/expansions": expansions };
      if (u.pathname in lists) {
        const status = listStatus(u.pathname);
        return later(() => json(status === 200 ? lists[u.pathname] : {}, status));
      }
      const expansion = Number(u.searchParams.get("expansion_id"));
      if (apiStatus(expansion) !== 200) return later(() => json({}, apiStatus(expansion)));
      if (exported) return later(() => json(exported(expansion)));
      const held = new Map();
      for (const b of fixture("order.json").order_items.map((i) => i.blueprint)) {
        if (b.expansion.id === expansion) held.set(b.id, b.name);
      }
      for (const p of products) {
        if (p.expansion.id === expansion) held.set(p.blueprint_id, p.name_en);
      }
      const set = expansions.find((e) => e.id === expansion);
      for (const i of typeof cart === "string" ? [] : cart.subcarts.flatMap((s) => s.cart_items)) {
        if (set && i.expansion_translated_name === set.name) held.set(i.blueprint_id, i.translated_name);
      }
      return later(() => json([...held].map(([id, name]) => ({ id, name, expansion_id: expansion, scryfall_id: ids(id) || null, tcg_player_id: tcg(id) || null }))));
    }
    asked.push({ path: u.pathname + u.search, accept: init.headers && init.headers.Accept, credentials: init.credentials, auth, at: window.Date.now() });
    const own = answer && answer(u.pathname + u.search);
    if (own) return own;
    if (u.pathname === CART) {
      const props = typeof cart === "string" ? cart : '<div data-react-class="EditCartApp" data-react-props="' + JSON.stringify(cart).replace(/&/g, "&amp;").replace(/"/g, "&quot;") + '"></div>';
      return json(props);
    }
    if (u.pathname === DOCS) {
      return json(docsMenu + '<p>Or just copy it from below.</p><textarea name="token" id="token" readonly>' + (token || "") + "\n</textarea>");
    }
    if (u.pathname === DONE + ".json") {
      const since = u.searchParams.get("filter[created_at_date_gteq]");
      const page = Number(u.searchParams.get("page") || 1);
      const kept = orders.filter((o) => !since || o.created_at.slice(0, 10) >= since);
      return json({ order: null, orders: kept.slice((page - 1) * perPage, page * perPage), order_counts: { buyer_done: count ?? kept.length } });
    }
    const one = /^\/en-EU\/orders\/(\d+)\.json$/.exec(u.pathname);
    if (one) {
      const body = order ? order(one[1]) : { ...fixture("order.json"), id: Number(one[1]) };
      return body instanceof Promise ? body : json(body);
    }
    return json({}, 404);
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
  const matches = (pattern) => new RegExp("^" + pattern.split("*").map((part) => part.replace(/[.?+^$()|[\]\\{}]/g, "\\$&")).join(".*") + "$").test(SITE + path);
  for (const entry of siteManifest("cardtrader").content_scripts.filter((e) => e.matches.some(matches))) {
    for (const script of entry.js) {
      window.eval(source(script));
    }
  }
  window.CTB.PACE = 100;
  window.CTB.API_GAP = 10;
  window.CTB.PER_PAGE = perPage;
  const panel = () => window.document.getElementById("ban-panel");
  const at = (s) => panel() && panel().querySelector(s);
  return {
    window,
    CTB: window.CTB,
    asked,
    api,
    stored: (key) => JSON.parse(window.localStorage.getItem(key)),
    saved,
    tabs,
    ready: (i = 0) =>
      window.dispatchEvent(new window.MessageEvent("message", { data: { type: "mtgban-handoff-ready" }, origin: "https://mtgban.com", source: tabs[i] })),
    send: () => at(".ban-send").click(),
    csv: () => at(".ban-csv").click(),
    history: () => at(".ban-history").click(),
    button: (s) => at(s),
    shown: () => panel() !== null,
    heading: () => [...at(".ban-label").childNodes].filter((n) => !n.hidden).map((n) => n.textContent).join(""),
    tip: () => at(".ban-tip").textContent,
    choose: (value) => {
      at(".ban-year").value = value;
    },
    busy: () => panel().classList.contains("ban-busy"),
    failed: () => !at(".ban-mark").hidden && at(".ban-mark").classList.contains("ban-failed"),
    escape: () => window.document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape" })),
    visit: (to) => window.history.pushState({}, "", SITE + to),
    file: async (i = 0) => ({ name: saved[i].name, text: await saved[i].blob.text() }),
    done: () => time.until(() => !panel().classList.contains("ban-busy")),
    settle: (ms = 600) => time.settle(ms),
  };
}
