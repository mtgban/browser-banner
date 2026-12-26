# BANner for CardTrader: specification

What the extension does on CardTrader, what it reads, and the rules it
keeps. Every fact here was read on 2026-11-29 off a signed-in account with
348 Done orders, 2018 to 2026, and 1,257 listings: every page of its Done
tab, 34 of its orders, one of each of its Lost and Cancelled tabs, a saved
page of its orders, its profile, and the API's export of its listings.

## 1. What it is

A content script on `https://www.cardtrader.com/*/orders*`, with the panel
every store shares (the "CT BANner" heading, a mark, a drawn tooltip, one
row of controls). Its row is a range, *Download CSV* for the Done tab
(section 3), and *Load ids* (section 6), *Send to BAN* and *CSV* for the
order the page shows (section 4), whichever tab that is. Another, on
`https://www.cardtrader.com/*/users/*`, puts *Load ids*, *Send to BAN* and
*CSV* for everything the account lists on its own profile (section 7), and
a third, on `https://www.cardtrader.com/*/cart/edit*`, the same for the
cart (section 8).

## 2. The pages

- **The orders are one app** (`data-react-class="OrdersApp"`) under a locale,
  `/en-EU/orders/<tab>`, the tabs `buyer_hub_pending` (CT Zero),
  `buyer_presale`, `buyer_paid`, `buyer_sent`, `buyer_arrived`,
  `buyer_done`, `buyer_lost` and `buyer_cancelled`, and the sales' own.
  Opening an order changes the address to `/en-EU/orders/<id>` without a
  load, and the app fetches `/en-EU/orders/<id>.json`. On a tab's own
  address the first order is open, its row `tr.orders__row--active`,
  `id="order-<id>"`.
- **A tab's orders** are `/en-EU/orders/<tab>.json?page=<n>`: `orders`, fifty
  a page, newest first, a page past the last empty; `order_counts`, how many
  each tab holds; and `order`, the first in full. The tab's range select
  sends `filter[created_at_date_gteq]=<YYYY-MM-DD>`, and `order_counts` then
  counts the range. `filter[created_at_date_lteq]` is not read: the tab
  answers with every later order too.
- **An order** has `code`, its date and six letters and digits
  (`20261105ajukfd`), `state`, `created_at`, `size` (every copy in it), the
  seller as `other_user.username`, its amounts in the currency the buyer
  paid in (`buyer_subtotal_cents`, `order_shipping_method.buyer_price_cents`,
  `buyer_total_cents`) and in CardTrader's own (`subtotal_cents`,
  `total_cents`, in dollars, but in euros on the 163 orders up to
  2019-04-19), and `buyer_safeguard_fee_amount_cents` and
  `buyer_ct_zero_fee_amount_cents`, each with its currency, dollars where
  it is zero.
- **An order's items**, `order_items` of `/orders/<id>.json`: `game_id`
  (Magic is 1; Yu-Gi-Oh! 4, Pokemon 5, Lorcana 18, Riftbound 22 and Gundam
  23 were in the same orders), `quantity`, `buyer_unit_price_cents` and its
  currency, `deleted_at`, `free_from_order_item_id` on a free item at 0,
  `properties_hash` (`condition`, `mtg_language`, `mtg_foil`,
  `collector_number`, as "058", "58★" or "T 12/16"), and `blueprint`: `id`,
  `name`, `version` ("Borderless", "Display Commander", "" or none),
  `category_id` (1 single, 2 token, 3 oversized; 9 books and 13 boxed sets
  were in the same orders) and `expansion` (`id`, `code`, `name`). No item
  carries a Scryfall, TCGplayer or Cardmarket id, nor does
  `/en-EU/cards/<id>.json`; the order's *Download Excel* carries the same
  columns as the JSON. CardTrader's API does (section 6).
- **Every order adds up**: the quantities to `size`, the items to the
  subtotal paid, and the subtotal and shipping to the total. The fees, on
  14 of the 348, are charged apart from the total.

## 3. The Done tab as CSV

The range is a year, every year, or the last 30, 90 or 120 days. The tab
is read from the range's first day (none for every year), a page at a time,
`PACE` apart, until a page of fewer than fifty or every order counted; it
must then have read every order `order_counts.buyer_done` counts, or
nothing is saved. A year keeps the orders created in it, the tab having
sent the later ones too. An order whose `created_at` does not read is left out of
any range and counted on the panel. An answer that is not JSON, or holds no
orders or count, and a 401, say to sign in; what a signed-out visitor is
answered with was not seen.

One line per order, newest first: `Order` (its code), `Date`
(`created_at`'s day), `Seller`, `State`, `Cards` (`size`), then `Subtotal`,
`Shipping`, `Fees` and `Total` in `Currency`, the one paid in, and `Total
USD` where CardTrader's own total is in dollars. An order whose amounts are
in two currencies, or in one not known to have two decimals (section 4), or
whose subtotal and shipping are not its total, has its amounts left empty
and is named on the panel. A seller's name that
opens with `=`, `+`, `-`, `@`, a tab or a CR is written with a leading `'`,
so a spreadsheet does not run it as a formula; a seller names their own
account.

## 4. The order shown

The order shown is the one the address names, or else the list's active
row. *Send to BAN* opens mtgban's `/upload/handoff` on the click and hands
it the lines once the order is read; *CSV* saves them. A cancelled order is
refused.

One line per item with copies, in the order's order, led by `Scryfall or
TCGplayer ID` (section 6), the id kept for its blueprint: every Magic item,
sealed products too, which mtgban's upload sorts from the singles; other
games counted apart; a removed item counted. `Name`, `Set` (the
expansion's name), `Variant` (the collector number, then the version),
`Finish` ("Foil" or empty), `Condition` (NM, SP, MP, HP or PO; CardTrader's
"Played" is HP), `Language`, `Quantity`, `Price`, a copy's dollars, then
what a copy cost in the currency paid (headed by its code), `Set Code` and
`Blueprint`. The upload reads neither `Language` nor those last three.

A copy's dollars are its price paid times the order's `subtotal_cents`
over `buyer_subtotal_cents`, rounded to the cent, or the price itself
where the buyer paid in dollars. Where the items do not add up to the
subtotal paid, or the order names no dollar amount (the euro orders up to
2019-04-19), the prices are empty and the panel says why.

Every amount seen was in euros or dollars, in cents. The amounts of a
currency not in `HUNDREDTHS` (`src/order.js`), the ones with two decimals,
are left empty in its own column wherever it is written, here, in the
history and in sections 7 and 8, and the panel says so: whether CardTrader
counts yen in hundredths is not known. The dollars, a ratio, still stand.

Run through mtgban's upload (`internal/docparse`, datastore of
2026-11-19), the 1,112 distinct Magic lines of the 34 orders resolve to a
printing but 48, and with `Set` as the expansion's code instead, but 79,
never to another printing. The 48 are mostly promos, numbered "136" where
mtgban's list numbers them "136s" and "136p", and tokens numbered
"T 12/16".

## 5. The panel

It is up on every orders address and follows the app: every half second it
looks for the order shown, and Send to BAN and CSV are off while there is
none. Escape stops what runs.

## 6. Ids

CardTrader's API (`https://api.cardtrader.com/api/v2`) wants the account's
own token, which its API page, `/en-EU/docs/api/full/reference`, shows the
signed-in visitor in `textarea#token`; the API answers a request from
`www.cardtrader.com` with it. `/blueprints/export?expansion_id=<id>` lists
an expansion's blueprints with `scryfall_id`, `tcg_player_id` and
`card_market_ids`; `/blueprints/<id>` carries none of them. Its
documentation allows 200 requests per 10 seconds in all, and the browser's
preflight for the token's header counts: four exports at once, started as
soon as each could, drew a 429 on a preflight after 9 seconds, which the
browser reports only as "Failed to fetch".

A line's id is its blueprint's `scryfall_id`, or its `tcg_player_id` where
that is empty; mtgban's upload reads both in one column. *Load ids* reads
the order shown and asks for the expansions whose blueprints are not kept,
or for all of the order's where every one is, `API_AT_ONCE` (4) at a time,
each started `API_GAP` (150 ms) after the last; each expansion's ids, "" for a blueprint with neither, are kept in
localStorage (`banner-cardtrader-ids`) as it answers, with the token
(`banner-cardtrader-token`). A token is kept with the name of its account,
the one profile the account menu links to (section 7), on the API page or
else on the page in front, and is used only where the page in front names
the same one; where no page names an account it is read on each click that
asks the API, and not kept. A token the API refuses is read again once.
All the API is asked for are lists, and any other answer fails as a refused
one does, so no blueprint is kept as having no id on its word.
*Send to BAN* and *CSV* carry the ids kept and ask the API nothing; the
panel counts the lines with none loaded and the lines CardTrader names no
id for. Once an order is read with every id kept, by any of the three, the
button says *Refresh ids* on it, as Card Kingdom's *Load prices* says
*Refresh* once its list is loaded; another order it has not read so says
*Load ids*.

The account's largest order, 493 Magic lines of 187 blueprints in 124
expansions, asked 124 exports, 41.6 MB, in 21 seconds (71 one at a time,
250 ms apart); its CSV with the ids kept took a second. 459 lines have a
Scryfall id and 26 more a TCGplayer id. Through mtgban's upload they
resolve to 488 printings, against 474 with the Scryfall ids alone and 459
by name. The Scryfall ids agree with the name on 436 lines, find 15 promos
the name does not (CardTrader's "136", mtgban's "136p"), and differ on 8,
where the id is the right printing each time (an Unfinity attraction's
201d, Warhammer's surge foil 69★, promo pack cards CardTrader shelves under
the pack's set). The TCGplayer ids find the tokens ("T 12/16") and more
promos, and agree with the name wherever it resolves but one Wilds of
Eldraine promo the name takes for a Modern Masters printing.

## 7. Your items

*My items*, in the account menu (`.dropdown-menu`, and the side menu on a
phone), opens the account's profile, `/en-EU/users/<name>`, with an *Edit*
on each listing. Another account's profile has the same menu, linking to
the visitor's own; it never links to the profile it shows. So the panel is
up on a profile the menu links to, the menu's *Log out*
(`/users/sign_out`, sent with `data-method`) aside. The profile's filters
and pages are its own; the panel reads none of them.

The API's `/products/export` lists every product the token's account has
for sale, in one answer: 1,257 products, 642 KB, in 0.6 seconds (its
documentation allows a large inventory minutes, so the wait is
`INVENTORY_WAIT`, 180 s). A product has `name_en`, `quantity`,
`price_cents` in `price_currency` (the account's, every product the same),
`game_id`, `category_id`, `blueprint_id`, `expansion` (`id` alone),
`properties_hash` (`condition`, `mtg_language`, `mtg_foil`,
`collector_number` as an order's), `graded`, and the seller's own
`description`, `tag` and `user_data_field`, which are not read. No
product names its expansion, nor a Scryfall or TCGplayer id; `/expansions`
lists every expansion of every game (3,928, 283 KB, 0.6 seconds) with `id`,
`code` and `name`, and names all 114 of the account's.

*CSV* and *Send to BAN* ask for both, one after the other, and make an
order's lines (section 4) of the products with copies: every Magic one,
sealed too, other games and graded copies (`graded`, none on the account)
counted apart, since a graded copy's line would read as a raw one. `Variant` is the collector number
alone, the export naming no version. The currency column is the listing
price; `Price`, in dollars, is that price only where the account lists in
dollars, and empty otherwise, since nothing gives a rate. *Load ids* reads
the products and asks for their expansions as an order's do (section 6),
the ids kept with the orders'.

On the account's 1,257 products, *CSV* took 1.6 seconds; *Load ids*, from
nothing kept, asked 114 expansions in 18 seconds, and *CSV* then took 0.9.
1,205 lines have an id, 44 of them TCGplayer's; of the 52 without, 50 are
sealed products, and the others a Legends card in Italian and a convention
exclusive CardTrader names no id for.

## 8. The cart

The cart is `/en-EU/cart/edit` (`/en-EU/cart` is a 404), an app
(`data-react-class="EditCartApp"`) that fetches nothing on load: its
`data-react-props` hold `currency` (the buyer's) and `subcarts`, one to a
seller with its `cart_items`, beside the account (`currentUser`, with its
birthday and payment methods), which is not read. An item has
`blueprint_id`, `translated_name`, `expansion_translated_name`, `version`
(or null), `quantity`, `price_cents` (a copy's, in `currency`) and
`properties`, a list of `{ property: { name }, value }` whose values are
strings (`mtg_foil` is "true" or "false"). No item names its game, nor its
expansion's id or code. The API's `/cart` carries less: a product's id and
English name, and a line's total.

*Send to BAN* and *CSV* read the page again, so the cart is the one
CardTrader holds and not the one the page loaded with, and make an order's
lines (section 4) of the items with copies. An item's game is the one its
`<game>_language` property names (`mtg_language`, `pokemon_language`),
which every one of 1,754 Magic items read across the saved orders and the
inventory carries but a Planar Die; Magic goes, other games and items
naming none are counted apart. `Set Code` is empty, and the currency
column is a copy's price; `Price`, in dollars, only where the cart is.

*Load ids* reads the page, then gives each line the Magic expansion of
the API's `/expansions` with its set's name (no two of the 802 share one,
and the cart names them as the API does under `/en-EU`), and asks for its
ids as an order's do (section 6). A line whose set the API does not list is
counted on the panel, by *CSV* and *Send to BAN* too while the page is open.

The account's cart, two Magic items from one seller, reads whole: *CSV*
took 0.6 seconds, and *Load ids*, one expansion, 1.6, after which both
lines carry their Scryfall ids.

## Not yet

- Other games: they are counted, not sent.
