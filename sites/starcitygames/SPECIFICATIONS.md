# BANner for Star City Games: specification

What the extension does on Star City Games, what it reads, and the rules it
keeps. Every fact about the pages here was read on 2026-11-23, off a signed-in
account's whole list of 123 orders, 2019 to 2026, each fetched as section 3
says, and off saved pages and the store's own public scripts.

## 1. What it is

A content script on `https://starcitygames.com/account.php*`, with the panel
every store shares (the "SCG BANner" heading, a mark, a drawn tooltip, one
row of controls). On the order list, `?action=order_status`, it saves the
orders as CSV, one line per order (section 3). On an order,
`?action=view_order&order_id=<id>`, it sends the order's cards to BAN or
saves them as CSV (section 4). And on Sell Your Cards,
`https://sellyourcards.starcitygames.com/*`, the store's buylist, it saves
the sell requests as CSV, one line per request, and sends one request's
cards to BAN or saves them as CSV (sections 6 and 7).

## 2. The pages

Star City Games runs on BigCommerce.

- **The order list** is `.orders-list`, one `.account-listItem` an order,
  newest first, ten to a page: the number in the title's link, "Order
  Placed" as "Nov 21st 2026". Its total is the order's grand total, what was
  left to pay after store credit, $0.00 for most orders. It says nothing of
  refunds. The next page is `.pagination-c-item--next`'s link, absent on the
  last. The pager's "Page 1 of 6" is not a count: that list had 13 pages.
- **An order's page** boots the store's script with
  `stencilBootstrap("account_order", "<JSON in a string>")`, and that JSON's
  `order` is everything the page draws: `status`, `status_text`,
  `total_rows` (a label and a value each), and `items`, each with
  `quantity`, `refunded_qty`, `refunded`, `price`, `sku`, `name` ("Daze
  [SGL-MTG-NEM-30-ENF]"), its `Condition` option, and `image.alt`, whose
  second line is the set ("Nemesis"); its lines are parted by a line break
  or by a backslash and an n. The rest of the JSON is the account's, and is
  not read.
- An item's `price` is its price before the order's coupon or discount. The
  price after it, drawn beside the first as `.paid-price`, is not in the
  page: the store's script asks `ajax.starcitygames.com` for it, with the
  customer's token. That is another host and is never asked; what the script
  has drawn is read where the page is open.
- Shipping a buyer's cards back is an item of its own, SKU `BUYER-RETURN`,
  at no price. It is no card, and is counted nowhere.

`refunded` says the whole quantity was refunded; `refunded_qty` is how many.
Neither the totals nor the list change when an item is refunded. BigCommerce
numbers the status Refunded 4, Cancelled 5, Declined 6; of those only
Cancelled was seen, with every copy refunded.

## 3. The order history

One line per order: Order Number, Order Date, Status, Items (copies kept),
Refunded (copies refunded), Subtotal, Discount, Shipping, Tax, Total. Newest
first, as the list is. The range is the other stores': the last 30, 90 or
120 days, every year, or one year back to 1995, when Star City Games opened.
The list is read from its first page until it ends or an order is older than
the range; then each order in range is opened, `PACE` between one request
and the next. The file is `scg-orders-<range>.csv`. A refused page, or one
with no list or no order on it, saves nothing and says why. Escape stops the
read. An order whose line does not read is left out and counted. When the
list read no order at all, or every order in range has a page that does not
read, the panel fails and says how many, rather than that there are none.

What an order came to is added up from its lines, never read off its total:

- `total_rows` may hold Subtotal, Coupon Code (a code), Discount, Shipping,
  Tax, Store Credit and Grand total, and the 123 orders hold nothing else.
  Any other label leaves the order's amounts empty, and the panel names the
  order and why.
- With nothing refunded, the amounts are the order's own, and Total is what
  was paid: Grand total and Store Credit. On 3 of the 123 they are off each
  other, two of them by a cent or three; what was paid is what it came to.
- A refunded copy is in no amount. Subtotal is the copies kept at their
  prices, Discount what came off them, and Total is Subtotal less Discount
  plus Shipping.
- A discount is a whole percent, 5 or 10, of each line rounded to a cent on
  its own: that gives 81 of 92 discounts to the cent. Of the others, one was
  opened, and leaves out a card already on sale. So a refund's share of a discount is known only
  where one whole percent gives the discount; its share of a tax is not. A
  refund in any other case, or on an order whose lines do not add up, leaves
  the amounts empty, as above.
- An order with every copy refunded, or whose status is Refunded, Cancelled
  or Declined, is zeros, its shipping included.

Over the 123, every page read. The 94 newest, run through the rule as it
stands, all have their amounts, 18 of them with a refund. Of the 29 oldest,
run before discounts were rounded line by line, one refund under a discount
had none then; the account was signed out before it could be run again.

Signed out, an account page answers with the home page, which is refused:
after some 230 pages in two reads, Star City Games signed the session out.

On the saved order with a 5% coupon and three copies refunded, $544.09 was
paid, the page prints those copies at $213.72 after the coupon, and the line
says $330.37, the difference. On the one with no discount, $3,351.80 was
paid, $2,349.98 of it refunded, and the line says $1,001.82.

A refund of something other than an item, shipping among it, shows nowhere
on these pages and is not known of.

## 4. An order's cards

Read from the page itself on the click; nothing is asked. One line per
card kept, in the page's order: Name, Set, Number, Finish, Condition,
Language, Quantity, Price, SKU, headed so mtgban's upload reads them, all but
Language, which it reads by no rule. Price is what was paid for each copy, as the store's script has printed it beside
the card. Where it has not, the discount is taken off to the cent, which
gives what it prints beside all five cards of the saved order with a coupon;
it is empty where the discount is not one whole percent or the totals do not
read, and the panel counts those lines.

The SKU is `SGL-<game>-<set>-<number>-<language><finish><grade>`. Finish is
N for a nonfoil, F for a foil, and A for a foil too. Condition comes from
the item's own: Near Mint is NM, Played SP and Heavily Played HP, as
go-mtgban reads them. Set is the picture's, or the SKU's code where it
carries none. A promo's SKU, set `PRM`, is filed under "Promo", and its
number names a kind: of `PRE_SNC_230` (Prerelease), `PP_DMU_244` (Promo
Pack), `SECRET_SLD_1468`, `JDG_G02_002` and `BUN_MAT_229` the second part is
the set mtgban has it in.

Measured against go-mtgban's own reading of Star City Games' catalog, with
the name, set and number a SKU gives, mtgban's matcher found 145,006 of
153,049 English Magic singles exactly, 2,011 as another printing, and the
rest not at all or as one of several; 3,361 of those not found are tokens.
Every card on the saved orders is found exactly.

Left out and counted: refunded copies of anything, another game's cards,
products that are not singles (a SKU not starting `SGL-`), and lines that do
not read. Send to BAN opens mtgban's `/upload/handoff` and hands it the CSV;
its results name the store, since `https://starcitygames.com` is one of
mtgban's `handoff_origins`.

## 5. The panel

A range picker and Download CSV on the list; Send to BAN and CSV on an
order. The heading counts pages, then orders, as they are read. What a
finished read has to say is on the tooltip. While Send to BAN waits for its
tab, CSV still saves, and Send to BAN again closes that tab and opens another.

## 6. Sell Your Cards

What is here was read on 2026-12-04, off a signed-in account's 88 requests,
January 2023 to November 2026, 1,864 lines, one request at a time.

Sell Your Cards is one script's app: it moves between its pages without
loading them, so the content script runs on every page of the host, looks at
the address every 500 ms, and puts up or takes down the panel to match. Its
pages carry no CSP and no `Cross-Origin-Opener-Policy`. Everything they draw
comes from a JSON API on the same origin, asked with the page's session:

- `GET /api/user/requests` is every request, newest first, in one answer:
  `id`, `request_placed` ("11/15/2026", month first), `status` and
  `status_id` (Paid 7, Cancelled 8, Paid at Event 10, and others the account
  had none of), `submitted_buy_price_total`, `delivery_method` (mail, store,
  event) and a few dates.
- `GET /api/user/request/<id>` is `{ data, error: false }`. Of `data` only
  these are read: `id`, `buy_price_offer`, `delivery_method`,
  `payment_totals.payment_total`, `payments` (each with its `trade_bonus`),
  `named_items_snapshot` and `bulk_items_snapshot`. The rest is the
  account's: name, email, phone, address. It is never read, and
  `tests/repo.test.js` keeps it out of the fixtures.
- Signed out, both answer 401, which the panel says as "Sign in".

Amounts are strings of dollars with two to four decimals, "27.4500" or
"262.000"; past the cents they are zeros on every one of the 88, and an
amount with anything else there is not read. A snapshot line has `name`,
`subtitle`, `set_name`, `sku`, `quantity`, `buy_price` (what was offered for
a copy) and the grade as `option_name` "condition" with `option_value` NM
(1,260 lines), PL (476) or HP (128). Every line was a Magic single, in EN,
IT or JA, finish letter N, F or A. A promo's kind is in `subtitle`, "(Player
Rewards)", never in `name`; an Un-card's variant is in `name`, "Sly Spy
(Destroy Creature Facing Right)", as on an order. Three lines, all in one
paid request, are 0 copies at $0.0000: a card the store took at no price.
Such a line is no card, and is skipped without being counted.

Bulk lots, `bulk_items_snapshot`, are a count and a price per card with no
card named. A price per copy is written to a tenth of a cent where it needs
one: two lines are $0.005, and are counted as unreadable. The named lines
and the bulk lots, at those prices, come to what was paid on 71 of the 88
requests, the 8 cancelled among them, and never to more. On the other 17
they come to less: 16 paid before the store kept `items`, the lines as
finally bought, and one paid at an event in 2025; one of them, paid $44.00,
names nothing. So a request's cards can be short of what it sold, and the
panel says by how much. What was paid differs from the offer on 4 requests
paid at an event, where the store graded the cards again and the snapshot is
what it paid for. 32 requests were paid in credit, with its bonus in
`payments`; the other 56, the older ones, have no `payments` at all.
`items` is absent on those 56 and has no SKU on some lines bought at an
event, so it is not read.

Older requests than January 2023 are on the store's previous site, the
Request Archive (`old.starcitygames.com`), which is not read.

## 7. Sell Your Cards' panel

On `/requests`, a range picker (the last 30, 90 or 120 days, every year, or
one year back to 2023) and Download CSV. The list is asked once; each request
in range is then asked for, `PACE` apart, and the heading says which of how
many. One line per request: Request Number, Date Submitted, Status,
Delivery, Cards (copies named), Bulk (copies in bulk lots), Submitted, Offer,
Paid and Credit Bonus. Paid and Credit Bonus are empty unless the status is
Paid or Paid at Event. The file is `scg-sales-<range>.csv`. A request whose
date, amounts or lines do not read is left out and counted, and when none in
range reads, the panel fails rather than saying there are none. Escape, or
leaving the page, stops the read and saves nothing.

On `/requests/<id>`, Send to BAN and CSV. The request is asked for on the
click, and its named lines are read as an order's are (section 4): Name,
Set (`set_name`, or the SKU's code where there is none), Number, Finish,
Condition, Language, Quantity, Price, SKU, with Played as SP and Heavily
Played as HP, and a promo's set and number from its SKU. Price is
`buy_price`, what the store offered for a copy. Bulk lots, other games,
products that are not singles and lines that do not read are left out and
counted. Where a paid request's lines and bulk lots come to other than what
was paid, the panel says what they come to of it. The file is
`scg-sale-<id>.csv`.

## Not yet

- **The cart.** No saved page of it yet.
- **Other games.** No saved order with one yet.
- **Other totals.** A gift certificate, a handling charge or a wrapping is
  not a known label until a saved order shows how it reads.
- **Sell Your Cards' Request Archive**, the requests before 2023, on
  `old.starcitygames.com`, and the Sell List, the request not yet placed.
- **A saved request in `tests/saved.test.js`.** The API's answers carry the
  account, and were cut in the browser for the fixtures.
