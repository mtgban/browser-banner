// Saved pages, read whole: HA_SAVED is their paths, joined by ":". They
// carry an account and are never committed, so without it this skips.

import { test, expect } from "bun:test";
import { readFileSync } from "fs";
import { mount } from "./panel.js";

const paths = (process.env.HA_SAVED || "").split(":").filter(Boolean);

test.skipIf(!paths.length)("every saved page reads", () => {
  const it = mount();
  for (const path of paths) {
    const text = readFileSync(path, "utf8").replace(/<(script|svg|style|noscript)\b[\s\S]*?<\/\1>/g, "");
    const doc = it.doc(text);
    if (doc.querySelector("ul.ec-orderHistory__list")) {
      const read = it.HAB.readList(doc);
      console.log("list", read.orders.length, "orders of", read.count, ",", read.unreadable, "unreadable");
      expect(read.unreadable).toBe(0);
      continue;
    }
    const order = it.HAB.orderIn(doc);
    const row = it.HAB.orderRow(order);
    const cards = it.HAB.orderLines(order, 150);
    console.log(order.number, row.status, row.copies, "copies", JSON.stringify(row.cost), JSON.stringify(cards.left), cards.unread, "unread");
    expect(row.cost.why).toBe(undefined);
    expect(cards.left.unreadable).toBe(0);
  }
});
