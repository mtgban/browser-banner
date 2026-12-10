// scripts/cut.js, run again on the fixtures it cut, gives them back: a cut
// that no longer finds what the fixtures hold fails here, before it meets
// the next saved page.

import { test, expect } from "bun:test";
import { readFileSync } from "fs";
import { cutter } from "../../../scripts/cut.mjs";

const fixture = (name) => new URL("fixtures/" + name, import.meta.url);
const text = (name) => readFileSync(fixture(name), "utf8");
const { cut, page } = cutter("gamenerdz");

test("the list, cut again, is the list", () => {
  expect(cut.list(page(fixture("list.html")))).toBe(text("list.html"));
});

test("an order, cut again, is the order", () => {
  expect(cut.order(page(fixture("order-1000001.html")), 0)).toBe(text("order-1000001.html"));
});

test("an invoice, cut again, is the invoice", () => {
  expect(cut.invoice(page(fixture("invoice-1000002.html")))).toBe(text("invoice-1000002.html"));
});

test("the second order, cut again, is the order", () => {
  expect(cut.order(page(fixture("order-1000002.html")), 1)).toBe(text("order-1000002.html"));
});

test("the catalogue, cut again, is the catalogue", () => {
  expect(cut.catalogue([JSON.parse(text("catalogue.json"))])).toBe(text("catalogue.json"));
});
