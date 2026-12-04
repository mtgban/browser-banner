// scripts/cut.js, run again on the fixtures it cut, gives them back: a cut
// that no longer finds what the fixtures hold fails here, before it meets
// the next saved page.

import { test, expect } from "bun:test";
import { readFileSync } from "fs";
import { cutter } from "../../../scripts/cut.mjs";

const fixture = (name) => new URL("fixtures/" + name, import.meta.url);
const text = (name) => readFileSync(fixture(name), "utf8");
const { cut, page } = cutter("journeysend");

test("the list, cut again, is the list", () => {
  expect(cut.list(page(fixture("list.html")), { 100001: 0, 100002: 1, 100003: 2 })).toBe(text("list.html"));
});

for (const n of [0, 1, 2]) {
  const name = "order-" + cut.number(n);
  test(name + ", cut again, is itself", () => {
    expect(cut.order(page(fixture(name + ".html")), n)).toBe(text(name + ".html"));
    expect(cut.products(JSON.parse(text(name + ".json")))).toBe(text(name + ".json"));
  });
}
