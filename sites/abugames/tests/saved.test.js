// Saved pages, read whole: ABU_SAVED is their paths, joined by ":", each a
// list page as the app drew it. They carry an account and are never
// committed, so without it this skips.

import { test, expect } from "bun:test";
import { readFileSync } from "fs";
import { mount } from "./panel.js";

const paths = (process.env.ABU_SAVED || "").split(":").filter(Boolean);

test.skipIf(!paths.length)("every saved page reads", () => {
  const it = mount({ path: "/account" });
  for (const path of paths) {
    const doc = it.doc(readFileSync(path, "utf8").replace(/<(script|svg|style|noscript)\b[\s\S]*?<\/\1>/g, ""));
    const kind = doc.querySelector("thead td") && /buylist/i.test(doc.querySelector("thead td").textContent) ? "buylist" : "orders";
    const l = it.ABUB.listIn(doc, kind);
    console.log(kind, "page", l.page, "of a list of", l.count, ":", l.rows.length, "orders,", l.rows.filter((r) => !r).length, "unreadable,", l.next ? "a next page" : "the last");
    expect(l.rows.filter((r) => !r).length).toBe(0);
  }
});
