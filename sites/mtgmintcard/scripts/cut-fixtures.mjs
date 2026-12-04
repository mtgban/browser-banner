// Cuts tests/fixtures/ from saved pages, locally only:
//
//   bun sites/mtgmintcard/scripts/cut-fixtures.mjs <name>:<n>:<page.html> ...
//
// A name starting "list" is a page of the history, n the place of its first
// record from 0, of which it keeps ten; "cart" is the cart; any other is a
// purchase or a sale, cut as record n. scripts/cut.js says what each keeps.

import { cutter } from "../../../scripts/cut.mjs";

const { cut, page, write } = cutter("mtgmintcard");

for (const arg of process.argv.slice(2)) {
  const [name, n, path] = arg.split(/:([^:]*):(.*)/s);
  const doc = page(path);
  const text = name.startsWith("list") ? cut.list(doc, 10, Number(n)) : name === "cart" ? cut.cart(doc) : cut.record(doc, Number(n));
  write(name + ".html", text);
}
