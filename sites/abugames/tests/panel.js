// Stands ABU's content script up the way the browser does: one window at a
// list's page, the manifest's scripts in order, evaluated in that window.
// The list is the fixtures' orders, drawn fifteen a page as the account app
// draws them, a press of its buttons drawing another page a moment later.
// drawn false leaves the list undrawn.

import { Window } from "happy-dom";
import { readFileSync } from "fs";
import { clock } from "../../../tests/clock.js";
import { siteManifest } from "../../../tests/manifest.js";

export const SITE = "https://abugames.com";
export const PATHS = { orders: "/account/orders/list", buylist: "/account/buylistorders/list" };

const COLUMNS = {
  orders: ["order #", "order placed", "order status", "total", "ship to", "points"],
  buylist: ["buylist order #", "buylist placed", "buylist status", "total", "payment type", "details"],
};
const FIXTURES = { orders: ["orders-1.html", "orders-8.html"], buylist: ["buylist-1.html", "buylist-15.html"] };

export function text(name) {
  return readFileSync(new URL("./fixtures/" + name, import.meta.url), "utf8");
}

function source(name) {
  return readFileSync(new URL("../" + name, import.meta.url), "utf8");
}

// listed is the fixtures' orders of kind, newest first, each its cells.
export function listed(kind) {
  const window = new Window();
  return FIXTURES[kind].flatMap((name) => {
    const doc = new window.DOMParser().parseFromString(text(name), "text/html");
    return [...doc.querySelectorAll("tbody tr")].map((tr) => [...tr.children].map((td) => td.textContent));
  });
}

// dated is a placed time on the day n days before today.
export function dated(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") + " 12:00:00";
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");

// mount opens kind's list at page start. rows are its orders, each its
// cells; count is what the list says it holds, or count(page); per how
// many a page. A press
// draws its page after delay ms, or never where stuck; after leave presses
// the app goes to its error page instead. A press or, where blank is
// "start", the page in front first shows its pager over the blank rows of
// part(n), and its orders blankFor ms later.
export function mount({ kind = "orders", path = PATHS[kind], rows = listed(kind), count = rows.length, per = 15, start = 1, delay = 300, stuck = false, leave = Infinity, header = COLUMNS[kind], drawn = true, blank = false, part = () => 0, blankFor = 300 } = {}) {
  const window = new Window({ url: SITE + path });
  const time = clock(window);
  const doc = window.document;
  const app = doc.createElement("div");
  doc.body.appendChild(app);
  const pages = Math.max(1, Math.ceil(rows.length / per));
  const presses = [];

  function pager(n) {
    const bar = doc.createElement("div");
    bar.className = "btn-group";
    bar.appendChild(doc.createElement("input"));
    const labels = [...(n > 1 ? ["PREVIOUS"] : []), ...Array.from({ length: pages }, (_, i) => String(i + 1)), ...(n < pages ? ["NEXT"] : [])];
    for (const label of labels) {
      const b = doc.createElement("button");
      b.textContent = label;
      b.disabled = label === String(n);
      b.addEventListener("click", () => press(label === "NEXT" ? n + 1 : label === "PREVIOUS" ? n - 1 : Number(label)));
      bar.appendChild(b);
    }
    return bar;
  }

  function draw(n, held) {
    const on = rows.slice((n - 1) * per, n * per).slice(0, held);
    app.innerHTML =
      '<section><h5 class="orderAmount">' + (typeof count === "function" ? count(n) : count) + " orders</h5><div class=\"top\"></div>" +
      on.map((cells) => '<div class="panel panel-default"><table class="table borderless"><thead><tr>' + header.map((h) => "<td>" + esc(h) + "</td>").join("") +
        "</tr></thead><tbody><tr>" + cells.map((c) => "<td>" + esc(c) + "</td>").join("") + "</tr></tbody></table></div>").join("") +
      '<div class="bottom"></div></section>';
    app.querySelector(".top").appendChild(pager(n));
    app.querySelector(".bottom").appendChild(pager(n));
  }

  function press(n) {
    presses.push(n);
    if (stuck) return;
    window.setTimeout(() => {
      if (presses.length > leave) {
        window.history.pushState({}, "", SITE + "/error");
        app.innerHTML = "<p>We are experiencing technical errors, please be patient and come back later.</p>";
        return;
      }
      show(n, blank);
    }, delay);
  }

  function show(n, slowly) {
    if (slowly) {
      draw(n, part(n));
      window.setTimeout(() => draw(n), blankFor);
    } else {
      draw(n);
    }
  }

  if (drawn && /\/list\/?$/.test(path)) show(start, blank === "start");
  const asked = [];
  window.fetch = (url) => {
    asked.push(String(url));
    return Promise.resolve({ ok: false, status: 404, headers: { get: () => null }, text: () => Promise.resolve("") });
  };
  const saved = [];
  window.URL.createObjectURL = (blob) => {
    saved.push({ blob });
    return "blob:none";
  };
  window.URL.revokeObjectURL = () => {};
  const create = doc.createElement.bind(doc);
  doc.createElement = (name, options) => {
    const element = create(name, options);
    if (String(name).toLowerCase() === "a") {
      element.click = function () {
        saved[saved.length - 1].name = this.download;
      };
    }
    return element;
  };
  for (const entry of siteManifest("abugames").content_scripts) {
    for (const script of entry.js) {
      window.eval(source(script));
    }
  }
  window.ABUB.PACE = 0;
  const panel = () => doc.getElementById("ban-panel");
  const at = (s) => panel() && panel().querySelector(s);
  return {
    window,
    ABUB: window.ABUB,
    asked,
    saved,
    presses,
    doc: (html) => new window.DOMParser().parseFromString(html, "text/html"),
    go: (to) => window.history.pushState({}, "", SITE + to),
    shown: () => panel() !== null,
    heading: () => [...at(".ban-label").childNodes].filter((n) => !n.hidden).map((n) => n.textContent).join(""),
    tip: () => at(".ban-tip").textContent,
    choose: (value) => {
      at(".ban-year").value = value;
    },
    download: () => at(".ban-go").click(),
    busy: () => panel().classList.contains("ban-busy"),
    failed: () => !at(".ban-mark").hidden && at(".ban-mark").classList.contains("ban-failed"),
    escape: () => doc.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape" })),
    file: async (i = 0) => ({ name: saved[i].name, text: await saved[i].blob.text() }),
    done: () => time.until(() => !!panel() && !panel().classList.contains("ban-busy")),
    settle: (ms = 40) => time.settle(ms),
  };
}
