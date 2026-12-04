// Stands Sell Your Cards' content script up the way the browser does: one
// window at a Sell Your Cards address, the manifest's scripts for that host
// in order, evaluated in that window. The API is served from the fixtures;
// everything else that leaves the page is recorded.

import { Window } from "happy-dom";
import { readFileSync } from "fs";
import { clock } from "../../../tests/clock.js";
import { siteManifest } from "../../../tests/manifest.js";

const SITE = "https://sellyourcards.starcitygames.com";

function source(name) {
  return readFileSync(new URL("../" + name, import.meta.url), "utf8");
}

export function fixture(name) {
  return JSON.parse(readFileSync(new URL("./fixtures/" + name, import.meta.url), "utf8"));
}

// requestOf is a fixture's request, the API's answer for it.
export const requestOf = (id) => fixture("request-" + id + ".json");

const MONTH = (d) => String(d.getMonth() + 1).padStart(2, "0") + "/" + String(d.getDate()).padStart(2, "0") + "/" + d.getFullYear();

// requestsAged is the fixture's list, each request placed ages[i] days ago
// when ages is given.
export function requestsAged(ages) {
  const list = fixture("requests.json");
  if (ages) {
    list.forEach((r, i) => {
      const d = new Date();
      d.setDate(d.getDate() - ages[i]);
      r.request_placed = MONTH(d);
    });
  }
  return list;
}

function json(body, status = 200) {
  return Promise.resolve({ ok: status === 200, status, headers: { get: () => null }, json: () => Promise.resolve(body) });
}

// mount opens path with requests behind the API's list and requests, each
// request's answer by its number: a fixture's by default, a status to refuse
// with. answer(url), when given, answers instead where it answers at all.
export function mount({ path = "/requests", requests = requestsAged(), answers = {}, answer, blockPopups } = {}) {
  const window = new Window({ url: SITE + path });
  const time = clock(window);
  window.document.body.innerHTML = '<div id="app"><h1>My Requests</h1></div>';
  const asked = [];
  window.fetch = (url) => {
    asked.push(String(url));
    const own = answer && answer(String(url));
    if (own) return own;
    if (String(url) === "/api/user/requests") return json(requests);
    const id = /^\/api\/user\/request\/(\d+)$/.exec(String(url));
    if (id) {
      const got = id[1] in answers ? answers[id[1]] : requestOf(id[1]);
      return typeof got === "number" ? json({ message: "refused" }, got) : json(got);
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
  for (const entry of siteManifest("starcitygames").content_scripts.filter((cs) => cs.matches.some((m) => m.startsWith(SITE + "/")))) {
    for (const script of entry.js) {
      window.eval(source(script));
    }
  }
  window.SCGB.PACE = 0;
  const panel = () => window.document.getElementById("ban-panel");
  const at = (s) => panel() && panel().querySelector(s);
  return {
    window,
    SCGB: window.SCGB,
    asked,
    saved,
    tabs,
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
    // visit moves the page to path as the store's own links do, with no load.
    visit: (to) => window.history.pushState({}, "", SITE + to),
    settle: (ms = 40) => time.settle(ms),
  };
}
