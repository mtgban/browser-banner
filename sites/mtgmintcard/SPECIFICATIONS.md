# BANner for MTGMintCard: specification

What the extension does on MTGMintCard, what it reads, and the rules it
keeps. Every fact about the pages here was read on 2026-12-04, off a
signed-in account's whole history of 103 records, 87 purchases and 16
buylist sales from February 2020 to November 2026, each record's page
fetched in turn, and off saved pages of each kind.

## 1. What it is

Content scripts on two paths of `https://www.mtgmintcard.com`, with the
panel every store shares (the "MMC BANner" heading, MMC being what mtgban
calls the store). On a purchase, `/account-history-info?order_id=<n>`, and
on a sale, `/buylist-account-history-info?order_id=<n>`, it sends the
record's cards to BAN or saves them as CSV (sections 3 and 4). Every page is
drawn on the server; none has a Content-Security-Policy or a
Cross-Origin-Opener-Policy, so Send to BAN goes by message.

## 2. The pages

- **A purchase** is headed "Order Detail". Its lines are `dl`s, of which
  only Sales Record, Order Date and Status are read; the others are the
  account's (Customer Remarks, Customer Name, Email, Payment by, Rebate,
  Shipping Address). Its table is headed Product ID | Product Name | Edition
  | Language | Material | Condition | Unit Price | Qty. | Total, the product
  id `P<n>`; a Sub Total row with the copies and the amount; then a row a
  total, its label spanning eight columns: the shipping, `USPS First Class
  (United States) : 68 g(s):` or `Local Pickup At Hong Kong office.:`, a
  coupon, `Coupon Code (<code>) 5% off Sitewide (...): -$17.98`, the `Total:`
  and `Store Credit you earned:`, the last not on every purchase.
- **A sale** is headed "Order Detail (Buylist)", its lines Sales Record,
  Date and Status read, Customer Remarks, Customer Name, Email, Ship To and
  Payment by not. Its table is headed Product ID | Product Name | Edition |
  Language | Material | We Offer | Qty. | Condition | Graded Price: one row a
  product, then one row a further copy, spanning seven columns, so that each
  copy has its own grade and price. A grade is New, Slightly Played (75% of
  the offer), Played (60%), Poor (35%), Missing ($0.00), Unverified ($0.00,
  not graded yet) or none ($0.00, not taken). Then Sub Total and Total, the
  offer's and the graded, and the 10% Store Credit Bonus and Total Store
  Credit, each both ways.
- **A name** is the card's, then its words in parentheses, the last one the
  grade where it is not Near Mint: `Aladdin (SP)`, `Island (441) (Retro
  Frame)`, `Lathiel, the Bounteous Dawn (Halo Foil) (Played)`. A Japanese
  card is `<Japanese name> (<English name> (<words>))`. A card's faces are
  joined by ` // `. The pages cut a name at 63 or 64 characters, and an
  Edition at 50 ("The Lord of the Rings: Tales of Middle-earth Comma").
- **No page carries a vendor's id**: no TCGplayer, Scryfall or Cardmarket id,
  on the records or a product's own page.

## 3. A purchase's cards

One line a row, in the page's order: Name, Set, Variant, Finish, Condition,
Language, Quantity, Price, Product ID and Title, the columns named for how
mtgban-website's `internal/docparse` reads a header. Set is the page's
Edition; Variant the words of the name's parentheses, each once; Finish
Nonfoil for Regular and Foil for Foil; Condition the Condition column, NM,
SP, or MP for Played; Price what a copy cost after the coupon. A coupon that
is one whole percent of the Sub Total, to the cent, comes off each copy by
that percent, rounded to the cent; any other leaves every price empty, and
the panel counts them. Product ID is the store's own, and Product ID and
Title are read by no rule. A row whose finish, condition, copies or price
does not read is left out and counted; one whose name or edition the page
cut is sent and counted. A cancelled or refunded purchase has no cards to
send. The file is `mintcard-order-<n>.csv`.

## 4. A sale's cards

The same columns, one line a product and grade: New is NM, Slightly Played
SP, Played MP, Poor HP, each at what the store paid for that copy. A copy
still Unverified goes at the offer with no condition, and the panel counts
them. A copy Missing, or graded nothing, was not bought, and is left out and
counted. A product whose grades are not its copies is left out. The file is
`mintcard-sale-<n>.csv`.

## Measured

Every record of the account, read by this code: 446 purchase lines and 145
sale lines, none left out unreadable and none without a price; 24 carry a
name or an edition the page cut, 36 copies were not yet graded, 27 missing
and 6 not taken.

Through mtgban-website's `internal/docparse`, with the 2026-12-03 datastore,
every sale line is `ok`; of the purchase lines 434 are `ok`, 7 `miss` and 5
`alias`. The misses are double-faced tokens, `Servo Token // Construct
Token`, which the matcher calls unsupported. Four aliases are the store's
`2014 Core set` and `2015 Core set`: the matcher reads `2015 Core Set` and
not the store's casing, and takes the name alone, another printing. The
fifth is a The List card the matcher can only tell by name.

## Not yet

- **The buylist's own cart**, the list being made before it is sent. Not
  read.
- **`20XX Core set`.** Read as the store writes it; the matcher's editions
  are where its casing belongs (see Measured).
- **Other games.** The store sells Magic alone.
