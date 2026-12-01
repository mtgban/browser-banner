// Cuts tests/fixtures/ from saved pages, locally only:
//
//   bun sites/gamenerdz/scripts/cut-fixtures.mjs list:<list.html> \
//     <n>:<order.html> ... catalogue:<answer.json>,...
//
// n is the order's place, from 0, which numbers its fixture; each answer is
// the catalogue's, as src/catalogue.js asks it, for the products wanted.
// scripts/cut.js says what each keeps. A saved page loses its scripts,
// styles and pictures before it meets happy-dom, and the window is given no
// store address, so nothing is asked of the store.

import { Window } from "happy-dom";
import { readFileSync, writeFileSync } from "fs";

const args = process.argv.slice(2);
const into = new URL("../tests/fixtures/", import.meta.url);
const window = new Window({ settings: { disableJavaScriptFileLoading: true, disableCSSFileLoading: true, disableJavaScriptEvaluation: false } });
window.eval(readFileSync(new URL("./cut.js", import.meta.url), "utf8"));
const cut = window.GNCUT;

// load strips what would reach out, keeping a picture's product path in a
// data attribute the cut reads.
function load(path) {
  const text = readFileSync(path, "utf8")
    .replace(/<(script|svg|style|noscript)\b[\s\S]*?<\/\1>/g, "")
    .replace(/<link\b[^>]*>/g, "")
    .replace(/<img\b[^>]*>/g, (img) => {
      const m = /\/products\/(\d+)\//.exec(img);
      return m ? '<img data-src="/products/' + m[1] + '/1/card.png">' : "<img>";
    })
    .replace(/url\([^)]*\)/g, "");
  return new window.DOMParser().parseFromString(text, "text/html");
}

for (const arg of args) {
  const [n, path] = arg.split(/:(.*)/s);
  if (n === "list") {
    writeFileSync(new URL("list.html", into), cut.list(load(path)));
    continue;
  }
  if (n === "catalogue") {
    writeFileSync(new URL("catalogue.json", into), cut.catalogue(path.split(",").map((p) => JSON.parse(readFileSync(p, "utf8")))));
    continue;
  }
  writeFileSync(new URL("order-" + cut.id(Number(n)) + ".html", into), cut.order(load(path), Number(n)));
}
