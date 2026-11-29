// Cuts tests/fixtures/ from CardTrader's saved order JSON, locally only:
//
//   bun sites/cardtrader/scripts/cut-fixtures.mjs <buyer_done.json> <order.json>
//
// The first is a page of the Done tab, the second an order holding every
// kind of item the fixture picks. scripts/cut.js says what each keeps.

import { readFileSync, writeFileSync } from "fs";

const [listPath, orderPath] = process.argv.slice(2);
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
