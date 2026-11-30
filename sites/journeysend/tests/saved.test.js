// Saved pages, read whole: JE_SAVED is their paths, joined by ":", each an
// order's page with every line drawn, beside its catalogue answer named
// <page>.products.json. They carry an account and are never committed, so
// without it this skips.

import { test, expect } from "bun:test";
import { readFileSync } from "fs";
import { mount } from "./panel.js";

const paths = (process.env.JE_SAVED || "").split(":").filter(Boolean);

test.skipIf(!paths.length)("every saved order reads", () => {
  const it = mount();
  for (const path of paths) {
    const text = readFileSync(path, "utf8").replace(/<(script|svg|style|noscript)\b[\s\S]*?<\/\1>/g, "");
    const order = it.JEB.orderIn(it.doc(text));
    const answer = JSON.parse(readFileSync(path.replace(/\.html$/, ".products.json"), "utf8")).data;
    const products = {};
    for (const p of Object.values(answer)) {
      if (!p) continue;
      const tid = p.tags.map((t) => /^Link Product Tid: (\d+)$/.exec(t)).find(Boolean);
      products[p.handle] = { type: p.productType, tid: tid ? tid[1] : "" };
    }
    const r = it.JEB.orderLines(order, products);
    console.log(order.number, order.lines.length, "lines,", r.lines.length, "kept,", r.lines.filter((l) => l.id).length, "with an id", JSON.stringify(r.left), r.unpriced, "unpriced");
    expect(order.unreadable).toBe(0);
    expect(r.left.unreadable).toBe(0);
    expect(r.unpriced).toBe(0);
  }
});
