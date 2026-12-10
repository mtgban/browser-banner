// Saved pages, read whole: GN_SAVED is their paths, joined by ":". They carry
// an account and are never committed, so without it this skips. An order's
// page is read with GN_CATALOGUE, the catalogue's answer for its products
// saved as src/catalogue.js asks it, where that is given, and its invoice,
// saved whole among the pages, for a product the catalogue no longer lists.

import { test, expect } from "bun:test";
import { readFileSync } from "fs";
import { mount } from "./panel.js";

const paths = (process.env.GN_SAVED || "").split(":").filter(Boolean);
const catalogue = (process.env.GN_CATALOGUE || "").split(":").filter(Boolean).flatMap((p) => JSON.parse(readFileSync(p, "utf8")).products);

test.skipIf(!paths.length)("every saved page reads", () => {
  const it = mount({ path: "/account.php" });
  const products = Object.fromEntries(catalogue.map((p) => [String(p.product_id), { sku: p.sku, name: (p.product_data || {}).name, tid: String((p.product_data || {}).tcgplayer_productId || "") }]));
  const docs = paths.map((path) => it.doc(readFileSync(path, "utf8").replace(/<(script|svg|style|noscript)\b[\s\S]*?<\/\1>/g, "").replace(/<link\b[^>]*>/g, "")));
  const invoices = docs.map((doc) => it.GNB.invoiceIn(doc)).filter(Boolean).flat();
  for (const doc of docs) {
    if (it.GNB.invoiceIn(doc)) {
      continue;
    }
    if (doc.querySelector("h1.page-heading")) {
      const read = it.GNB.readList(doc);
      console.log("list", read.orders.length, "orders,", read.unreadable, "unreadable, next", JSON.stringify(it.GNB.nextPage(doc, "https://www.gamenerdz.com/account.php")));
      expect(read.unreadable).toBe(0);
      continue;
    }
    const order = it.GNB.orderIn(doc);
    it.GNB.check(order);
    order.lines.filter((l) => !products[l.product]).forEach((l) => (l.sku = it.GNB.invoiceSKU(invoices, l)));
    const r = it.GNB.orderLines(order, products);
    console.log(order.number, order.status, order.lines.length, "lines,", JSON.stringify(it.GNB.cost(order)), JSON.stringify(r.left), r.unpriced, "unpriced,", r.unnamed, "without an id");
    expect(order.unreadable).toBe(0);
    expect(it.GNB.totals(order).why).toBe(undefined);
    expect(it.GNB.cost(order).why).toBe(undefined);
    expect(r.left.unreadable).toBe(0);
    expect(r.unpriced).toBe(0);
  }
});
