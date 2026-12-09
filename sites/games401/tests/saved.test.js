// Saved answers, read whole: G4_SAVED is their paths, joined by ":", each a
// page of the order list (orders-<n>.html) or the cart's answer (cart.json),
// and G4_PRODUCTS the products' answers, each one product's or several by
// handle. They carry an account and are never committed, so without them
// this skips.

import { test, expect } from "bun:test";
import { readFileSync } from "fs";
import { mount } from "./panel.js";

const paths = (process.env.G4_SAVED || "").split(":").filter(Boolean);
const products = Object.fromEntries(
  (process.env.G4_PRODUCTS || "").split(":").filter(Boolean).flatMap((p) => {
    const got = JSON.parse(readFileSync(p, "utf8"));
    return got.variants ? [got] : Object.values(got);
  }).map((p) => [p.handle, p]),
);

test.skipIf(!paths.length)("every saved answer reads", () => {
  const it = mount({ path: "/cart" });
  const G4B = it.G4B;
  const records = Object.fromEntries(Object.entries(products).map(([h, p]) => [h, G4B.recordOf(p)]));
  for (const path of paths) {
    const body = readFileSync(path, "utf8");
    let rows;
    if (/\.json$/.test(path)) {
      const cart = G4B.cartRows(JSON.parse(body));
      console.log("cart", cart.rows.length, "lines,", cart.unreadable, "unreadable, discounted", cart.discounted);
      expect(cart.unreadable).toBe(0);
      rows = cart.rows;
    } else {
      const list = G4B.listIn(it.doc(body.replace(/<(script|svg|style|noscript)\b[\s\S]*?<\/\1>/g, "").replace(/<link\b[^>]*>/g, "")));
      console.log("list", list.orders.length, "orders,", list.unreadable, "unreadable");
      expect(list.unreadable).toBe(0);
      rows = [];
      for (const order of list.orders) {
        console.log(order.number, order.lines.length, "lines,", order.items, "items, whole", G4B.whole(order), JSON.stringify(G4B.historyRow(order)));
        expect(G4B.whole(order)).toBe(true);
        expect(G4B.historyRow(order)).not.toBe(null);
        rows.push(...order.lines);
      }
    }
    const r = G4B.cardLines(rows, records, 1.4);
    console.log(" ", r.lines.length, "cards,", JSON.stringify(r.left), r.unnamed, "without an id");
    expect(r.left).toEqual({ other: 0, unlisted: 0, oneoff: 0, unreadable: 0 });
  }
});
