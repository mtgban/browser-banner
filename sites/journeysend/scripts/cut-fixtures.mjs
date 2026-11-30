// Cuts tests/fixtures/ from saved pages, locally only:
//
//   bun sites/journeysend/scripts/cut-fixtures.mjs <n>:<order.html>:<products.json> ...
//
// n numbers the order's fixture, from 0; products.json is the catalogue's
// answer for the order's products, asked as src/read.js asks it.
// scripts/cut.js says what each keeps.

import { Window } from "happy-dom";
import { readFileSync, writeFileSync } from "fs";

const into = new URL("../tests/fixtures/", import.meta.url);
const window = new Window({ url: "https://account.journeysendgames.com/orders" });
window.eval(readFileSync(new URL("./cut.js", import.meta.url), "utf8"));
const cut = window.JECUT;

function load(path) {
  const text = readFileSync(path, "utf8").replace(/<(script|svg|style|noscript)\b[\s\S]*?<\/\1>/g, "");
  return new window.DOMParser().parseFromString(text, "text/html");
}

for (const arg of process.argv.slice(2)) {
  const [n, page, products] = arg.split(":");
  const name = "order-" + cut.number(Number(n));
  writeFileSync(new URL(name + ".html", into), cut.order(load(page), Number(n)));
  writeFileSync(new URL(name + ".json", into), cut.products(JSON.parse(readFileSync(products, "utf8"))));
}
