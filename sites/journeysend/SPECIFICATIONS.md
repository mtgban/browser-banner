# BANner for Journey's End Games: specification

What the extension does on Journey's End Games, what it reads, and the rules
it keeps. Every fact about the pages here was read on 2026-11-30, off a
signed-in account's three orders, 2, 37 and 54 lines, each saved with every
line drawn, and the catalogue's answer for their 93 products.

## 1. What it is

A content script on `https://account.journeysendgames.com/*`, the shop's
Shopify customer account pages, with the panel every store shares (the "JE
BANner" heading, a mark, a drawn tooltip, one row of controls). On an order,
`/orders/<id>`, it sends the order's Magic singles to BAN or saves them as
CSV (section 4). The pages are one app that changes its address without
loading, so the script runs on every account page and puts the panel up on
an order alone, looking at the address twice a second. The storefront,
`journeysendgames.com`, is not read: its cart and pages sit behind a
Cloudflare challenge.

## 2. The pages

- **An order's page** is drawn by the app after it loads; its HTML holds
  none of the order. The order's lines come from a Shopify API the app asks
  with a token of its own, which nothing here asks for. So the order is read
  as drawn.
- **The heading** is `Order #<number>`, the shop's number, not the id in
  the address.
- **The lines** are a `[role=table]` labelled by a heading reading "Order
  items", one `[role=row]` a line, with three `[role=cell]`s: a link to the
  product, `journeysendgames.com/products/<handle>`, holding "Quantity" and
  the count; the product's title in a `span`, then, for a line of more than
  one copy, the price each, `$0.50/ea`, and any discount code with its
  amount; and the line's amount, `$5.00`, or, under a discount, the amount
  before it struck through (`s`) and the amount after.
- **"Show more"** draws 15 more lines a press; the app draws 15 at first.
- **The totals** are a second table, labelled "Order totals": `Subtotal ·
  <n> items` and its amount, Shipping, Total, and Refunded where there was
  a refund. In all three orders the subtotal is the lines' amounts after
  discounts, and its items their copies.
- **The account** (contact, address, payment, delivery) is the rest of the
  page; none of it is read.

The pages carry `Cross-Origin-Opener-Policy: same-origin-allow-popups`, so
the tab Send to BAN opens can be heard, and a `Content-Security-Policy`
whose `connect-src` lets them ask the shop's Storefront API
(`journey-s-end-cafe.myshopify.com`) and refuses any other site.

## 3. The catalogue

Each line's product is asked of the shop's Storefront API, by handle, 50 to
a query, with no cookie and no token: its `productType` and `tags`. A Magic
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
wholly drawn would pass for the order. A line whose count, title or amounts
do not read is counted; the items are checked whenever every count reads,
and the amount only when every line reads.

One line per Magic single, in the page's order: TCGplayer Product ID, Name,
Set, Variant, Finish, Condition, Language, Quantity, Price, Title, headed so
mtgban's upload reads each (the id by "tcgplayer product" and "id"); Title
is read by no rule. `split.js` takes the title, `Name (Variant)... (Set)
Grade [Foil] [Language]`, apart:

- **Set** is the last group, **Variant** the groups before it, nested ones
  whole. A World Championship Decks card's name carries its year, player and
  set, `Ball Lightning - 1998 Ben Rubin (5ED)`: the set becomes `World
  Championship Decks 1998` and the player and set go to Variant.
- **Condition** is the grade in the upload's word: Near Mint NM, Light Play
  SP, Medium Play MP, Heavy Play HP, Damaged / Poor PO. A grade not known is
  no single's.
- **Finish** is Foil, Etched (`Etched Foil`, or Foil with Etched in the
  variant) or Nonfoil.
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

Send to BAN opens mtgban's `/upload/handoff` on the click, and hands it
the CSV once the order is read; mtgban takes it once
`https://account.journeysendgames.com` is one of its `handoff_origins`.

## 5. The panel

Send to BAN and CSV on an order. The heading counts the cards sent or
saved; what a finished read has to say is on the tooltip. Escape stops a
read. Moving to another order starts the panel afresh.

## Not yet

- **The order history.** The list shows three titles an order and a count
  of the rest, so a history would open every order, each drawn by the app.
- **The cart.** It is on the storefront, behind Cloudflare; an empty one was
  seen through `/cart.js`, which lists each line's handle and price.
- **Other games and sealed product.** Left out; no rule reads them yet.
