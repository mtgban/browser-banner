// Cuts tests/fixtures/ from saved list pages, locally only:
//
//   bun sites/abugames/scripts/cut-fixtures.mjs <name>:<page.html> ...
//
// Each page is a list as the app drew it, saved whole; name is the fixture
// it becomes. scripts/cut.js says what each keeps.

import { cutter } from "../../../scripts/cut.mjs";

const { cut, page, write } = cutter("abugames");

for (const arg of process.argv.slice(2)) {
  const [name, path] = arg.split(/:(.*)/s);
  write(name + ".html", cut.list(page(path)));
}
