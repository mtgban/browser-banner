// Saved pages, read whole: MVP_SAVED is their paths, joined by ":", the
// list's answer as .json and orders' pages as .html. They carry an account
// and are never committed, so without it this skips.

import { test, expect } from "bun:test";
import { readFileSync } from "fs";
import { mount } from "./panel.js";

const paths = (process.env.MVP_SAVED || "").split(":").filter(Boolean);

test.skipIf(!paths.length)("every saved page reads", () => {
  const it = mount();
  for (const path of paths) {
    const body = readFileSync(path, "utf8");
    if (path.endsWith(".json")) {
      const entries = JSON.parse(body).DataList;
      const rows = entries.map(it.MVPB.orderRow);
      console.log("list", entries.length, "orders,", rows.filter((r) => !r).length, "unreadable");
      expect(rows.filter((r) => !r).length).toBe(0);
      continue;
    }
    const doc = it.doc(body.replace(/<(script|svg|style|noscript)\b[\s\S]*?<\/\1>/g, ""));
    const link = doc.querySelector('a[href*="PrintInvoice?orderno="]');
    if (!link) {
      continue;
    }
    const id = /orderno=([A-Z0-9]+)/.exec(link.getAttribute("href"))[1];
    const r = it.MVPB.orderLines(it.MVPB.orderIn(doc, id));
    // The order's number is the account's, so it is not printed.
    console.log("order:", r.lines.length, "sealed lines", JSON.stringify(r.left), r.short ? "short " + JSON.stringify(r.short) : "whole");
    for (const l of r.lines) console.log("  ", l.quantity, "x", l.name);
    expect(r.left.unreadable).toBe(0);
  }
});
