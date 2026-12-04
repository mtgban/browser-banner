// Cuts tests/fixtures/ from CardTrader's saved order JSON, locally only:
//
//   bun sites/cardtrader/scripts/cut-fixtures.mjs <buyer_done.json> <order.json> [<products.json> <expansions.json> [<cart.html>]]
//
// The first is a page of the Done tab, the second an order holding every
// kind of item the fixture picks, then, where given, the API's
// /products/export and /expansions, and a saved cart page, /cart/edit.
// scripts/cut.js says what each keeps.

import { readFileSync } from "fs";
import { cutter } from "../../../scripts/cut.mjs";

const [listPath, orderPath, productsPath, expansionsPath, cartPath] = process.argv.slice(2);
const { cut, write } = cutter("cardtrader");
const json = (value) => JSON.stringify(value, null, 1) + "\n";

const DATES = cut.DATES;

const page = JSON.parse(readFileSync(listPath, "utf8"));
write("list.json", json(cut.list(page, DATES)));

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
write("order.json", json(cut.order(order, 0, DATES[0], picks)));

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
  write("inventory.json", json(inventory));
  const all = JSON.parse(readFileSync(expansionsPath, "utf8"));
  const sets = cartPath ? cartProps().subcarts.flatMap((s) => s.cart_items.map((i) => i.expansion_translated_name)) : [];
  write("expansions.json", json(cut.expansions(all, inventory, sets)));
}

// The cart page's props, as the app's element carries them, cut.
function cartProps() {
  const page = readFileSync(cartPath, "utf8");
  const found = /data-react-class="EditCartApp" data-react-props="([^"]*)"/.exec(page);
  const unescape = (text) => text.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  return JSON.parse(unescape(found[1]));
}

if (cartPath) {
  write("cart.json", json(cut.cart(cartProps())));
}
