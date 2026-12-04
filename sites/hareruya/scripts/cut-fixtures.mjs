// Cuts tests/fixtures/ from saved pages, locally only:
//
//   bun sites/hareruya/scripts/cut-fixtures.mjs <order list.html> <n>:<order.html> ...
//
// n is the order's place on the list, from 0, which numbers its fixture.
// scripts/cut.js says what each keeps.

import { cutter } from "../../../scripts/cut.mjs";

const [list, ...orders] = process.argv.slice(2);
const { cut, page, write } = cutter("hareruya");

write("list.html", cut.list(page(list)));
for (const arg of orders) {
  const [n, path] = arg.split(/:(.*)/s);
  write("order-" + cut.id(Number(n)) + ".html", cut.order(page(path), Number(n)));
}
