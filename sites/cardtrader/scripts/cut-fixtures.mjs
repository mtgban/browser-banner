// Cuts tests/fixtures/ from CardTrader's saved order JSON, locally only:
//
//   bun sites/cardtrader/scripts/cut-fixtures.mjs <buyer_done.json> <order.json> [<products.json> <expansions.json> [<cart.html>]]
//
// The first is a page of the Done tab, the second an order holding every
// kind of item the fixture picks, then, where given, the API's
// /products/export and /expansions, and a saved cart page, /cart/edit.
// scripts/cut.js says what each keeps.

import { readFileSync, writeFileSync } from "fs";

const [listPath, orderPath, productsPath, expansionsPath, cartPath] = process.argv.slice(2);
const into = new URL("../tests/fixtures/", import.meta.url);
eval(readFileSync(new URL("./cut.js", import.meta.url), "utf8"));
const cut = globalThis.CTCUT;

// DATES are made up, newest first, two to a year, and one more in 2026.
const DATES = ["2026-11-05", "2026-10-05", "2026-05-21", "2025-12-30", "2025-03-11", "2024-11-02", "2024-01-15", "2023-07-20", "2023-02-01", "2019-06-30", "2018-03-28", "2018-01-02"];

const page = JSON.parse(readFileSync(listPath, "utf8"));
writeFileSync(new URL("list.json", into), JSON.stringify(cut.list(page, DATES), null, 1) + "\n");

// The order's items, one of each kind the scripts tell apart.
const order = JSON.parse(readFileSync(orderPath, "utf8"));
const items = order.order_items;
const magic = (i) => i.game_id === 1 && i.blueprint.category_id === 1 && !i.free_from_order_item_id;
const props = (i) => i.properties_hash || {};
const kinds = [
  (i) => magic(i) && !props(i).mtg_foil && props(i).condition === "Near Mint" && i.blueprint.version,
  (i) => magic(i) && props(i).mtg_foil && props(i).condition === "Slightly Played",
  (i) => magic(i) && props(i).condition === "Moderately Played",
  (i) => magic(i) && props(i).condition === "Played",
  (i) => magic(i) && props(i).mtg_language && props(i).mtg_language !== "en",
  (i) => i.game_id === 1 && i.blueprint.category_id === 2,
  (i) => i.game_id === 1 && i.blueprint.category_id === 3,
  (i) => i.game_id === 1 && !!i.free_from_order_item_id,
  (i) => i.game_id === 1 && ![1, 2, 3].includes(i.blueprint.category_id),
  (i) => i.game_id === 18,
  (i) => i.game_id === 5,
];
const picks = [];
for (const kind of kinds) {
  const found = items.find((i) => kind(i) && !picks.includes(i));
  if (found) picks.push(found);
  else console.error("no item of kind", kinds.indexOf(kind));
}
writeFileSync(new URL("order.json", into), JSON.stringify(cut.order(order, 0, DATES[0], picks), null, 1) + "\n");

// The inventory's products, one of each kind the scripts tell apart.
if (productsPath && expansionsPath) {
  const products = JSON.parse(readFileSync(productsPath, "utf8"));
  const single = (p) => p.game_id === 1 && p.category_id === 1;
  const ph = (p) => p.properties_hash || {};
  const sorts = [
    (p) => single(p) && !ph(p).mtg_foil && ph(p).condition === "Near Mint" && ph(p).mtg_language === "en" && p.quantity > 1,
    (p) => single(p) && ph(p).mtg_foil,
    (p) => single(p) && ph(p).condition === "Slightly Played",
    (p) => single(p) && ph(p).condition === "Moderately Played",
    (p) => single(p) && ph(p).condition === "Played",
    (p) => single(p) && ph(p).condition === "Poor",
    (p) => single(p) && ph(p).mtg_language && ph(p).mtg_language !== "en",
    (p) => p.game_id === 1 && p.category_id === 3,
    (p) => p.game_id === 1 && p.category_id === 5,
    (p) => p.game_id === 1 && p.category_id === 13,
  ];
  const chosen = [];
  for (const sort of sorts) {
    const found = products.find((p) => sort(p) && !chosen.includes(p));
    if (found) chosen.push(found);
    else console.error("no product of kind", sorts.indexOf(sort));
  }
  const inventory = cut.inventory(chosen);
  writeFileSync(new URL("inventory.json", into), JSON.stringify(inventory, null, 1) + "\n");
  const all = JSON.parse(readFileSync(expansionsPath, "utf8"));
  const sets = cartPath ? cartProps().subcarts.flatMap((s) => s.cart_items.map((i) => i.expansion_translated_name)) : [];
  writeFileSync(new URL("expansions.json", into), JSON.stringify(cut.expansions(all, inventory, sets), null, 1) + "\n");
}

// The cart page's props, as the app's element carries them, cut.
function cartProps() {
  const page = readFileSync(cartPath, "utf8");
  const found = /data-react-class="EditCartApp" data-react-props="([^"]*)"/.exec(page);
  const unescape = (text) => text.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  return JSON.parse(unescape(found[1]));
}

if (cartPath) {
  writeFileSync(new URL("cart.json", into), JSON.stringify(cut.cart(cartProps()), null, 1) + "\n");
}
