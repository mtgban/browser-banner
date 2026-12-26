# BANner for MVP Sports and Games: specification

What the extension does on MVP Sports and Games, what it reads, and the
rules it keeps. Every fact about the pages here was read on 2026-12-04, off
a signed-in account's order list, 24 orders from 2019 to 2026, and six of
their pages: one product, two, five, a single, a partly shipped order and an
order with a second shipment.

## 1. What it is

A content script on `https://go.mvpsportsandgames.com/MyOrders*` and
`/OrderDetails/*`, with the panel every store shares (the "MVP BANner"
heading, a mark, a drawn tooltip, one row of controls). On `/MyOrders` it
saves the order history as CSV, one line an order (section 5); on
`/OrderDetails/<id>` it sends the order's Magic sealed products to BAN or
saves them as CSV (section 4). Any other path under those, and any other
page, gets no panel.

## 2. The pages

The store is server-rendered ASP.NET on IIS. Its pages carry no
`Content-Security-Policy` and no `Cross-Origin-Opener-Policy`, and nothing
of Cloudflare.

- **My Orders** draws its list from `/GetOrders` (section 3) after it loads;
  its HTML holds none of the orders.
- **An order's page**, `/OrderDetails/<id>`, holds the order in its HTML.
  The id is `ORDW`, `ORDT` or `ORDE` and digits: the store's web shop, its
  TCGplayer storefront, and an older shop. The page names it in its Print
  Invoice link, `/PrintInvoice?orderno=<id>`.
- **The lines** are `table.table-orders`'s body rows of five cells: the SKU,
  a link to `/Item/<SKU>/` whose text the store cuts to twelve characters
  and "..", the title, the count, the price each and the line's total. The
  count is what was ordered, `2`, or what has shipped of it, `1/2`. A
  second shipment adds a line `GENERALADDSHIP` at $0.00 with no total,
  titled with its tracking number.
- **The totals** are the body's last rows, one cell each: `Total (<n>
  items) :` and the amount, `Paid :`, `Due:`. The items are the counts
  ordered, the shipment's line included.
- **The account** (the shipping address, the payment, the tracking) is the
  rest of the page; none of it is read.

## 3. The order list

`POST /GetOrders`, form-encoded, as My Orders asks it: `PageNumber`,
`PageSize`, `SortBy` `Date`, `SortType` `desc`. Its answer is JSON:
`DataList`, the page's orders, newest first; `OrginalCount` (so spelled),
every order the list holds; `PagesCount`; and the year's and the account's
totals. Each order has `Id`, `Date` as `/Date(<ms>)/`, which is midnight in
New York, `Status` (`BLD` on every order seen), `MainItem`, the first
line's title cut short and ended with "...", and `Total`, `TotalPaid` and
`TotalDue` as numbers of dollars. It also carries the account's email, the
receiver and every package's tracking, which are never read.

The list is asked 250 orders a page, the most My Orders offers, `PACE`
apart, until `PagesCount`. Every page must give the same `OrginalCount`,
no order twice, and all of them must come to it; otherwise nothing is
saved. An answer that is not JSON (the sign-in page) or not that shape says
to sign in.

## 4. An order's sealed products

Read from the page on the click. One line per Magic sealed product, in the
page's order: Name, Set, Condition, Quantity, Price, MVP Title, MVP Item,
headed so mtgban's upload reads each, and the last two under headers it
reads no rule from. Set is empty and Condition `Sealed`, so the upload looks
the name up among its sealed products.

- **Magic sealed** is a SKU of `CGM` and a two-digit year, `CGM24BLBCLX`.
  A Magic single is `CGMTGSNGL...` and is left out: the store titles one
  `Magic Urza's Rage`, with no set. Any other SKU is another game's, left
  out. The shipment's line at $0.00 is passed over.
- **Name** is the title with the store's decoration taken off: leading
  flags, `* ALLOCATED * FIRST FLASH *`; a trailing one, `*LIMITED
  FIRST_FLASH PRICE*`; the brand, `MTG Magic the Gathering`; and the pack
  count, ` - 12 packs`, ` - 6 Booster Packs`, ` - 45 packs / 12 cards`.
  `* FIRST FLASH * MTG The Hobbit Collector Booster Box - 12 packs` is
  `The Hobbit Collector Booster Box`. Magic Origins and the core sets Magic
  2010 to Magic 2015 keep the word: it is the set's own name there. No title
  of theirs was among the orders read.
- **Quantity** is what was ordered, shipped or not; **Price** is the price
  each the line lists, in dollars.

A line whose SKU, count, price or title does not read, or whose total is not
its count times its price, is counted and left out. The counts and totals of
the lines that read are held to the order's items and total, and where
either parts, or the order's own does not read, the panel gives both, since
a line may be missing. Every order read comes to its items; two of the six
come to less than its total ($117.52 of $118.70, $674.44 of $681.18), with
nothing on the page to say why. The file is `mvp-order-<id>.csv`.

Measured through mtgban-website's `internal/docparse` against the
2026-12-03 datastore, the account's 36 sealed lines, from 23 orders, read
live: 20 resolve, each to the product its title names. The 16 others are
the store's names for what mtgban names otherwise or does not list: a box
and its bundle sold as one, `All 4 ... Scene Boxes`, prerelease and starter
kits, Commander decks, a Jumpstart case, a Japanese box, `Strixhaven` for
`Strixhaven: School of Mages`, Time Spiral Remastered, Mystery Booster, and
`Modern Horizons Booster Box Factory Sealed - like Masters!!`.

Send to BAN opens mtgban's `/upload/handoff` on the click, and hands it
the CSV once the order is read; its results name the store once
`https://go.mvpsportsandgames.com` is one of mtgban's `handoff_origins`.

## 5. The order history

One line per order: Order Number, Order Date, Status, Main Item, Total,
Paid and Due, in dollars, newest first, read off the list alone. The range
is the other stores': the last 30, 90 or 120 days, every year, or one year
back to 2019. The file is `mvp-orders-<range>.csv`. Main Item is the list's
own, cut short. A listed order whose number, date, status or amounts do not
read is left out and counted.

## 6. The panel

A range picker and Download CSV on My Orders; Send to BAN and CSV on an
order. What finished work has to say is on the tooltip. Escape stops a read
of the list, or a send still waiting for mtgban's page.

## Not yet

- **The cart.** It was empty when read, and filling it changes the
  account's cart at the store; its page is not read.
- **Singles.** The store sells them through TCGplayer, and its orders title
  them with no set; they are left out and counted.
- **Names mtgban does not list.** A line naming several products, `Play
  Booster Box & Bundle`, `All 4 ... Scene Boxes`, or a product under the
  store's own name for it, is sent as the store names it, and mtgban's
  upload lists it as not found.
