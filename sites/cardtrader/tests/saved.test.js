// Saved responses, read whole: CT_SAVED is their paths, joined by ":", each
// a page of the Done tab or an order as CardTrader's app reads them, or the
// API's /products/export with its /expansions, or a saved profile or cart. They
// carry an account and are never committed, so without it this skips.

import { test, expect } from "bun:test";
import { readFileSync } from "fs";
import { mount, ITEMS } from "./panel.js";

const paths = (process.env.CT_SAVED || "").split(":").filter(Boolean);

test.skipIf(!paths.length)("every saved response reads", () => {
  const { CTB } = mount();
  const items = mount({ path: ITEMS });
  const read = paths.map((path) => [path, readFileSync(path, "utf8")]);
  const json = read.filter(([path]) => path.endsWith(".json")).map(([path, text]) => [path, JSON.parse(text)]);
  const expansions = json.map(([, body]) => body).find((body) => Array.isArray(body) && body.length && "code" in body[0]) || [];
  const cart = mount({ path: "/en-EU/cart/edit" });
  for (const [path, text] of read.filter(([p]) => p.endsWith(".html"))) {
    const doc = new items.window.DOMParser().parseFromString(text, "text/html");
    const props = cart.CTB.cartProps(doc);
    if (props) {
      const r = cart.CTB.cartLines(props);
      console.log(path, "cart:", r.lines.length, "Magic lines,", r.lines.reduce((n, l) => n + l.quantity, 0), "cards,", JSON.stringify(r.left), r.why || "priced");
      expect(r.lines.every((l) => l.name && l.set && l.blueprint && /^(NM|SP|MP|HP|PO)$/.test(l.condition))).toBe(true);
      continue;
    }
    const own = doc.querySelector(".dropdown-menu a.dropdown-item[href*='/users/']:not([data-method])");
    const at = own && own.getAttribute("href");
    console.log(path, "own items at", at);
    expect(items.CTB.ownItems(doc, at)).toBe(true);
    expect(items.CTB.ownItems(doc, "/en-EU/users/someone-else")).toBe(false);
  }
  for (const [, body] of json) {
    if (Array.isArray(body)) {
      if (!body.length || !("blueprint_id" in body[0])) {
        continue;
      }
      const r = items.CTB.inventoryLines(body, expansions);
      const cards = r.lines.reduce((n, l) => n + l.quantity, 0);
      const unnamed = r.lines.filter((l) => !l.set);
      console.log("inventory", r.lines.length, "lines,", cards, "cards,", JSON.stringify(r.left), r.why || "priced", unnamed.length, "without a set");
      expect(unnamed.length).toBe(0);
      expect(r.lines.every((l) => /^(NM|SP|MP|HP|PO|)$/.test(l.condition))).toBe(true);
      continue;
    }
    if (body.orders) {
      const rows = body.orders.map(CTB.orderRow);
      const blank = rows.filter((r) => r.cost.why);
      console.log("list", rows.length, "orders,", blank.length, "without amounts:", blank.map((r) => r.code + " " + r.cost.why).join("; "));
      expect(blank.length).toBe(0);
      continue;
    }
    const r = CTB.orderLines(body);
    const cards = r.lines.reduce((n, l) => n + l.quantity, 0);
    console.log(body.code, body.state, cards, "cards of", body.size, JSON.stringify(r.left), r.why || "priced");
    expect(r.why).toBe("");
  }
});
