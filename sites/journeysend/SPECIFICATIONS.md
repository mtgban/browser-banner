# BANner for Journey's End Games: specification

What the extension does on Journey's End Games, what it reads, and the rules
it keeps. Every fact about the pages here was read on 2026-11-30, off a
signed-in account's three orders, 2, 37 and 54 lines, each saved with every
line drawn, the catalogue's answer for their 93 products, and the order
list; the history's walk was run on that list, live.

## 1. What it is

A content script on `https://account.journeysendgames.com/*`, the shop's
Shopify customer account pages, with the panel every store shares (the "JE
BANner" heading, a mark, a drawn tooltip, one row of controls). On the
order list, `/orders`, it saves the order history as CSV, one line an order
(section 5); on an order, `/orders/<id>`, it sends the order's Magic singles
to BAN or saves them as CSV (section 4). The pages are one app that changes
its address without loading, so the script runs on every account page and
puts up the panel the address calls for, looking at it twice a second. On
the storefront it runs on the cart alone, `journeysendgames.com/cart`
(section 7).

## 2. The pages

- **An order's page** is drawn by the app after it loads; its HTML holds
  none of the order. The order's lines come from a Shopify API the app asks
  with a token of its own, which nothing here asks for. So the order is read
  as drawn.
- **The order list** draws 50 orders, newest first, and a "Load more"
  button while there are more. Each order is a card: a heading, the first
  few titles, a status ("Confirmed", "Delivered Jun 5") and a link reading
  `#<number>` to `/orders/<id>`, labelled "View order #<number>, <status>,
  <total>". It shows no date.
- **The heading** of an order is `Order #<number>`, the shop's number, not
  the id in the address. The line after it is the order's status and date,
  `Confirmed May 29`: the app writes the year only for another year's date,
  `Jun 5, 2025`. A heading `Fulfillment status: <status>` follows.
- **The lines** are a `[role=table]` labelled by a heading reading "Order
  items": a row of `[role=columnheader]`s (seen from 2026-12-22), then one `[role=row]` a line, with three `[role=cell]`s: a link to the
  product, `journeysendgames.com/products/<handle>`, holding "Quantity" and
  the count; the product's title in a `span`, then, for a line of more than
  one copy, the price each, `$0.50/ea`, and any discount code with its
  amount; and the line's amount, `$5.00`, or, under a discount, the amount
  before it struck through (`s`) and the amount after.
- **"Show more"** draws 15 more lines a press; the app draws 15 at first.
- **The totals** are a second table, labelled "Order totals": `Subtotal ·
  <n> items` and its amount, Shipping, Total (`USD$128.85`), and Refunded
  (`-$25.00`) where there was a refund. In all three orders the subtotal's
  amount is the lines' amounts after discounts. Its items are not the
  shop's: the app counts the copies of the lines it has drawn, 37 for an
  order of 114 until "Show more" draws the rest.
- **Moving the app** from one order straight to another, it draws the new
  heading over the old order's lines and totals for a moment; moving it to
  the list first, the next order is drawn whole in one step.
- **The account** (contact, address, payment, delivery) is the rest of the
  page; none of it is read.

The pages carry `Cross-Origin-Opener-Policy: same-origin-allow-popups`, so
the tab Send to BAN opens can be heard, and a `Content-Security-Policy`
whose `connect-src` lets them ask the shop's Storefront API
(`journey-s-end-cafe.myshopify.com`) and refuses any other site.

## 3. The catalogue

Each line's product is asked of the shop's Storefront API, by handle, 50 to
a query, with no cookie and no token: its `productType` and `tags`. The
API's version is in the address; Shopify supports one for twelve months, and
`tests/repo.test.js` fails once it is over nine months old. A Magic
single's type is `Magic the Gathering Single`; the gifts the shop adds are
untyped. A tag `Link Product Tid: <n>` is the product's TCGplayer id, on 28
of the 91 singles; every one named, on Scryfall, the card, set and treatment
the title names. Other tags (`Set:`, `Condition:`, `Language:`, `Style:`)
are on some products only and are not read. A handle the API does not list
is a product the store no longer lists.

## 4. An order's cards

Read from the page on the click, after pressing "Show more" until it goes;
a press that draws nothing in ten seconds stops the read. The lines must
come to the subtotal's items and amount, or nothing is read: a list not
wholly drawn would pass for the order. Since the app counts the items from
the lines drawn, the amount is the check that holds. A line whose count,
title or amounts do not read is counted; the items are checked whenever
every count reads. Beside such a line the others may come to less than the
subtotal, and the panel then gives both amounts, but never to more. How the
page prints a line that costs nothing was not seen: one reading `Free`, as
Shipping does, is a line that does not read, and takes nothing from the
amount.

One line per Magic single, in the page's order: TCGplayer Product ID, Name,
Set, Variant, Finish, Condition, Language, Quantity, Price, Title, headed so
mtgban's upload reads each (the id by "tcgplayer product" and "id");
Language and Title are read by no rule. `split.js` takes the title, `Name (Variant)... (Set)
Grade [Foil] [Language]`, apart:

- **Set** is the last group, **Variant** the groups before it, nested ones
  whole. A World Championship Decks card's name carries its year, player and
  set, `Ball Lightning - 1998 Ben Rubin (5ED)`: the set becomes `World
  Championship Decks 1998` and the player and set go to Variant.
- **Condition** is the grade in the upload's word: Near Mint NM, Light Play
  SP, Medium Play MP, Heavy Play HP, Damaged / Poor PO. A grade not known is
  no single's.
- **Finish** is Foil, Etched (`Etched Foil`, or Foil with Etched in the
  variant) or Nonfoil. An etched card carries `Etched` in Variant too, since
  the upload reads no etched finish from the Finish column: through
  `internal/docparse`, with the 2026-12-16 datastore, `Counterspell`,
  Modern Horizons 2, `Retro Frame` with no id is the nonfoil 267, and
  `Retro Frame Etched` the etched one.
- **Language** is a word after the finish, or empty.

Price is a copy's price as the page lists it, before any discount code:
the price each where the page gives one, or the line's amount for one
copy; failing both, the amount over the count where that is whole cents,
and empty and counted where it is not. Left out and counted: a product
that is not a Magic single, a product the store no longer lists, and a
title that does not split.

Measured through mtgban-website's `internal/docparse` against the
2026-11-25 datastore, the 91 singles of the three orders all resolve, with
the id column and without it, and the 28 with an id resolve to the same
printing both ways.

Send to BAN first loads every line, counting them in the panel's heading,
then opens mtgban's `/upload/handoff` and hands it the CSV once the
catalogue has answered. The order has to load first because the new tab
hides it, and browsers slow a hidden page's timers to about one a second.
A 143-line order (2026-12-22) loaded in 1.9 seconds with its tab in front.
A click may only open a tab for a few seconds
(`navigator.userActivation`); if loading takes longer, no tab opens and the
panel asks for a second click.

## 5. The order history

One line per order: Order Number, Order Date, Status, Items, Subtotal,
Shipping, Taxes, Discount, Total and Refunded, in dollars, newest first. The
range is the other stores': the last 30, 90 or 120 days, every year, or one
year back to 2015. The file is `journeysend-orders-<range>.csv`.

The list says nothing of dates or amounts, so the history presses "Load
more" until the list holds every order, refuses a list whose numbers do not
fall (sorted otherwise than newest first), then shows each order in turn,
`WALK` apart: the app is moved to the list, then to the order, as its own
links move it (the address replaced in place and the app told, section 2, so
the tab's Back is left where it was), and the
order is read once its heading and totals are drawn and "Show more" has
drawn every line. It stops at the first order older than the range. An
order that does not draw in fifteen seconds stops the walk and saves
nothing; the app is moved back to the list at the end, or on Escape.

- **Date** is the line under the heading, this year's where it has no year.
  An order whose date does not read is left out and counted.
- **Status** is the fulfillment status, or the word before the date where
  there is none.
- **Items** are the copies, counted once every line is drawn.
- **Amounts** are the totals table's, read where every label is one of
  Subtotal, Shipping, Taxes, Discount, Total and Refunded, every amount
  reads, Subtotal, Shipping and Taxes less Discount come to Total, and the
  lines come to the subtotal. Otherwise they are empty and the panel names
  the order and why. Free is nothing; Refunded is what came back. Refunded and
  Discount print as a minus and no other does; one printed otherwise does
  not read. Rows of one label are added up.

## 6. The panel

A range picker and Download CSV on the list; Send to BAN and CSV on an
order. While the history walks the orders its panel stays up, the heading
counting the orders as they are shown. What finished work has to say is on
the tooltip. Escape stops a read. Moving to another order starts the
order's panel afresh.

## 7. The cart

A content script on `https://journeysendgames.com/cart*`, putting the panel
up on `/cart` alone: Send to BAN and CSV, the cart read afresh on each
click from the shop's own cart endpoint, `/cart.js`, with the visitor's
session. The storefront sits behind Cloudflare, which the visitor's browser
has passed by the time the page shows; the page carries no
`Cross-Origin-Opener-Policy` and no `connect-src`.

`/cart.js` answers with the cart's `currency` and its `items`, each with
`handle`, `product_title` (the title as the order prints it; `title` is
HTML-escaped, `Slayers&#39; Stronghold`), `product_type`, `quantity` and
`price`, a copy's price in cents before discounts. Those are read into an
order's rows and go through section 4 unchanged: the catalogue asked for
each handle's type and TCGplayer id, the title split, the same columns.
Price is the cart's, in dollars; a cart in another currency has every price
empty, and the panel says so. A line whose count or price is not a whole
number is counted. The file is `journeysend-cart-<yyyy-mm-dd>.csv`.

Read live on a cart of two singles put in for the purpose and taken out
again: both read, with their TCGplayer ids, the catalogue answering the
storefront's origin as it answers the account's.

## Not yet

- **Other games and sealed product.** Left out; no rule reads them yet.
