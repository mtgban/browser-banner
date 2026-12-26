# BANner for ManaPool: specification

What the extension does on ManaPool, what it reads, and the rules it keeps.
Every fact about ManaPool here was read off a signed-in buyer's account on
2026-11-23, and the order page's data (section 3.1) on 2026-11-26.

## 1. What it is

A content script on `https://manapool.com/*`, with the panel every store
shares (the "MP BANner" heading, a mark, a drawn tooltip, one row of
controls). On the order history, `/settings/orders`, it saves the orders as
CSV, one line per order. On an order, `/settings/orders/<id>`, it sends the
order's cards to BAN or saves them as CSV, and on one of its packages,
`/settings/orders/suborder/<id>`, that seller's alone (section 6). In the
cart, `/cart`, each seller gets Remove seller and Only this seller, and the
panel puts back or clears what Only this seller set aside (section 5).

## 2. The buyer API

ManaPool serves a buyer API, the one go-mtgban's `cmd/manapoolOrders`
reads with an access token. From a ManaPool page it answers the session the
page already has: a same-origin request, so no permission and no token.

- `GET /api/v1/buyer/orders?limit=&offset=&since=` lists orders oldest
  first, at most 100 at once, `since` an ISO time. Each order has `id`,
  `order_number`, `created_at` (UTC), `subtotal_cents`, `shipping_cents`,
  `tax_cents`, `total_cents`, and `order_seller_details`: one entry per
  seller's suborder, with `seller_username`, its own `order_number`
  ("800917-2803072"), `shipping_cents` and `item_count`.
- Signed out, it answers 401.

An order's `total_cents` is its subtotal, shipping and tax and nothing
else. The order page's total adds ManaPool's fee on singles, and on a
"Gathered" order, consolidated at ManaPool's hub, its Gather fee; the API
gives neither, nor any refund in money (section 3.1). A Gathered order
charges less shipping than its sellers' own shipping adds up to.

## 3. The order history

One line per order, its suborders folded in: Order Number, Order Date (the
browser's own time, as ManaPool's page shows it, "2026-11-21 03:00"),
Sellers (each seller's name, joined by "; "), Packages (the suborders),
Items (their item counts added up), Subtotal, Shipping and Tax as the API
gives them, and Fees, Total, Refunded and Net from the order's page
(section 3.1), all in dollars. Newest first. An order missing any of the
API's, or with a suborder missing its seller's name or its item count, is
left out and counted. When no order could be read at all, the panel fails
and says how many, rather than that there are none. When the first seller's
name opens with `=`, `+`, `-`, `@`, a tab or a CR, the column is written
with a leading `'`, so a spreadsheet does not run it as a formula; a seller
names their own account.

The range is the other stores': the last 30, 90 or 120 days, every year, or
one year back to 2024, when ManaPool's first orders were placed. The API
is asked from the range's first day, in the browser's time, and the lines
are kept to the range again on arrival. It pages 100 at a time, waiting
`PACE` before each request after the first, each from where the last one's
orders ended, until an answer comes back empty: the API states no count, so a
short one is not taken for the last. An order listed twice means the list
moved, and nothing is saved. Then each order in range has its page's data asked for, newest
first, `PACE` before each, the heading counting them ("order 3/12"). The
file is `mp-orders-<range>.csv`. A refused answer saves nothing and says
why; a 401, or a page's data sending the visitor to sign in, says to sign
in. Escape stops the read.

What is read is kept until the page loads again, leaving the order history
and coming back included: each listing, and the charges of each order whose
page read whole. Download CSV again, for the same range or one inside a
range already listed, asks nothing. A range further back is listed again,
and only the orders not yet charged have their pages asked for; an order
whose page did not read is asked again. A listing stopped before its last
page keeps nothing; one already read is kept, with the charges read before
the stop.

Run in a signed-in account's own ManaPool page, 25 orders to a request, the
reader took 61 orders in three requests 1.4 seconds apart, all whole, every
order number once and every total its subtotal, shipping and tax; 14 were
split between sellers. The order history lists the same 61, 50 and 11.

### 3.1 Fees and refunds

`GET /settings/orders/<id>/__data.json` is the data ManaPool's order page
loads when it is reached without a load: SvelteKit's, one JSON line of
nodes and then a line per promise it resolves. The first nodes are the
layouts', with the visitor's session and account; the page's own node is the
one whose top level has `order` and `orderReportsBySellerOrderId`, the
fourth on every order read. Its values are flattened into one array: each
reference is an index into it, and a Map, a Date or a promise is an array
headed by its name (`["Map", k, v, ...]`); those three are the only kinds
seen. Signed out, it answers `{"type":"redirect","location":"/auth?..."}`.

- `order` has `subtotalCents`, `shippingCents` and `taxCents`, the API's own,
  and `buyerFeeCents` (the fee on singles) and `gatheredFeeCents` (0 unless
  Gathered). Fees is the two; Total is all five, which on all 62 orders of
  the account read is what was paid, `payment.amountCaptured` on the card
  and `payment.extraManaApplied` in Extra Mana, ten Mana to the cent. The
  order list's own Total is the card's part alone, so on an order paid
  partly in Extra Mana it is less: 8 of the 50 orders on one list page.
- `orderReportsBySellerOrderId` maps each suborder to its reports, and each
  report has `remediations`: what ManaPool did about it. A remediation's
  `refundCents` is a refund in money and `refundExtraMana` one in Extra
  Mana; one with neither and a `remedialOrderSellerDetailsId` opened a
  replacement order and returned no money. Refunded is every amount added
  up, the Mana's sum at ten to the cent, rounded once.

Where the API also states a refund, as `refunded_items[].refunded_cents`
or a replacement's `refunded_cents`, it is the same amount as the
remediations'. The remediations also state what the API does not: a Gathered
order refunded whole at the hub reads in the API as replacements that name
no card (section 6), and its remediation refunds the subtotal and the singles
fee. Refunded is left empty, and so is Net, and the panel counts the order:

- when a remediation states no amount and opens no replacement order. Older
  ones do ("refunded the package courtesy of ...", "refunded 50% of the
  card"), and nothing else says how much: 7 of the 62 orders.
- when the page has a Gathered order's own reports, `gatheredOrderReports`,
  which every order read had empty.

A refund recorded twice is twice in both the remediations and the API: one
order of $141.19, charged $141.19, shows two refunds of $141.19 made 0.3
seconds apart. Refunded is never more than Total. Net is Total less
Refunded. A page whose data does not read leaves Fees, Total, Refunded and
Net empty, and is counted.

## 4. Following the address

ManaPool moves between its pages without loading them, and a content script
runs only on a load. So the script runs on every ManaPool page and looks at
`location.pathname` twice a second: the order history, an order, a package and
the cart get their panels, any other path none, and leaving takes the panel
away and stops what it started. A redraw of ManaPool's page that takes the
panel, or the cart's seller buttons, puts them back.

## 5. The cart

ManaPool keeps the cart in the page's localStorage, `manapool-cart`:
`{ version, revision, cart: { entries }, changes }`, each entry a seller's
listing, `{ inventoryId, quantitySelected, source?, optimizerTouched }`,
and each change `[inventoryId, delta, source, optimizerTouched]`. The page
sends the changes to its server (`synchronize_cart_items`) only while it
has focus, and takes the server's cart back. It listens for `storage`
events on the key and checks nothing but the key and the new value.

The cart page lists each seller's items as a `ul` of `li` under one
seller's links, the seller named in an `h3`. An item shows its name, set,
finish and condition, and a quantity list (`aria-label="Update Quantity"`)
whose first option is "remove". No listing's id is on the page.

The buttons are drawn at the right of the row across a seller's section,
its name at the left: Remove seller red, Only this seller the panel's blue.
Where they do not fit beside the name they wrap under it.

- **Remove seller** takes each of that seller's items out in turn, through
  its own quantity list as a person would. ManaPool draws that list one of
  two ways. Where it is the browser's own `select`, its "remove" is picked,
  known by its word, and the select says it changed (read 2026-12-26 in a
  live cart of 20). Where it is a button that opens a list of ManaPool's
  own, it is by keyboard: focus, ArrowDown
  (the list opens with "remove" highlighted), Enter. The next goes as soon
  as the stored cart has lost exactly one listing, a few milliseconds on.
  The item and its list stay on the page some 0.3 s more, so each item's
  list is found by its own button's `aria-controls`, and the run ends once
  the items are off the page. Taken out this quickly, ManaPool asks for one
  new checkout preview for the lot; a second apart, for one each.
  None of ManaPool's own lists is seen: while a run goes the root carries
  `ban-quiet`, and every `role="listbox"` under it is transparent and out
  of the cursor's way, which would otherwise move the highlight off
  "remove". The class stays until the last list is off the page. The list
  is a `div[role="listbox"][data-select-content]` in a floating wrapper on
  `body`, drawn some 8 ms after ArrowDown, and hidden it still opens with
  "remove" highlighted (read 2026-11-29 in a live cart, opened and closed
  with Escape).
- **Only this seller** takes every other seller's items out the same way,
  and keeps each listing the stored cart lost, with its quantity, seller,
  name, set and tags, in localStorage beside it, `banner-manapool-stash`.
  Only that seller is left to check out. Where the page shows an item whose
  seller does not read, or nothing from that seller any more, it says so and
  takes nothing out. A listing set aside again is in
  the stash once, with the larger of the two quantities: they are not added
  up, since the cart may have held the very copies in stash, put back and not
  yet synced.
- **Put back** writes the kept listings into the stored cart as changes,
  as ManaPool's own add queues them, and announces the write as another
  tab's would be; the page syncs them from their own sellers. A listing the
  cart already holds is left out. It then waits until the stored cart no
  longer carries those changes, ManaPool's sync having run; a listing the
  sync dropped is named, with its seller, as no longer listed. With no sync
  in 15 seconds (the page out of focus), the set-aside list is kept and
  Put back says so.
- **Clear**, in red beside it, forgets what is set aside once the visitor
  says yes to the browser's question, and leaves the cart as it is. Both
  are off while nothing is set aside or a run goes, and the panel counts
  what is set aside as "in stash", as TCGplayer's does.

- **Remove**, a red link on a line of its own above each item's *Save for
  later*, at the right, takes that item alone out the same way. The line
  goes in the item's `li`, before the row that holds *Replace/Modify* and
  *Save for later*; an item with no *Save for later* gets none. One
  listener on the page hears every item's Remove, since a redraw that
  copies an item copies the button without its listener. It does nothing
  while another run is going.

Under each seller's items, ManaPool offers its shipping, each option a
`label`. With a choice, the options are a radio group laid out as a grid,
each label `display: contents` with five cells: the radio (`data-value`
`first_class` for Letter, `ground_advantage` for Tracked), a help button,
the name, the price and a note ("est. 1-4 weeks", "usually faster"). For 15
or more cards Tracked is the only option, one label holding a row of the
name and the price. Either way the extension adds "picked for 15 or more
cards" in amber to the end of the Tracked label's last element: after the
note where there is a choice, after the price where there is none (read
2026-11-29, a live cart of 6 and a saved one of 17).

Remove seller reads the seller's items when clicked, since ManaPool may
have redrawn them since the buttons were drawn.

An item ManaPool does not take out in 3 seconds, a list with no "remove", or
a cart that lost more than the one listing stops the run and says which. An
item not taken out in time is watched for 15 seconds more: once it is off the
page and the cart has lost one listing alone, that listing is the item's, and
Only this seller keeps it in the stash like the others. Another removal ends
that watch, since it may be of the same item. Escape stops a run between
items: the panel says "stopping" until ManaPool has answered the removal under
way, which counts, and no other run starts before that. The extension's own
key presses do not count as the person's Escape.

Run in a signed-in account's cart of 7 listings from 6 sellers: an item
taken out through its list was its listing gone from the stored cart, and
put back it returned under the same seller at the same price, the cart
whole again after the page synced.

Run in a signed-out cart of 26 listings from 3 sellers: one seller's 24 were
out of the stored cart in 0.29 s and off the page in 0.39 s, the other 2
untouched, with one checkout preview asked for. Not timed signed in.

Signed in, ManaPool's own script (read 2026-11-24) syncs at most every 3
seconds, one sync at a time under a lock: it sends the changes queued so
far, and takes the answer as the server's cart with the changes queued since
added again. So a sync answered during a run, or after it, does not bring
back an item taken out meanwhile; one that fails puts its changes back in
the queue and leaves the stored cart as it is.

## 6. An order's cards

`GET /api/v1/buyer/orders/<id>` answers with the order, every seller's
suborder in `order_seller_details`: its `fulfillments` (the last one's
`status`, "shipped" or "refunded"), its `items` and its `refunded_items`.
An item has an `order_item_id`, `quantity`, `price_cents` each, a
`product` (`mtg_single` with a `single`: `scryfall_id`, `name`, `set`,
`number`, `finish_id` NF, FO or EF, `condition_id` NM, LP, MP, HP or DMG,
`language_id`), and maybe a `replacement`: `quantity`, `same_package`,
and a `product` that is null when it does not name the card.

One line per card received, seller by seller: Scryfall ID, Name, Set,
Number, Finish (Nonfoil, Foil, Etched Foil), Condition, Language, Quantity
and Price each in dollars, headed so mtgban's upload reads every column it
can. Price each is the item's `price_cents` with ManaPool's 4.2% buyer fee
on it, rounded to the cent: the rate go-mtgban's ManaPool scraper adds to
the listings. Nothing else is headed with "number", which it reads as the
collector number. Left out, and counted on the panel:

- **Refunded cards.** A refunded line names the item it refunds by
  `order_item_id`, and its quantity comes off that item; it is not a line
  of its own. A seller whose last fulfillment says "refunded" sent nothing,
  whatever its items say.
- **Replacements shipped on their own** (`same_package` false): they come
  as an order of their own, with their own page.
- **Replacements in the same package that do not name their card.** One
  that names its card is that card, for the quantity it replaced. ManaPool
  writes a card refunded at its hub with no replacement the same way: on a
  real Gathered order refunded whole, every item has such a replacement, its
  fulfillment says "shipped" and nothing is in `refunded_items`; the refund
  is only in the order page's own data. So the panel says these cards were
  replaced or refunded, ManaPool not saying which.
- **Sealed products**, which carry no Scryfall id, and any line that does
  not read whole. A refund that names none of its seller's items is such a
  line; an item refunded or replaced with no quantity stated is one too, and
  is left out whole.

ManaPool's own count of an order's items agrees with this on 8 of 10 real
orders, among them refunds, a seller refunded whole, and replacements of
each kind. On the other two, Gathered orders, it counts 5 unnamed
replacements as received; it does not on two other orders, so no rule
covers both, and those cards are left out and said.

The panel offers Send to BAN and CSV, and asks the API on the first click,
once. CSV saves `mp-order-<number>.csv`.

A package's page, `/settings/orders/suborder/<id>`, gets the same panel for
that seller's cards alone. The page links the order it is part of under its
heading, and that order's detail is what is asked for; the package is the one
suborder in it whose `id` is the page's, or whose `order_number` is the
heading's ("Package #797863-2793044"). A page that links no order, or an
order that does not list the package once, is said and nothing is saved. CSV
saves `mp-package-<number>.csv`.

A replacement a seller sends on its own has a package page too, headed
"Replacement or Remedial Order #2897500", that links no order: its alert
links the package it replaces ("This is a replacement or remediation for
this sub-order"). The buyer API answers 404 for the order its page data
names, and lists it only under the items it replaces: each such item's
`replacement` has `same_package` false and `separate_shipments`, one entry
per package it came in, with that package's `seller_order_id`, its
`order_number` ("828681-2897500") and the `quantity` it sent. So the panel
reads three things, PACE apart:

- the replacement's own `/settings/orders/suborder/<id>/__data.json`: the
  node with `order`, `orderItems` and `remediates`, whose `order.id` is the
  page's and whose `remediates` is the package its alert links. Its
  `orderItems` is a promise, resolved in the next line: each card with
  `quantitySelected`, `quantityOverride` (null), `priceCents`, `productType`
  and a `single` (`finish_id`, `condition_id`, `language_id`, and an `item`
  with `scryfallId`, `name`, `number` and `set.code`);
- the replaced package's page data, for its `order.buyerOrderId`;
- that order from the API.

A card is priced as what it replaces was paid, the item's `price_cents`
with the buyer fee: on the one replacement read, the page says 99 cents for
a card bought at 58. Where the items it replaces cost apart, a card takes
the price of the one with its own Scryfall id, and is unreadable without
one. The package is numbered as the order names it. A replacement whose
cards do not add up to the quantities the order names, that the order does
not name, or that has a report of its own, saves nothing; a card whose
`quantityOverride` is set does not read.

ManaPool sends `Cross-Origin-Opener-Policy: same-origin`, so a tab its pages
open on another site has no opener and no message reaches either way: the
handoff the other stores use cannot work here. Send to BAN reads the cards,
then opens mtgban's upload with them in the link's fragment, as
`#mtgban-handoff-rows=` and the list as JSON. mtgban's page takes a linked
list from any site, for a visitor whose account may upload, and checks no
referrer; its `handoff_origins` only name where a list came from, read off
the list's own `source`. The link is clicked whole, once the read is done,
with ManaPool's origin as its referrer; in Firefox a tab opened blank and sent
there after carries none. A browser lets a click open a tab for a few seconds,
and where the read took longer the panel says to press again. An address past
1,000,000 characters is not sent, since Firefox opens none past 1 MiB.
