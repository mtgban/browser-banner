// scripts/cut.js, run again on the fixtures it cut, gives them back: a cut
// that no longer finds what the fixtures hold fails here, before it meets
// the next saved answer.

import { test, expect } from "bun:test";
import { readFileSync } from "fs";
import { cutter } from "../../../scripts/cut.mjs";

const fixture = (name) => new URL("fixtures/" + name, import.meta.url);
const text = (name) => readFileSync(fixture(name), "utf8");
const { cut, page } = cutter("games401");

test("the order list, cut again, is the list", () => {
  expect(cut.list(page(fixture("orders-1.html")))).toBe(text("orders-1.html"));
});

test("the products, cut again, are the products", () => {
  expect(cut.products(Object.values(JSON.parse(text("products.json"))))).toBe(text("products.json"));
});

test("the cart, cut again, is the cart", () => {
  expect(cut.cart(JSON.parse(text("cart.json")))).toBe(text("cart.json"));
});
