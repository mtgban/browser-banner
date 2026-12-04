// Cuts tests/fixtures/ from saved pages, locally only:
//
//   bun sites/gamenerdz/scripts/cut-fixtures.mjs list:<list.html> \
//     <n>:<order.html> ... catalogue:<answer.json>,...
//
// n is the order's place, from 0, which numbers its fixture; each answer is
// the catalogue's, as src/catalogue.js asks it, for the products wanted.
// scripts/cut.js says what each keeps.

import { readFileSync } from "fs";
import { cutter } from "../../../scripts/cut.mjs";

const { cut, page, write } = cutter("gamenerdz");

for (const arg of process.argv.slice(2)) {
  const [n, path] = arg.split(/:(.*)/s);
  if (n === "list") {
    write("list.html", cut.list(page(path)));
    continue;
  }
  if (n === "catalogue") {
    write("catalogue.json", cut.catalogue(path.split(",").map((p) => JSON.parse(readFileSync(p, "utf8")))));
    continue;
  }
  write("order-" + cut.id(Number(n)) + ".html", cut.order(page(path), Number(n)));
}
