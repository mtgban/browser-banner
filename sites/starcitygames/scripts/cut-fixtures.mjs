// Cuts tests/fixtures/ from saved pages, locally only:
//
//   bun sites/starcitygames/scripts/cut-fixtures.mjs <order list.html> <order.html> ...
//
// An order is cut from its page's text, which is read and never parsed.
// scripts/cut.js says what each keeps.

import { readFileSync } from "fs";
import { cutter } from "../../../scripts/cut.mjs";

const [list, ...orders] = process.argv.slice(2);
const { cut, page, write } = cutter("starcitygames");

write("list.html", cut.list(page(list)));
orders.forEach((path, n) => write("order-" + cut.id(n) + ".html", cut.order(readFileSync(path, "utf8"), n)));
