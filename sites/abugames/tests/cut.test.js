// scripts/cut.js, run again on the fixtures it cut, gives them back: a cut
// that no longer finds what the fixtures hold fails here, before it meets
// the next saved page.

import { test, expect } from "bun:test";
import { readFileSync } from "fs";
import { Window } from "happy-dom";
import { cutter } from "../../../scripts/cut.mjs";

const fixture = (name) => new URL("fixtures/" + name, import.meta.url);
const text = (name) => readFileSync(fixture(name), "utf8");
const { cut, page } = cutter("abugames");

test("a list page, cut again, is the page", () => {
  for (const name of ["orders-1.html", "orders-8.html", "buylist-1.html", "buylist-15.html"]) {
    expect(cut.list(page(fixture(name)))).toBe(text(name));
  }
});

test("an order's ship-to is never kept", () => {
  const real = text("orders-1.html").replace("<td></td><td>0</td>", "<td>A Street 1, Town, ST 00000</td><td>0</td>");
  const got = cut.list(new new Window().DOMParser().parseFromString(real, "text/html"));
  expect(got.includes("Street")).toBe(false);
});
