// Cuts tests/fixtures/ from saved answers and pages, locally only:
//
//   bun sites/mvp/scripts/cut-fixtures.mjs list:<getorders.json> \
//     <n>:<order.html> ...
//
// The list is /GetOrders' answer, saved as the store's list asks for it; n is
// an order's place on it, from 0, which numbers its fixture. scripts/cut.js
// says what each keeps.

import { readFileSync } from "fs";
import { cutter } from "../../../scripts/cut.mjs";

const { cut, page, write } = cutter("mvp");
let list = null;

for (const arg of process.argv.slice(2)) {
  const [n, path] = arg.split(/:(.*)/s);
  if (n === "list") {
    list = JSON.parse(readFileSync(path, "utf8"));
    write("list.json", cut.list(list));
    continue;
  }
  const real = list.DataList[Number(n)].Id;
  if (!readFileSync(path, "utf8").includes("orderno=" + real + '"')) {
    throw new Error(path + " is not order " + real + ", place " + n + " on the list");
  }
  write("order-" + cut.id(real, Number(n)) + ".html", cut.order(page(path), Number(n)));
}
