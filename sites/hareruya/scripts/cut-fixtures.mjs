// Cuts tests/fixtures/ from saved pages, locally only:
//
//   bun sites/hareruya/scripts/cut-fixtures.mjs <order list.html> <n>:<order.html> ...
//
// n is the order's place on the list, from 0, which numbers its fixture.
// scripts/cut.js says what each keeps.

import { Window } from "happy-dom";
import { readFileSync, writeFileSync } from "fs";

const [list, ...orders] = process.argv.slice(2);
const into = new URL("../tests/fixtures/", import.meta.url);
const window = new Window({ url: "https://www.hareruyamtg.com/en/mypage/shopping_history" });
window.eval(readFileSync(new URL("./cut.js", import.meta.url), "utf8"));
const cut = window.HACUT;

function load(path) {
  const text = readFileSync(path, "utf8").replace(/<(script|svg|style|noscript)\b[\s\S]*?<\/\1>/g, "");
  return new window.DOMParser().parseFromString(text, "text/html");
}

writeFileSync(new URL("list.html", into), cut.list(load(list)));
for (const arg of orders) {
  const [n, path] = arg.split(/:(.*)/s);
  writeFileSync(new URL("order-" + cut.id(Number(n)) + ".html", into), cut.order(load(path), Number(n)));
}
