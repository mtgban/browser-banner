# BANner for 401 Games: specification

What the extension does on 401 Games, what it reads, and the rules it keeps.
Every fact about the pages here was read on 2026-12-09, off a signed-in
account's one order, of 4 lines and 12 copies, as the server sends the
order list, its cart of 17 lines and 31 copies, the public answers for the
19 products in them, and 250 products of the store's Magic singles.

## 1. What it is

A content script on `https://store.401games.ca/account*` and `/cart*`, with
the panel every store shares (the "401 BANner" heading, a mark, a drawn
tooltip, one row of controls). On the account page, `/account`, it saves the
orders as CSV, one line per order (section 4), and gives each order the
account page draws its own Send to BAN and CSV, for the order's Magic
singles (section 3). On the cart, `/cart`, it does the same for the cart
(section 5).

## 2. The pages

401 Games runs on Shopify, with classic customer accounts, behind
Cloudflare, which answers a burst of requests (or `curl`) with 429. The
pages carry a `Content-Security-Policy` of `block-all-mixed-content`,
`frame-ancestors 'none'` and `upgrade-insecure-requests` alone, and no
`Cross-Origin-Opener-Policy`, so the tab Send to BAN opens can be heard.

- **The account page** is drawn by the Flits app: an Orders tab
  (`#flits_tab_order`, and a copy for phones), and a hidden copy of each
  card it draws from (`.flits-hidden-divs`). The orders come from the server
  as HTML, `/account?view=flits_order_template&page=<n>`, newest first; the
  page past the last holds no order. Read on the account's one order, page 2
  was empty.
- **The theme converts prices for show.** A currency picker redraws prices
  on the page in US dollars; the store's own currency is Canadian dollars,
  `Shopify.currency.active` CAD at a rate of 1. So nothing is read off the
  drawn page; the list is asked of the server.
- **An order** is a `.flits-order-card` in `.flits-desktop-content`
  (another, `.flits-mobile-content`, repeats it for phones, and is not
  read). Its date (`.flits-order-date`, "May 27 2026"), and labels marked
  with the key Flits translates them by: `order_page.order_number`
  (`401-<n>`), `order_page.total_items` (copies), `order_page.payment_status`
  ("Paid(Shopify payments)") and `order_page.fulfillment_status`
  ("Fulfilled"). Its row of buttons (`.flits-order-button-grp`) holds the
  store's Contact Us, Track Order and Invoice.
- **A line** is a `.flits-order-item` carrying its variant's id
  (`data-flits-variant-id`): a count (`.flits-product-quantity-badge`), a
  link to its product, `/products/<handle>?variant=<id>`, its title as
  ordered (`.flits-product-name`, "Armadillo Cloak (Foil) (INV) - SP") and a
  copy's price (`.flits-product-price`). The 4 lines' prices times their
  counts come to the subtotal to the cent.
- **The amounts** are `.flits-price-row`s, each marked with its key:
  `order_page.subtotal` (Sub Total) and `order_page.shipping_and_handling`
  (Shipping Cost); then `.flits-grand-total`. The order read had no tax and
  no discount, so neither label is known.
- **Not read**: the shipping and billing addresses
  (`.flits-order-address`), the store's own ids for the order and the
  account and its admin links, carried on the Contact Us button, the
  tracking link, and the inline scripts that list the lines again.

## 3. An order's cards

On a click on an order's Send to BAN or CSV, the list is read from its first
page to the order, which must read whole: every line read, as many copies
as it counts, at the prices they list coming to its subtotal, and no amount
under a label not known. Then each distinct product is asked for, then the
day's rate (section 6).

**A product** is `/products/<handle>.js`, which the store answers anyone:
its `title` (as it reads today, which can differ from the line's: the line
read "Tormod's Crypt - Timeshifted (Foil) (TSP)", the product "(TSB)"),
`type`, `tags` and `variants`, each with its `id`, `title` (the grade: NM,
SP, MP, HP, DMG) and `sku`. A product the store no longer lists answers 404.

- **The game** is the type: `Magic: The Gathering Singles`.
- **A single's SKU** is `MTG<N|F|E>-<batch>-<set>-<number>`, the letter its
  finish (nonfoil, foil, etched), then the grade past near mint
  (`MTGF-F021-INV-229SP`). The number can carry a letter (`015L`, Arabian
  Nights' light printing) and a mark after an underscore (`083_ALT`), which
  is dropped. A SKU in no such shape (`MTG-999-368`, `MTG-Beckett-...`,
  `MTG-PSA-...`) names no printing: a one-off listing, often a graded slab,
  titled "Name - Set Name - Grade". Of the 250 products sampled, 121 were
  singles, every variant of which splits, and 129 one-offs.
- **The TCGplayer id** is the product's one `TCG_<id>` tag. All 19 of the
  order's and cart's were asked of Scryfall, and all name the title's card;
  one, Bog Imp (Foil) (7ED), Scryfall files as a nonfoil printing.

One line per Magic single, in the order's order: TCGplayer Product ID,
Name, Set, Number, Finish, Condition, Language, Quantity, Price, CAD, Title,
headed so mtgban's upload reads each; CAD and Title are read by no rule,
and no column is headed SKU, which the upload reads. `split.js`:

- **Name** is the title before its first " - " and its first bracket.
- **Set** is the title's last bracket ("PAER", "PM20"), or the SKU's set
  where the title closes on none.
- **Number** and **Finish** are the SKU's, Finish as Foil, Etched Foil or
  empty.
- **Condition** is the variant's grade, which the SKU must close on.
- **Language** is a language the title names past the card's name
  ("Japanese Alternate Art"), or a `Language_` tag; empty for English.

**Price** is a copy's price in US dollars at the day's rate; **CAD** what it
cost. Left out and counted: another product than a Magic single, a one-off
listing, a product the store no longer lists, and a variant, grade or SKU
that does not read.

Measured through mtgban-website's `internal/docparse` against the
2026-12-06 datastore, on 142 lines (the order's 4, the cart's 17 and the
121 singles sampled, at near mint): all 142 resolve with the id column, to
the printing the title names (four Traveling Chocobo neon inks each to its
own). Without it 136 resolve, and Japanese alternate arts and promos land
on the plain printing.

Send to BAN opens mtgban's `/upload/handoff` on the click, and hands it the
CSV once the order is read; its results name the store once
`https://store.401games.ca` is one of mtgban's `handoff_origins`.

## 4. The order history

One line per order: Order Number, Order Date, Items (copies), Subtotal,
Shipping, Total (the grand total), Currency (CAD), Payment, Fulfillment,
newest first. The range is the other stores': the last 30, 90 or 120 days,
every year, or one year back to 2006, when Shopify, which the store runs
on, opened. The list is read from its first page until a page holds no
order or an order is older than the range, `PACE` between one page and the
next; no order is opened, the list carrying every amount. The file is
`401games-orders-<range>.csv`. A refused page, one that is not the list, an
order twice or out of order saves nothing and says why. An order whose
number, date or count does not read, or whose amounts do not, is left out
and counted; when no order reads, the panel fails rather than saying there
are none. Escape stops the read.

On the order read: Subtotal $421.35, Shipping $3.22, Total $424.57.

## 5. The cart

Send to BAN and CSV, the cart read afresh on each click from Shopify's
`/cart.js`: its `currency` (CAD; another refuses it),
`cart_level_discount_applications`, and its `items`, each with its
`handle`, `variant_id`, `product_title`, `variant_title`, `quantity` and
`final_price` (a copy's price once its own discounts are taken, in cents).
The rest (the cart's token among it) is not read. The lines go through
section 3; a discount on the whole cart, which no line's price holds,
leaves every price empty, and the panel says why. The file is
`401games-cart-<yyyy-mm-dd>.csv`.

## 6. The exchange rate

mtgban's upload compares prices in US dollars. The rate is read from the
feed go-mtgban reads,
`cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json`
(`usd.cad`), asked with `cache: "no-cache"` on each click. A feed that does
not answer leaves every price empty, never in Canadian dollars, and the
panel says so.

## 7. The panel

A range picker and Download CSV on the account page; Send to BAN and CSV on
the cart, and on each order in its own row of buttons, beside the store's.
One listener hears every order's buttons, so a card the page copies keeps
working. The heading counts pages as a history reads them; what finished
work has to say is on the tooltip. Escape stops a read.

## Not yet

- **A list of more than one page.** The account has one order, so the
  paging is the account page's own (`&page=<n>` until one is empty), not
  seen past the first page.
- **Tax and discounts on an order.** None was on the order read; an amount
  under a label not known refuses the order's cards and leaves its history
  line out.
- **The buylist**, `buylist.401games.ca`, a separate StorePass site.
- **Other games and sealed product.** Left out; no rule reads them yet.
