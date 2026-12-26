// Stands ManaPool's cart up as far as BANner meets it: the page from the
// fixture, the stored cart in localStorage, and ManaPool's own behaviour
// around them, which the extension drives and does not own:
//
// - a quantity list opens soon after ArrowDown, "remove" highlighted, named
//   by its button's aria-controls, and Enter takes the item out of the stored
//   cart at once and off the page, its list with it, a moment later (or, with
//   listLinger, the list later still); with empties, the item loses its text
//   as it goes, and takes names listings that leave the cart with it;
// - with select, each quantity list is the browser's own select instead, its
//   options with no value of their own, and picking "remove" takes the item
//   out the same way;
// - a write to the stored cart announced by a storage event is synced: new
//   listings come back under their seller, unless marked sold out.

import { Window } from "happy-dom";
import { readFileSync } from "fs";
import { clock } from "../../../tests/clock.js";
import { siteManifest } from "../../../tests/manifest.js";
import { text } from "./panel.js";

const SITE = "https://manapool.com";

export function mountCart({ path = "/cart", refuse = [], noRemove = [], soldOut = [], stash, noSync = false, answer = 2, linger = 80, listLinger = linger, empties = false, takes = [], select = false } = {}) {
  const window = new Window({ url: SITE + path });
  const time = clock(window);
  window.document.body.innerHTML = text("cart.html");
  const doc = window.document;
  const lis = [...doc.querySelectorAll("li")];
  // Each item's listing, by its place on the page.
  const listings = lis.map((li, i) => ({ id: "inv-" + (i + 1), li, ul: li.parentElement, name: li.querySelector("h3").textContent.trim() }));
  const store = { version: 5, revision: "r0", cart: { entries: listings.map((l) => ({ inventoryId: l.id, quantitySelected: 1, optimizerTouched: true })) }, changes: [] };
  window.localStorage.setItem("manapool-cart", JSON.stringify(store));
  if (stash) window.localStorage.setItem("banner-manapool-stash", JSON.stringify(stash));

  const read = () => JSON.parse(window.localStorage.getItem("manapool-cart"));
  const write = (s) => window.localStorage.setItem("manapool-cart", JSON.stringify(s));
  // removed is ManaPool taking a listing out, once "remove" is picked.
  const removed = (listing) => {
    if (refuse.includes(listing.name)) return;
    window.setTimeout(() => listing.li.remove(), linger);
    window.setTimeout(() => {
      const s = read();
      const also = listings.filter((l) => takes.includes(l.name)).map((l) => l.id);
      s.cart.entries = s.cart.entries.filter((e) => e.inventoryId !== listing.id && !also.includes(e.inventoryId));
      if (empties) listing.li.textContent = "";
      write(s);
    }, answer);
  };
  const picks = [];
  if (select) {
    for (const listing of listings) {
      const box = doc.createElement("select");
      box.setAttribute("aria-label", "Update Quantity");
      for (const v of noRemove.includes(listing.name) ? ["1", "2"] : ["remove", "1", "2"]) {
        const o = doc.createElement("option");
        o.textContent = v;
        o.selected = v === "1";
        box.appendChild(o);
      }
      listing.li.querySelector('[aria-label="Update Quantity"]').replaceWith(box);
    }
    doc.addEventListener("change", (event) => {
      if (event.target.getAttribute("aria-label") !== "Update Quantity") return;
      const listing = listings.find((l) => l.li === event.target.closest("li"));
      picks.push([listing.name, event.target.value]);
      if (event.target.value === "remove") removed(listing);
    });
  }
  let lists = 0;
  doc.addEventListener("keydown", (event) => {
    const box = event.target.closest && event.target.closest('[aria-label="Update Quantity"]');
    if (!box) return;
    const listing = listings.find((l) => l.li === box.closest("li"));
    const open = doc.getElementById(box.getAttribute("aria-controls") || "");
    if (event.key === "ArrowDown" && !open) {
      const list = doc.createElement("div");
      list.setAttribute("role", "listbox");
      list.id = "list-" + ++lists;
      const values = noRemove.includes(listing.name) ? ["1", "2"] : ["0", "1", "2"];
      values.forEach((v, i) => {
        const o = doc.createElement("div");
        o.setAttribute("role", "option");
        o.setAttribute("data-value", v);
        o.textContent = v === "0" ? "remove" : v;
        if (i === 0) o.setAttribute("data-highlighted", "");
        list.appendChild(o);
      });
      window.setTimeout(() => {
        box.setAttribute("aria-controls", list.id);
        doc.body.appendChild(list);
      }, 3);
    } else if (event.key === "Escape" && open) {
      open.remove();
      box.removeAttribute("aria-controls");
    } else if (event.key === "Enter" && open) {
      const highlighted = open.querySelector("[data-highlighted]");
      box.removeAttribute("aria-controls");
      window.setTimeout(() => open.remove(), listLinger);
      if (highlighted.getAttribute("data-value") === "0") removed(listing);
    }
  });
  const announced = [];
  window.addEventListener("storage", (event) => {
    if (event.key !== "manapool-cart") return;
    const s = JSON.parse(event.newValue);
    announced.push(s.changes);
    // Out of focus, ManaPool syncs nothing; in focus again, it syncs what
    // the stored cart holds.
    if (noSync) return;
    sync(s);
  });
  const sync = (s) => {
    for (const e of s.cart.entries) {
      const listing = listings.find((l) => l.id === e.inventoryId);
      if (!listing) continue;
      if (soldOut.includes(listing.name)) {
        s.cart.entries = s.cart.entries.filter((x) => x.inventoryId !== e.inventoryId);
      } else if (!listing.li.isConnected) {
        listing.ul.appendChild(listing.li);
      }
    }
    s.changes = [];
    write(s);
  };

  window.URL.createObjectURL = () => "blob:none";
  window.URL.revokeObjectURL = () => {};
  for (const entry of siteManifest("manapool").content_scripts) {
    for (const sheet of entry.css || []) {
      const style = doc.createElement("style");
      style.textContent = readFileSync(new URL("../" + sheet, import.meta.url), "utf8");
      doc.head.appendChild(style);
    }
    for (const script of entry.js) {
      window.eval(readFileSync(new URL("../" + script, import.meta.url), "utf8"));
    }
  }
  window.MPB.OPEN = 100;
  window.MPB.WAIT = 200;
  window.MPB.SYNC = 300;
  const panel = () => doc.getElementById("ban-panel");
  const at = (s) => panel() && panel().querySelector(s);
  const sellerRow = (name) => {
    const h3 = [...doc.querySelectorAll("h3")].find((h) => h.textContent.trim() === name);
    return h3 && h3.closest(".justify-between").querySelector(".ban-seller");
  };
  return {
    window,
    doc,
    listings,
    announced,
    picks,
    // focused is ManaPool's tab coming back into focus, and syncing.
    focused: () => {
      noSync = false;
      sync(read());
    },
    // redraw replaces a seller's items with new nodes, as ManaPool's render
    // may, leaving its header in place.
    redraw: (seller) => {
      for (const l of listings.filter((l) => l.li.isConnected && l.li.closest("div").parentElement.querySelector("h3 a").textContent === seller)) {
        const copy = l.li.cloneNode(true);
        l.li.replaceWith(copy);
        l.li = copy;
      }
    },
    shown: () => panel() !== null,
    word: () => at(".ban-word").textContent,
    tip: () => at(".ban-tip").textContent,
    back: () => at(".ban-go"),
    clear: () => at(".ban-clear"),
    failed: () => !at(".ban-mark").hidden && at(".ban-mark").classList.contains("ban-failed"),
    done: () => !at(".ban-mark").hidden && !at(".ban-mark").classList.contains("ban-failed"),
    rows: () => doc.querySelectorAll(".ban-seller").length,
    removeItem: (name) => [...doc.querySelectorAll("li")].find((li) => li.querySelector("h3").textContent.trim() === name).querySelector(".ban-item button").click(),
    press: (seller, label) => [...sellerRow(seller).querySelectorAll("button")].find((b) => b.textContent === label).click(),
    names: () => [...doc.querySelectorAll("li h3")].map((h) => h.textContent.trim()),
    stored: () => read().cart.entries.map((e) => e.inventoryId),
    stash: () => JSON.parse(window.localStorage.getItem("banner-manapool-stash") || "null"),
    // list is ManaPool's open quantity list, as drawn: whether it is seen, and
    // whether the cursor reaches it.
    list: () => {
      const open = doc.querySelector('[role="listbox"]');
      if (!open) return null;
      const style = window.getComputedStyle(open);
      return { seen: style.opacity !== "0", reached: style.pointerEvents !== "none" };
    },
    // open opens an item's quantity list as the person would.
    open: (name) => {
      const li = [...doc.querySelectorAll("li")].find((l) => l.querySelector("h3").textContent.trim() === name);
      li.querySelector('[aria-label="Update Quantity"]').dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    },
    escape: () => doc.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape" })),
    visit: (to) => window.history.pushState({}, "", SITE + to),
    settle: (ms = 60) => time.settle(ms),
    until: time.until,
  };
}
