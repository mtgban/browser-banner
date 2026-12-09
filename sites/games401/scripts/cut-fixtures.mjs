// Cuts tests/fixtures/ from saved answers, locally only:
//
//   bun sites/games401/scripts/cut-fixtures.mjs list:<orders.html> \
//     products:<a.json>,<b.json>,... cart:<cart.json>
//
// A products file is one product's answer, or several by handle.
// scripts/cut.js says what each keeps.

import { readFileSync } from "fs";
import { cutter } from "../../../scripts/cut.mjs";

const { cut, page, write } = cutter("games401");
const json = (path) => JSON.parse(readFileSync(path, "utf8"));

for (const arg of process.argv.slice(2)) {
  const [kind, path] = arg.split(/:(.*)/s);
  if (kind === "list") {
    write("orders-1.html", cut.list(page(path)));
  } else if (kind === "products") {
    const answers = path.split(",").flatMap((p) => {
      const got = json(p);
      return got.variants ? [got] : Object.values(got);
    });
    write("products.json", cut.products(answers));
  } else if (kind === "cart") {
    write("cart.json", cut.cart(json(path)));
  }
}
