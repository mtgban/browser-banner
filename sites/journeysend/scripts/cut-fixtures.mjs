// Cuts tests/fixtures/ from saved pages, locally only:
//
//   bun sites/journeysend/scripts/cut-fixtures.mjs <list.html> <n>:<order.html>:<products.json> ...
//
// n numbers the order's fixture, from 0; products.json is the catalogue's
// answer for the order's products, asked as src/read.js asks it. The list
// keeps only the orders given. scripts/cut.js says what each keeps.

import { readFileSync } from "fs";
import { cutter } from "../../../scripts/cut.mjs";

const { cut, page, write } = cutter("journeysend");

const [listPath, ...orders] = process.argv.slice(2);
const numbers = {};
for (const arg of orders) {
  const [n, path, products] = arg.split(":");
  const doc = page(path);
  const real = /Order #(\d+)/.exec(doc.body.textContent)[1];
  numbers[real] = Number(n);
  const name = "order-" + cut.number(Number(n));
  write(name + ".html", cut.order(doc, Number(n)));
  write(name + ".json", cut.products(JSON.parse(readFileSync(products, "utf8"))));
}
write("list.html", cut.list(page(listPath), numbers));
