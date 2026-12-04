// scripts/cut.js, run again on the fixtures it cut, gives them back: a cut
// that no longer finds what the fixtures hold fails here, before it meets
// the next saved page.

import { test, expect } from "bun:test";
import { readFileSync } from "fs";
import { cutter } from "../../../scripts/cut.mjs";

const fixture = (name) => new URL("fixtures/" + name, import.meta.url);
const text = (name) => readFileSync(fixture(name), "utf8");
const { cut } = cutter("cardtrader");
const json = (name) => JSON.parse(text(name));
const out = (value) => JSON.stringify(value, null, 1) + "\n";

test("the list, cut again, is the list", () => {
  expect(out(cut.list(json("list.json"), cut.DATES))).toBe(text("list.json"));
});

// An order's total is made again at its own rate, from amounts already
// rounded, so a cut of a cut may be a cent away.
test("the order, cut again, is the order to a cent", () => {
  const want = json("order.json");
  const got = cut.order(want, 0, cut.DATES[0], want.order_items);
  expect(Math.abs(got.total_cents - want.total_cents)).toBeLessThanOrEqual(1);
  expect({ ...got, total_cents: 0 }).toEqual({ ...want, total_cents: 0 });
});

test("the inventory, its expansions and the cart, cut again, are themselves", () => {
  const inventory = cut.inventory(json("inventory.json"));
  const cart = json("cart.json");
  const sets = cart.subcarts.flatMap((s) => s.cart_items.map((i) => i.expansion_translated_name));
  expect(out(inventory)).toBe(text("inventory.json"));
  expect(out(cut.expansions(json("expansions.json"), inventory, sets))).toBe(text("expansions.json"));
  expect(out(cut.cart(cart))).toBe(text("cart.json"));
});
