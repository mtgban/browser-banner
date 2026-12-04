// Saved pages, read whole: MMC_SAVED is their paths, joined by ":". They
// carry an account and are never committed, so without it this skips.

import { test, expect } from "bun:test";
import { readFileSync } from "fs";
import { mount } from "./panel.js";

const paths = (process.env.MMC_SAVED || "").split(":").filter(Boolean);

test.skipIf(!paths.length)("every saved page reads", () => {
  const it = mount({ here: "" });
  const M = it.MMCB;
  for (const path of paths) {
    const doc = it.doc(readFileSync(path, "utf8").replace(/<(script|svg|style|noscript)\b[\s\S]*?<\/\1>/g, ""));
    const h = doc.querySelector(".col-md-9 h3");
    const heading = h ? h.textContent.trim() : "";
    if (heading === "Order Detail") {
      const o = M.orderIn(doc);
      const cards = M.orderLines(o);
      console.log("purchase", o.number, o.status, JSON.stringify(cards.left), cards.unpriced, "unpriced", cards.cut, "cut");
      expect([cards.left.unreadable, cards.unpriced]).toEqual([0, 0]);
      continue;
    }
    if (heading === "Order Detail (Buylist)") {
      const s = M.saleIn(doc);
      const cards = M.saleLines(s);
      console.log("sale", s.number, s.status, JSON.stringify(cards.left), cards.pending, "pending", cards.cut, "cut");
      expect(cards.left.unreadable).toBe(0);
      continue;
    }
  }
});

