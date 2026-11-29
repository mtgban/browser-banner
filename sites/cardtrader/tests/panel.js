// Stands CardTrader's content script up the way the browser does: one
// window on the orders, the manifest's scripts in order, evaluated in that
// window. The Done tab is served from list.json, fifty or PER_PAGE orders a
// page and filtered by its one bound as CardTrader does; an order from
// order.json under any id. Everything that leaves the page is recorded.

import { Window } from "happy-dom";
import { readFileSync } from "fs";
import { clock } from "../../../tests/clock.js";
import { siteManifest } from "../../../tests/manifest.js";

const SITE = "https://www.cardtrader.com";
export const DONE = "/en-EU/orders/buyer_done";

export function fixture(name) {
  return JSON.parse(readFileSync(new URL("./fixtures/" + name, import.meta.url), "utf8"));
}

function source(name) {
  return readFileSync(new URL("../" + name, import.meta.url), "utf8");
}

// mount opens path. orders are the Done tab's, newest first; count is what
// the tab says it holds, the orders in range by default; order(id), when
// given, is what an order answers with; answer(url), when given, answers
// instead where it answers at all; perPage is CTB.PER_PAGE.
export function mount({ path = DONE, orders = fixture("list.json").orders, count, order, answer, perPage = 50, blockPopups, html } = {}) {
  const window = new Window({ url: SITE + path });
  const time = clock(window);
  const asked = [];
  window.document.body.innerHTML = html !== undefined ? html : readFileSync(new URL("./fixtures/orders.html", import.meta.url), "utf8");
  const json = (body, status = 200) => Promise.resolve({ ok: status < 400, status, headers: { get: () => null }, json: () => Promise.resolve(body) });
  window.fetch = (url, init = {}) => {
    const u = new URL(String(url), SITE);
    asked.push({ path: u.pathname + u.search, accept: init.headers && init.headers.Accept, credentials: init.credentials, at: window.Date.now() });
    const own = answer && answer(u.pathname + u.search);
    if (own) return own;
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
  for (const entry of siteManifest("cardtrader").content_scripts) {
    for (const script of entry.js) {
      window.eval(source(script));
    }
  }
  window.CTB.PACE = 100;
  window.CTB.PER_PAGE = perPage;
  const panel = () => window.document.getElementById("ban-panel");
  const at = (s) => panel() && panel().querySelector(s);
  return {
    window,
    CTB: window.CTB,
    asked,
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
