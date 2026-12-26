# BANner for Game Nerdz: specification

What the extension does on Game Nerdz, what it reads, and the rules it keeps.
Every fact about the pages here was read on 2026-12-01, off a signed-in
account's one order, of 71 lines, and its order list, each saved whole, the
store's catalogue's answer for the order's 71 products, and the store's
public product pages. The history's walk was run on that list, live, and
the cart read live on two singles put in for the purpose.

## 1. What it is

A content script on `https://www.gamenerdz.com/account.php*`, with the panel
every store shares (the "GN BANner" heading, a mark, a drawn tooltip, one row
of controls). On the order list, `?action=order_status`, it saves the orders
as CSV, one line per order (section 5). On an order,
`?action=view_order&order_id=<id>`, it sends the order's Magic singles to BAN
or saves them as CSV (section 4). On the cart, `/cart.php`, it does the
same for the cart (section 7).

## 2. The pages

Game Nerdz runs on BigCommerce, behind Cloudflare. The account pages are
rendered by the server, whole; they carry no `Content-Security-Policy` and no
`Cross-Origin-Opener-Policy`, so the tab Send to BAN opens can be heard.

- **The order list** is headed `Orders`; its orders are
  `section.account-content > .account-list`, one `.account-listItem` an
  order, newest first: its status, a link `Order #<number>` to its page,
  "71 products totaling $0.00" (lines, and what was left to pay after store
  credit), and "Order Placed" and "Last Update" dates. Under it is
  BigCommerce's pager, `.pagination-list`, empty on the one page seen; on a
  longer list it marks the page shown `.pagination-item--current` and links
  the next from `.pagination-item--next`, on all but the last. Above it the
  account's store credit is said, which is not read.
- **An order's page** is headed `Order #<number>`, the number in its
  address. Its lines are `.account-content .account-list`, one
  `.account-listItem` a line, after an item saying where it was shipped:
  a title reading `<count> × <title>` and a price, a copy's price (the 71
  lines' prices times their counts come to the subtotal to the cent).
  There is no link to the product; the line's picture is the product's,
  and its path carries the product's id, `/products/<id>/`.
- **The totals** are `dl.account-orderTotal`, a label and an amount each:
  `Subtotal`, `Tax` and `Store Credit` (`-$740.38`) on the order read.
- **The details** beside them say the status ("Awaiting fulfillment"), the
  date ("Nov 25th 2026") and the order total, what was left to pay after
  store credit: `$0.00` on an order paid with it. The rest of the page is
  the account's (the shipping and billing addresses, the payment method)
  and is not read.
- **A title** is `Name (Variant)... (CODE-NUMBER) - Set: (Treatment)...
  Foil (LP)`. The code is the store's, not always the set's (`PRE-143S` is
  Magic Origins Promos), so the set is the words after the dash. A grade is
  written only where the listing is not Near Mint: the store lists each grade
  as a product of its own, and its product page calls the ungraded one Near
  Mint. Some carry no code (`Wrath of God - Seventh Edition Foil (LP)`),
  and some are in no shape at all (`Wonder Etched Foil`).
- **The invoice**, `?action=print_invoice`, is `table.InvoiceTable`, a row a
  line: `td.ProductQuantity`, `td.ProductSku`, `td.ProductDetails` (the
  title, then empty `div`s for options) and the prices; and the addresses
  and payment, which are not read. It is read only for a line whose product
  the catalogue no longer lists (section 3). Read on 2026-12-09 off order
  2585138, saved whole: its 20 rows are the order page's 20 lines, title and
  count. A SKU there can be in a shape the catalogue's are not:
  `MTG-7ED-57★-F(LP)`, with the grade and no letters of the store's.

## 3. The catalogue

The store's product pages are drawn from StorePass, which answers
`https://store.storepass.com/saas/search` for any origin, with no cookie
and no token, given the store's id (`OvpVz0pNlL`, which the store's own
pages send) and the products' ids, 50 to a request. For each product it
answers with far more than is read: the store's `sku`, and the card's
`product_data`, from which `name` (the catalogue's name for the card,
"Swamp (Showcase)") and `tcgplayer_productId` are read. A Magic single's
record also carries `scryfall_id` (on 56 of the 71; not on the newest),
`set`, `collector_number` and `lang`; none of these is read.

- **The game** is the SKU's first part: `MTG-` for Magic (all 71), `SCR-`
  for Sorcery, whose `Lightning Bolt - Beta` carries a Magic card's name. A
  product the catalogue does not list is one the store no longer lists; its
  SKU is the order's invoice's, the row of the line's title and count, and
  none where the invoice gives it none or two. A line with no SKU at all
  is read from its title, where that splits, its game unconfirmed: a title
  with no code then has no number, and the panel says how many lines were
  read from the title alone. Measured, Wrath of God's title alone resolves
  to 7ED 57★ foil, and its nonfoil to 57. Order 2585138's Wrath of God
  (product 163072) is one: the catalogue answers nothing for it, and its
  product page is gone.
- **The TCGplayer id** was asked of Scryfall for all 71: 67 named the card,
  set and number the title names; Scryfall does not know one (Chain
  Lightning, SLD 2047), and three name the title's card under another set
  or name (Cloud's Costco Bundle promo in PMEI, Koma under its own name for
  The Monstrous Serpent, and an 8th Edition foil that Scryfall files as a
  nonfoil). A record names another card than the product's on some
  products (`Clickslither (VMA-156)` names Necroblossom Snarl, and carries
  its id), so the id is sent only where the record's name, less the words
  it adds in brackets, is the title's card, accents aside.

## 4. An order's cards

Read from the page on the click, then the catalogue asked for the lines'
products. The lines must come to the subtotal at the prices they list, or
nothing is read; a line whose count or price does not read is counted, and
then the check is not made.

One line per Magic single, in the page's order: TCGplayer Product ID, Name,
Set, Variant, Finish, Condition, Quantity, Price, Title, headed so mtgban's
upload reads each (the id by "tcgplayer product" and "id"); Title is read by
no rule. `split.js` takes the title apart:

- **Name** is the words before the first bracket; **Set** the words after
  the dash, less a trailing finish, grade and bracketed treatments.
- **A title with no code** (`Name - Set Foil (LP)`, its name with no
  bracket) takes its code and number from its SKU, where that is a single's:
  `MTG-<set>-<number>`, the number plain, with a letter or a star at most,
  then a foil mark and the store's letters or the grade. The List's numbers
  carry a dash (`MTG-PLST-PCA-82-...`), and a sealed product's SKU names no
  number, so neither is taken; such a title is not a single's.
- **Variant** is the number, then the brackets before the code and the
  treatments after the set (`004 Showcase Borderless`).
- **Finish** is Foil, Etched (`Etched Foil`) or Nonfoil. An etched card
  carries `Etched` in Variant too, since the upload reads no etched finish
  from the Finish column: through `internal/docparse`, with the 2026-12-16
  datastore, `Counterspell`, Modern Horizons 2, `267 Retro Frame` with no id
  is the nonfoil, and `267 Retro Frame Etched` the etched one.
- **Condition** is the grade in the upload's word: none or NM is NM, LP SP,
  MP MP, HP HP. A grade not known is no single's. Only NM and LP were seen.

Price is a copy's price as the page lists it, where the totals hold nothing
that came off the items: Subtotal, Shipping, Tax, Store Credit and Grand
total. A Discount or Coupon Code (BigCommerce's labels, read on Star City
Games), or a label not known, leaves every price empty, and the panel says
why. Left out and counted: another game's cards, a product the store no
longer lists, and a title that does not split.

Measured through mtgban-website's `internal/docparse` against the 2026-11-25
datastore, the 71 singles of the order all resolve with the id column; 70
resolve without it, to the same printings, and the seventy-first, Cloud's
Costco Bundle promo, is an unknown edition by name ("Unique and
Miscellaneous Promos").

Order 2585138's 20 lines, measured the same way against the 2026-12-06
datastore: all 20 resolve, Wrath of God (no id, its catalogue record
gone) to Seventh Edition 57★ foil, as Scryfall numbers its foil.

Send to BAN opens mtgban's `/upload/handoff` on the click, and hands it the
CSV once the order is read; its results name the store once
`https://www.gamenerdz.com` is one of mtgban's `handoff_origins`.

## 5. The order history

One line per order: Order Number, Order Date, Status, Items (copies), Subtotal,
Discount, Shipping, Tax, Store Credit, Total, newest first, as the list is.
The range is the other stores': the last 30, 90 or 120 days, every year, or
one year back to 2009, when BigCommerce, which the store runs on, opened. The
list is read from its first page until it ends or an order is older than the
range; then each order in range is opened, `PACE` between one request and the
next. The file is `gamenerdz-orders-<range>.csv`. A refused page, one with no
list or no order on it, or a pager in any other shape than section 2's, saves
nothing and says why. Escape stops the read. An order on the list whose
number or date does not read is left out and counted; when no order on the
list reads, the panel fails rather than saying there are none.

- **Date** is the list's "Order Placed"; **Status** the order page's.
- **Items** are the copies of every line, counted where every line reads.
- **Amounts** are the order's own totals (section 4's labels): Total is the
  Subtotal less the Discount, with Shipping and Tax, which is what it came
  to, store credit included; Store Credit is what the credit paid of it.
  They are written only where every label is known, every line reads and
  the lines come to the Subtotal, and Total less Store Credit is the order
  total the page says was left to pay (and the Grand total, where there is
  one). Otherwise they are empty and the panel names the order and why.

On the order read: Subtotal $680.08, Tax $60.30, Store Credit $740.38, Total
$740.38, and $0.00 left to pay, as its page says.

## 6. The panel

A range picker and Download CSV on the list; Send to BAN and CSV on an
order and on the cart. The heading counts pages, then orders, as a history
reads them. What finished work has to say is on the tooltip. Escape stops a
read.

## 7. The cart

A content script on `https://www.gamenerdz.com/cart.php*`, putting the panel
up on `/cart.php` alone: Send to BAN and CSV, the cart read afresh on each
click from BigCommerce's own cart endpoint, `/api/storefront/carts`, with the
visitor's session. It answers with a list of carts, one or none, each with its
`currency` and its `lineItems`: `physicalItems`, each with `productId`, `sku`,
`name` (the title as an order prints it), `quantity`, `listPrice` (a copy's
price in dollars before discounts), and the discounts on it; and
`digitalItems`, `giftCertificates` and `customItems`, which are no card and
are counted with the other games; and its own `discountAmount`, where an
order-wide promotion is, which no line's discounts include. The rest of the
answer (the account's id and email among it) is not read.

The lines go through section 4 unchanged, but that each line's own SKU says
its game: the catalogue is asked for each product's TCGplayer id and card
name, the title split, the same columns. Price is `listPrice`; a cart not in
dollars, or with a discount on a line or on the whole cart, has every price
empty, and the panel says why. A line whose count or price is not whole is
counted. The file is `gamenerdz-cart-<yyyy-mm-dd>.csv`.

Read live on a cart of two singles put in for the purpose and taken out
again: both read, with the TCGplayer ids Scryfall gives their card, set
and number, the catalogue answering the cart page as it answers an order's.

## Not yet

- **A list of more than one page.** The account has one order, so the pager
  is followed as BigCommerce draws it and as no saved page has shown it; a
  pager in another shape is refused.
- **Other games and sealed product.** Left out; no rule reads them yet.
- **Refunds and discounts.** No saved order has one, so neither is read:
  a discount leaves the prices empty.
