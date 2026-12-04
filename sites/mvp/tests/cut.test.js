// scripts/cut.js, run again on the fixtures it cut, gives them back: a cut
// that no longer finds what the fixtures hold fails here, before it meets
// the next saved page.

import { test, expect } from "bun:test";
import { readFileSync } from "fs";
import { Window } from "happy-dom";
import { cutter } from "../../../scripts/cut.mjs";

const fixture = (name) => new URL("fixtures/" + name, import.meta.url);
const text = (name) => readFileSync(fixture(name), "utf8");
const { cut, page } = cutter("mvp");

test("the list, cut again, is the list", () => {
  expect(cut.list(JSON.parse(text("list.json")))).toBe(text("list.json"));
});

test("an order, cut again, is the order", () => {
  for (const [name, n] of [["order-ORDW9000007.html", 6], ["order-ORDW9000019.html", 18]]) {
    expect(cut.order(page(fixture(name)), n)).toBe(text(name));
  }
});

test("an order keeps none of the account, and no shipment's tracking", () => {
  const real = '<html><body><div>Shipping Address</div><div>Payment</div>' +
    '<span class="item-info"><a href="/PrintInvoice?orderno=ORDW1234567">Print</a></span>' +
    '<table class="table-orders"><tbody>' +
    '<tr><td><a href="/Item/GENERALADDSHIP/">GENERALADDSH..</a></td><td>1Z999AA10123456784</td><td>0/1</td><td>$0.00</td><td></td></tr>' +
    '</tbody></table></body></html>';
  const got = cut.order(new new Window().DOMParser().parseFromString(real, "text/html"), 3);
  expect(got.includes("ORDW1234567")).toBe(false);
  expect(got.includes("ORDW9000004")).toBe(true);
  expect(/Shipping|Payment|1Z999/.test(got)).toBe(false);
  expect(got.includes("<td>SHIPMENT</td>")).toBe(true);
});
