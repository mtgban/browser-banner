// scripts/cut.js, run again on the fixtures it cut, gives them back: a cut
// that no longer finds what the fixtures hold fails here, before it meets
// the next saved page.

import { test, expect } from "bun:test";
import { readFileSync } from "fs";
import { cutter } from "../../../scripts/cut.mjs";

const fixture = (name) => new URL("fixtures/" + name, import.meta.url);
const text = (name) => readFileSync(fixture(name), "utf8");
const { cut, page } = cutter("mtgmintcard");

test("a page of the history, cut again, is the page", () => {
  expect(cut.list(page(fixture("list-first.html")), 10, 0)).toBe(text("list-first.html"));
  expect(cut.list(page(fixture("list-last.html")), 10, 10)).toBe(text("list-last.html"));
});

test("a purchase and a sale, cut again, are themselves", () => {
  expect(cut.record(page(fixture("order-coupon.html")), 1)).toBe(text("order-coupon.html"));
  expect(cut.record(page(fixture("sale-graded.html")), 3)).toBe(text("sale-graded.html"));
});

test("the cart, cut again, is the cart", () => {
  expect(cut.cart(page(fixture("cart.html")))).toBe(text("cart.html"));
});
