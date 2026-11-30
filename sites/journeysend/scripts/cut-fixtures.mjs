// Cuts tests/fixtures/ from saved pages, locally only:
//
//   bun sites/journeysend/scripts/cut-fixtures.mjs <list.html> <n>:<order.html>:<products.json> ...
//
// n numbers the order's fixture, from 0; products.json is the catalogue's
// answer for the order's products, asked as src/read.js asks it. The list
// keeps only the orders given. scripts/cut.js says what each keeps.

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

const [listPath, ...orders] = process.argv.slice(2);
const numbers = {};
for (const arg of orders) {
  const [n, page, products] = arg.split(":");
  const doc = load(page);
  const real = /Order #(\d+)/.exec(doc.body.textContent)[1];
  numbers[real] = Number(n);
  const name = "order-" + cut.number(Number(n));
  writeFileSync(new URL(name + ".html", into), cut.order(doc, Number(n)));
  writeFileSync(new URL(name + ".json", into), cut.products(JSON.parse(readFileSync(products, "utf8"))));
}
writeFileSync(new URL("list.html", into), cut.list(load(listPath), numbers));
