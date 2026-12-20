// Cuts tests/fixtures/ from saved Scryfall card pages, locally only:
//
//   bun sites/scryfall/scripts/cut-fixtures.mjs <name>:<saved card page.html> ...
//
// Each is written as tests/fixtures/<name>.html. scripts/cut.js says what
// each keeps.

import { cutter } from "../../../scripts/cut.mjs";

const { cut, page, write } = cutter("scryfall");
for (const arg of process.argv.slice(2)) {
  const [name, path] = arg.split(/:(.*)/s);
  write(name + ".html", cut.stores(page(path)));
}
