// Saved responses, read whole: CT_SAVED is their paths, joined by ":", each
// a page of the Done tab or an order as CardTrader's app reads them. They
// carry an account and are never committed, so without it this skips.

import { test, expect } from "bun:test";
import { readFileSync } from "fs";
import { mount } from "./panel.js";

const paths = (process.env.CT_SAVED || "").split(":").filter(Boolean);

test.skipIf(!paths.length)("every saved response reads", () => {
  const { CTB } = mount();
  for (const path of paths) {
    const body = JSON.parse(readFileSync(path, "utf8"));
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
