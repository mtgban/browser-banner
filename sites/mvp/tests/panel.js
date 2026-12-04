// Stands MVP's content script up the way the browser does: one window at a
// store page, the manifest's scripts in order, evaluated in that window. The
// order list is answered from the fixture; everything else that leaves the
// page is recorded.

import { Window } from "happy-dom";
import { readFileSync } from "fs";
import { clock } from "../../../tests/clock.js";
import { siteManifest } from "../../../tests/manifest.js";

export const SITE = "https://go.mvpsportsandgames.com";

export function text(name) {
  return readFileSync(new URL("./fixtures/" + name, import.meta.url), "utf8");
}

function source(name) {
  return readFileSync(new URL("../" + name, import.meta.url), "utf8");
}

// list is the fixture's orders, newest first, as the list gives them.
export const list = () => JSON.parse(text("list.json")).DataList;

// dated is a list date on the day n days before today, as the panel counts
// days: noon UTC is that same day in the store's time zone.
export function dated(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return "/Date(" + Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12) + ")/";
}

// answers cuts orders into the list's answers, size a page.
export function answers(orders = list(), size = 250) {
  const pages = Math.max(1, Math.ceil(orders.length / size));
  return Array.from({ length: pages }, (_, p) => ({
    DataList: orders.slice(p * size, (p + 1) * size),
    OrginalCount: orders.length,
    PageNumber: p + 1,
    PageSize: size,
    PagesCount: orders.length ? pages : 0,
  }));
}

function json(body, status = 200) {
  return Promise.resolve({ ok: status === 200, status, headers: { get: () => null }, json: () => (body instanceof Error ? Promise.reject(body) : Promise.resolve(body)) });
}

// mount opens path: an order's page from its fixture, or body in its place;
// pages are the list's answers, by page number; answer(url, init), when
// given, answers instead where it answers at all.
export function mount({ path = "/MyOrders", body, pages = answers(), answer, blockPopups } = {}) {
  const window = new Window({ url: SITE + path });
  const time = clock(window);
  const order = /^\/OrderDetails\/([A-Z0-9]+)/.exec(path);
  const page = body !== undefined ? body : order ? text("order-" + order[1] + ".html") : "<h2>My Orders</h2>";
  window.document.write(page);
  const asked = [];
  window.fetch = (url, init = {}) => {
    const sent = init.body ? Object.fromEntries(new URLSearchParams(String(init.body))) : null;
    asked.push({ url: String(url), method: init.method || "GET", body: sent });
    const own = answer && answer(String(url), sent);
    if (own) return own;
    if (String(url) === "/GetOrders" && init.method === "POST") {
      const got = pages[Number(sent.PageNumber) - 1];
      return typeof got === "number" ? json({}, got) : json(got);
    }
    return json({ message: "not found" }, 404);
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
  for (const entry of siteManifest("mvp").content_scripts) {
    for (const script of entry.js) {
      window.eval(source(script));
    }
  }
  window.MVPB.PACE = 0;
  const panel = () => window.document.getElementById("ban-panel");
  const at = (s) => panel() && panel().querySelector(s);
  return {
    window,
    MVPB: window.MVPB,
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
