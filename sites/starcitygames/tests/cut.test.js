// scripts/cut.js, run again on the fixtures it cut, gives them back: a cut
// that no longer finds what the fixtures hold fails here, before it meets
// the next saved page.

import { test, expect } from "bun:test";
import { readFileSync } from "fs";
import { cutter } from "../../../scripts/cut.mjs";

const fixture = (name) => new URL("fixtures/" + name, import.meta.url);
const text = (name) => readFileSync(fixture(name), "utf8");
const { cut, page } = cutter("starcitygames");

test("the list, cut again, is the list", () => {
  expect(cut.list(page(fixture("list.html")))).toBe(text("list.html"));
});

for (const n of [0, 1]) {
  const name = "order-" + cut.id(n) + ".html";
  test(name + ", cut again, is itself", () => {
    expect(cut.order(text(name), n)).toBe(text(name));
  });
}
