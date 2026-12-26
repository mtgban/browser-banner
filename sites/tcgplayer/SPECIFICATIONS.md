# BANner for TCGplayer: specification

What the extension does, what it reads from TCGplayer, and the rules it
keeps. Every markup fact here was read from TCGplayer's own pages of a
signed-in account: one saved page (2026-11-20, 10 orders, 185 lines) and a
read of that account's whole history on the live site (section 11). The
numbers in examples are made up.

## 1. The page

`https://store.tcgplayer.com/myaccount/orderhistory`, an ASP.NET MVC page
rendered on the server with jQuery on top. Nothing re-renders under the
extension once it has loaded. `www.tcgplayer.com/account/orders` redirects
here; there is no other order list.

### 1.1 The filter is session state, not a URL

```
<form id="OrderHistoryFilterForm" action="/myaccount/orderhistory" method="post">
  <input name="__RequestVerificationToken" type="hidden" value="...">
  <input id="ClearSessionFilters" name="ClearSessionFilters" value="False">
  <input id="SearchString" name="SearchString">     (jQuery autocomplete)
  <input type="submit" value="Search">
  <select id="DateRange" name="DateRange" onchange="SubmitOrderHistoryDateRange();">
    Last 30 Days | Last 90 Days | Last 120 Days | 2026 | 2025 | ... | 2016
```

Changing the select runs `SubmitOrderHistoryDateRange()`: it sets
`ClearSessionFilters=true` and POSTs the serialized form with the token both
as a field and as a `__RequestVerificationToken` header, with jQuery's
`X-Requested-With: XMLHttpRequest`, then reloads. Search posts the same form
with `ClearSessionFilters=False`. The server keeps the range and the search
**in the session**: every later GET of the page, and of `?PageNumber=N`, is
filtered by them, the search survives to the next visit, and the page
renders them back as the selected option and the box's `value`.

Observed on the live site (2026-11-20):

- A search is scoped by the range: an order outside it is "No orders match
  your search criteria."
- Direct order numbers are searchable as well as seller ones.
- `ClearSessionFilters=true` with an empty search clears a search; so does
  submitting an empty search.
- The POST answers 200 with the page itself.
- No `Cross-Origin-Opener-Policy` header, so a tab the page opens keeps its
  opener (section 6).

This is why go-mtgban's `cmd/tcgHistory` (local branch
`codex/restore-tools-api`) said "change the search range in the tcgplayer
UI": it read whatever range the session held and could neither set nor check
it.

### 1.2 The list

The heading, `.breadcrumbs`, is one of:

| Heading | Meaning |
|---------|---------|
| `Viewing 1 - 10 of 31 order(s) placed in the last 30 days` | a range of the last N days |
| `Viewing 11 - 20 of 211 order(s) placed in 2025` | a year; also a search inside it |
| `You do not have any orders to display.` | a range with no orders |
| `No orders match your search criteria.` | a search that found nothing |

`#SellerOrderWidgetWrap > .orderWrap`, one per order, newest first, 10 a
page. The pager's `a.pageLast` links `?PageNumber=N` for the last page,
except on the last page itself, where it is `ui-state-disabled` and links
nowhere. A list of one page has no pager.

### 1.3 An order

Header (`.orderHeader`), pairs found by their `.orderTitle` label; any other
label refuses the order:

| Label | Value |
|-------|-------|
| `Order Date` | `November 09, 2026`, the day padded |
| `Channel` | `TCG Marketplace` |
| `Order Number` | `17B3D927-60B89F-0DA62`, a **seller** order; the first group is the seller's id, five hex digits on orders from 2020 and before (`33636-744618-D7765`), or `TCGPLAYER` on an order TCGplayer sold itself |
| `TCGPLAYER DIRECT #` | `261120-A3C0`, a **Direct** order; one seen live (2026-12-02) ends in `-MI`, `261127-A3C1-MI`, and is read and searched like any other |

The number is a bare text node after the label's `<br>`; a number of
another shape refuses the order. A seller order names its seller in
`[data-aid=spn-sellerorderwidget-vendorname] a`, except an order TCGplayer
sold itself (`TCGPLAYER-...`), whose span holds the plain text `TCGplayer`
and no link; a Direct order names a seller on each line (`.orderSoldby a`).

The summary, `table[data-aid=tbl-sellerorderwidget-productsinorder]`, is
read by label: `Quantity:`, `Subtotal:`, `Shipping:`, `Total:`, and
any number of tax rows: `Sales Tax (NY):`, plain `Sales Tax:` (seen at
$0.00), or Canada's `CA GST:` (also accepted: HST, PST, QST). Any other row
refuses the order. Never by position.

Notes are `div.orderAlert`. One refund is
`data-aid="div-sellerorderwidget-singlerefund"`:

```
A partial refund was issued on November 3, 2026 for the amount of $1.02. (Details)
A full refund was issued on November 3, 2026 for the amount of $7.63. (Details)
A shipping cost refund was issued on April 26, 2022 for the amount of $1.49. (Details)
```

Several are `data-aid="div-sellerorderwidget-refunds"`: "Multiple refunds
have been issued on this order for the total amount of $2.59." with
(Show) and (Hide) links and a hidden `span#Refunds_<order>` listing each
refund in the shape above, one per `<br>`. The listed refunds must come to
the total. A refund's date is not padded. Any other note refuses the order.

`<span class="pendingOrder">Pending</span>` in the header, where the
Contact and Rate buttons otherwise are, marks the order pending; eleven
orders from 2017 to 2020 carry it. A pending order is left out of an export
and counted on the tooltip.

Never read: `SHIP TO`, `BILL TO`, tracking, the welcome line (it prints the
account's email), store credit.

### 1.4 A line

`table.orderTable[data-aid=tbl-sellerorderwidget-ordertable]`, columns
`ITEMS`, `DETAILS`, `PRICE`, `QUANTITY` or the order is refused. Each field
from inside its own row:

| Field | Where |
|-------|-------|
| product id | `img.orderThumbnail`'s `data-original`, `.../product/4842_25w.jpg` -> `4842`; not `src`, and `0` (the `onerror` fallback) is none |
| name | the row's `a.nocontext` (the header has another, the seller) |
| set | the text after that link's `<br>`, `Ice Age` |
| game | the link's first path segment, `/magic/ice-age/portent` -> `magic` |
| condition, foil, language | `Rarity: C<br>Condition: Lightly Played[ Foil][ - Japanese]` |
| sealed | `Rarity:<br>Condition: Unopened` |
| price each, quantity | `$0.52`, `1` |

Conditions fold onto BAN's codes as go-mtgban folds TCGplayer's: Near Mint
`NM`, Lightly Played `SP`, Moderately Played `MP`, Heavily Played `HP`.
A printing not in English names its language after the condition. Details
of any other shape leave the line unread: it keeps what was read, says why,
and is never sent. A custom listing ("with photo") has no thumbnail and a
`/listing?q=` link, so no product id: it is unread too. So is a TCGplayer
Gift Card, the one line of an order TCGplayer sold itself: it links to
`/giftcard`, which names no game, and its details print the address it was
emailed to, which nothing reads. A line whose price or
quantity cannot be read refuses the order.

Every order must add up: its lines' quantities to `Quantity:`, their
`quantity x price` to `Subtotal:`, and Subtotal + Shipping + Tax to
`Total:`. Refunds come off after, not before. An order that does not add up
is refused, never exported short.

## 2. Where it runs

Manifest V3, no `permissions`, `host_permissions`, `background` or
`web_accessible_resources`; a test pins their absence. One content script on
`https://store.tcgplayer.com/*`, the host alone, for the history, and one on
`https://www.tcgplayer.com/*` for the cart (section 12). The history's path is decided in
`page.js`, the way the server reads it: `/myaccount/orderhistory` in any
letter case, with slashes doubled or not, and a trailing one or not. The
server answers `//myaccount/orderhistory` alike, a visitor was found there
(2026-11-21), and a match pattern for one spelling misses the others. On any
other path the script returns before it touches the page (`messages.js`
alone runs under the Message Center, section 3.1), and on the history
it gets no panel where the page has no filter form or heading (a sign-in
page). The history's requests are same-origin with the visitor's session; the
cart's go to `mpgateway.tcgplayer.com` and `mp-search-api.tcgplayer.com`, as
the cart page's own do.

## 3. Order numbers

Each order number becomes a `<button>` styled as a link. A click sets the
page's own `#SearchString` to the number (`.value` only: the box carries
jQuery autocomplete, and a key event would wake it) and submits the page's
own form with its own Search button, `form.requestSubmit(button)`. That is
what typing the number and pressing Search does: the token,
`ClearSessionFilters=False`, the number, and the range. The range is the
order's own year, set as `#DateRange`'s `.value` (its `onchange` would post
the range and reload first), since a search is scoped by the range and a
relative one moves on: an order of July 21, 2026, searched from Last 90 Days
in November, matches nothing. An order whose year the dropdown does not
offer, or whose date did not read, keeps the range selected.

### 3.1 From the Message Center

A message thread, under `/myaccount/messagecenter` (any letter case, slashes
doubled or not), heads its reply form with the order it is about:

```
<div id="messageCenterRightContainer">
  <div class="textLeft padding5">
    <label for="ThreadType" class="formLabel width90"> Order Number: </label>
    <div id="ThreadType"> 261128-D8F1 </div>
```

and dates it in a Details box beside the thread: a `.messageCenterTitle`
reading `Details`, then a table whose rows are `Direct Order Number:` (on a
Direct order) and `Order Date:`, `11/28/2026`. The thread's address is not
one this was read from; the script goes by that markup alone.

`messages.js` makes the heading's number, when it is an order number and
the heading's one text node, a link to
`/myaccount/orderhistory#ban-search=<number>&year=<year>`. The year is the
Details box's, and only when that box names the same order; otherwise the
link carries none. The history (`page.js`) reads that fragment, takes it
out of the address, so a reload does not search again, and searches as a
click on the number does, in that year when the dropdown offers it, unless
the session already holds that search in that range. A fragment whose
number is not an order number searches nothing, and neither does one on a
page reached from anywhere but the Message Center: the search stays in the
session, so no other site's link may set it. The link carries
`referrerpolicy="same-origin"`, so the history is told the thread's address
whatever policy TCGplayer's page sets; the address pasted by hand has no
referrer and opens the list as it is. The Message Center's page
carries no `__RequestVerificationToken`, so the search cannot be posted
from there; a fragment stays in the tab and is never sent to TCGplayer.

## 4. The walk

The panel offers every range `#DateRange` lists, in its order: the last 30, 90
and 120 days (shown as `30 days` and so on, to fit), then *All years*, its
own, then the years. It starts on the range the page shows. *Download CSV*
walks the chosen range, here called the year, since a relative range is walked
the same way but for one check, the date's, in step 3:

1. **Read the state fresh**: GET page 1 and take the range and search the
   session holds, and the token, from it.
2. **Set the year**: POST `DateRange=<year>`, `ClearSessionFilters=true`, an
   empty search.
3. **Read every page**, `?PageNumber=1..N`. Page 1 fixes the total, the page
   size and N, and N must equal `pageLast` (or be 1 with no pager). Every
   page must have the year selected and no search, a heading naming the year,
   its own slice of the same total, exactly that many orders, none seen
   before, every one read whole and, for a year, dated in it. A relative
   range has no date check: read live, its first day was N days before
   today (section 11), but today on TCGplayer's clock, which the visitor's
   need not share, so it rests on the heading and the counts. Anything else refuses
   the walk: the list moved (another tab changed the range), or an order
   could not be read, named by its number.
4. **Put back** the range and search from step 1 (`ClearSessionFilters`
   true for none, False to keep a search), then GET page 1 and check they
   took. This runs whatever happened in step 3, a refusal or Escape
   included. If it fails, the tooltip says "The order list was left on
   <year>; pick Last 30 Days again", naming the range and any search from
   step 1, since a reload would only show the year again. After a 429 it waits 45 s first (`BUSY_WAIT`,
   the word saying so), since TCGplayer has just asked to slow down. After
   a challenge it sends nothing, since anything sent meets the same check:
   the tooltip says to reload, pass the check, and pick that range again.

*All years* is steps 2 and 3 for each year the dropdown lists, newest
first, with step 1 once before them and step 4 once after: one POST and a
walk a year, so at least two requests a year and three more, 25 for the
eleven years listed today. The tooltip says so when it is chosen, before
anything is sent, and the word names the year being read (`2025: page 2 of
3`). Every year's pages are checked as that year's, an order is seen once
across all of them, and a refusal in any year puts the range back as
usual, naming the year the list was left on. Orders older than the oldest
year listed are out of reach, as they are on the page itself.

A year with no orders is an empty result, said on the tooltip, and no file.
A refused or stopped walk writes nothing.

One request at a time, 1.2 s apart (`PACE`, the siblings' figure, at which
the live walks of section 11 drew no challenge and no 429), 30 s each. A Cloudflare challenge
(`cf-mitigated: challenge`) or a 429 stops the walk; neither is answered in
code.

A tab closed mid-walk leaves the session on the year, visible in the page's
own dropdown. That is the one side effect, and the same POST the dropdown
makes.

A finished year is kept for the page's life, so asking for it again costs
no second walk; so is *All years*, and each year it read. A relative range
is walked each time, since it moves on as the days do.

## 5. The CSVs

Bytes as Go's `csv.Writer` writes them: quoted only when a value holds a
comma, a quote or a line break, quotes doubled, every row ending in LF.
The orders file is for a spreadsheet, so a seller's name is written with a
leading `'` when it starts with `=`, `+`, `-`, `@`, a tab or a CR, which a
spreadsheet would run as a formula; a seller names their own store. The
cards file of section 6 goes to mtgban alone and is written as read.

**`tcg-orders-<year>.csv`**, `tcg-orders-all.csv` for every year, or
`tcg-orders-last-30-days-<yyyy-mm-dd>.csv` for a relative range, dated the
day it was read, one row per order, in TCGplayer's order. The
first three are the columns go-mtgban's `tcgHistory` wrote and Card Kingdom's
history file shares, under the same names and meaning:

| Column | Value |
|--------|-------|
| `Order ID` | the number as printed |
| `Order Date` | as printed |
| `Amount` | `Total:` minus every refund, `$23.13` |
| `Kind` | `Seller` or `Direct` |
| `Seller` | the seller, or `TCGplayer Direct` |
| `Tax State` | the state a `Sales Tax (NY)` row names, `NY`; empty for a plain `Sales Tax`, for Canada's `CA GST`, or for no tax row |
| `Quantity`, `Subtotal`, `Shipping`, `Sales Tax` | the summary |
| `Refund` | the refunds' sum as a negative amount, `-$1.02`, or empty |
| `Tax Refund (est.)` | the part of `Refund` that was tax, as a negative amount, or empty without a refund; see below |
| `Total` | `Total:` with the refunds taken off, the same as `Amount` |
| `Total Tax` | `Sales Tax` with `Tax Refund (est.)` taken off |

`Subtotal`, `Shipping`, `Sales Tax` and `Refund` add up to `Total`.
`Tax Refund (est.)` sits beside `Refund` as the part of it that was tax, not
added to it, and `Total Tax` after `Total` is what tax the order came to.

A refund note gives one amount and never says how much of it was tax, so
`Tax Refund (est.)` is the refunds scaled by the order's own share of tax,
`Sales Tax` over `Total:`, rounded to the cent. It is exact for a full
refund, where it is the whole tax, and an estimate for any other. The saved
page's $1.02 partial refund, on a $215.06 New York order with $17.52 of
tax, comes to $0.08: a $0.94 card and its tax. The same order also holds a
$1.02 card, so the refund could equally have been that card with no tax;
the note alone cannot tell them apart.

**`tcg-order-<number>.csv`**, saved from the panel on one order (section 7),
one row per line of it, every line included: the columns of section 6, then
`Order`, `Order Date`, `Seller` (the line's own seller on a Direct order),
`Game` and `Language`. `Order`, not `Order Number`: docparse reads a header
holding "number" as the card's variant. `Name`, `Edition` and `Seller` are guarded like
the orders file's seller.

## 6. Send to BAN

Each order with a line that can be sent gets **Send to BAN** beside its
number: the BAN stroopwafel as a small round button, named "Send to BAN"
for a screen reader and on hover. The number and the icon share a span that
does not wrap, so the icon stays on the number's line, running past the
header's column if it has to. The lines are on the page already, so the click opens the tab with
nothing asynchronous in front of `window.open`. The protocol is Cardmarket's:

```
click       window.open("https://mtgban.com/upload/handoff")
handoff  -> { type: "mtgban-handoff-ready" }   from the opened tab, an mtgban origin
extension-> { type: "mtgban-handoff-rows", csv, rows, source: location.href }
```

The extension answers only the tab it opened, at one of mtgban's deployments
over https, and posts to the origin that spoke. Until that tab
speaks the word is `sending`: mtgban's page stays silent while the reader
is not signed in there or cannot upload, and says why in its own tab. A tab
closed before it spoke is noticed when this one gets focus back, with no
timer, and the send fails with "The upload page was closed; try again". One handoff waits
at a time: a second closes the first one's tab, which would otherwise wait
for rows that are not coming. A send goes out while a year walk runs too,
and leaves the panel to the walk: one that went says nothing, since the BAN
tab shows what it took, and one that failed is added to the walk's tooltip
when the walk ends.

The CSV holds only what mtgban's `internal/docparse` `ParseHeader` reads:

| Column | docparse | Value |
|--------|----------|-------|
| `TCGplayer Product ID` | `id`, resolved through go-mtgban's TCGplayer id space to the exact printing | product id |
| `Name` | name | the link's text |
| `Edition` | edition | the set line |
| `Foil` | printing | `Yes` / `No` |
| `Condition` | conditions | `NM`, `SP`, `MP`, `HP` |
| `Quantity` | quantity | |
| `Price` | price | plain dollars, `0.52` |

Never a header holding "number" (docparse reads it as the card's variant),
and never one of exactly "TCGplayer Id" (a SKU, which wipes the product id
when it is unknown).

Left out of a send and counted on the tooltip: lines of a game BAN is not
wired for here (Magic alone until a page shows another game's slug), sealed
lines (until the uploader is known to resolve a sealed product id), lines
not in English (docparse reads no language, so the product id would price
the English printing), and lines not read whole. A refunded order's tooltip says the refund does not
name its cards.

**Site side.** mtgban-website's handoff page answers only origins in its
`handoff_origins` (the infrastructure file, edited from the admin tab):
`"https://store.tcgplayer.com": {"name": "TCGplayer"}`. It must be `store.`,
the origin of the window that opens the tab and posts to it. Without the
entry the page never says it is listening, and the send waits. The handoff
lands in whichever mode, uploader or buylist, the reader last used.

## 7. The panel

The shared panel (`core/ui.js`): the stroopwafel and "TCG BANner", one word, a
mark, a drawn tooltip, one row (the range, *Download CSV*). Until it is asked
for something, and again when the range changes, the word is `ready` with a
tick, and with no word the heading drops its dash. On a list a search has
narrowed to one order (a search is set, the heading counts one order, and that
order is read whole), the row is that order's instead: *Download CSV* saves
its cards with no request, and *Send to BAN* does what the icon beside its
number does, disabled when none of its lines can be sent. A fixed width;
nothing is written under the row and nothing carries a `title`. While a walk
runs the word is `reading` until its first page, while it reads the page
shown and sets the range, then the page being read (`page 3/22`); every
control in the row is disabled, Escape stops it, and the page asks before it
is left. Done, the word counts the orders and a tick stands beside it; the
tooltip names the file, the pages read, pending orders left out, and a range
that could not be put back. A refusal is a red cross with the reason. A send
says how many cards went, and what was left.

## 8. Fixtures

`tests/fixtures/orders.html` is cut from a saved page by
`scripts/cut-fixtures.mjs`, and `tests/fixtures/message.html` from a saved
thread by the same script given `message:<path>`. That one keeps only the
heading's label and number and the Details box's two rows, the number and
date made synthetic in the order's own year, and refuses to write if any
other text is left. It keeps TCGplayer's markup from an allowlist of
attributes and drops the welcome line, the address and tracking cells'
contents, the rating buttons and modal. Order numbers, sellers, prices,
taxes, dates and refunds are synthetic, and each order still adds up; cards,
sets, conditions and product ids stay. The script checks its output for
everything it removed and writes nothing if it finds any, and
`tests/repo.test.js` scans every fixture for an email, a long digit run, a
token, an address or tracking link, the welcome line and a real seller.

## 9. Build order

1. Scaffold, the plan, and this file.
2. Read a page, against the fixture and saved pages.
3. The year walk and both CSVs.
4. Order buttons.
5. Send to BAN.

## 10. Not yet

- Choosing uploader or buylist mode from the handoff. `/upload` reads
  `mode` with `strconv.ParseBool` and writes it to a forever cookie, which
  would break the handoff's promise to change nothing beyond the request;
  done right, the rows message carries a bool and `/upload` honours it for
  that request alone.
- Other games, once a page shows their slugs and sealed, once the uploader
  is known to resolve a sealed product id.
- A kept file: a finished year is kept for the page's life alone.
- Damaged, signed and the like, once a page shows how TCGplayer prints them.
- Sending a line not in English, once the uploader reads a language.
- A date check on a relative range, once it is known which clock TCGplayer
  counts today by (section 11).

## 11. Checked on the live site

The reader and the walk's checks ran three times in the account's own tab,
one request every 1.2 s, with no challenge and no 429, and the range was put
back after every walk and checked:

- 2026-11-20: every year the dropdown offers.
- 2026-11-21: 2026 back to 2019, and stopped during 2018.
- 2026-12-02: the last 30, 90 and 120 days, then *All years*, then Send to
  BAN, with the panel's own scripts.

| Year | Orders | Pending | Pages | Lines |
|------|-------:|--------:|------:|------:|
| 2026 | 158 | 0 | 16 | 1,926 |
| 2025 | 211 | 0 | 22 | 1,690 |
| 2024 | 304 | 0 | 31 | 1,641 |
| 2023 | 118 | 0 | 12 | 640 |
| 2022 | 144 | 0 | 15 | 578 |
| 2021 | 23 | 0 | 3 | 42 |
| 2020 | 86 | 1 | 9 | 484 |
| 2019 | 28 | 3 | 3 | 83 |
| 2018 | 36 | 5 | 4 | 195 |
| 2017 | 27 | 2 | 3 | 266 |
| 2016 | 0 | 0 | 1 | |

The table is the third pass's *All years*. Orders count the pending ones;
lines are those of the orders read, as an export has them. Before 2026,
orders and pages are the same in all three passes. The second pass counted
pending orders' lines too, 37 in 2020 and 3 in 2019, and not the six orders
TCGplayer sold itself, five in 2023 and one in 2024, which the third pass
read whole. Each of those six is one TCGplayer Gift Card (section 1.4),
never sent. Every page had the range selected, named it, held its own slice
of the total and as many orders as it said. One line, a custom listing, had
no product id.

Across the second pass (2019 to 2026, and the part of 2018 read before it
stopped): 48 full refunds, 183 partial and 5 of shipping cost; tax rows of
859 `Sales Tax (XX)`, 203 plain `Sales Tax` and 2 `CA GST`; 7 sealed lines
and 5 not in English (4 Japanese, 1 Spanish). In the first pass every line
was Magic.

**All years** read 1,124 orders and left 11 pending out, over 119 pages and
133 requests, in 8 min 21 s: about 3.5 s a page, `PACE` and TCGplayer's
own answer.

**The relative ranges**, read at about 01:15 Eastern on 2026-12-02:

| Range | Orders | Pages | Lines | Oldest order |
|-------|-------:|------:|------:|--------------|
| Last 30 Days | 27 | 3 | 531 | 2026-11-02 |
| Last 90 Days | 46 | 5 | 723 | 2026-09-19 |
| Last 120 Days | 56 | 6 | 784 | 2026-08-04 |

Each was the newest orders of 2026's walk, order for order. Last 30 Days
held 2026-11-02 and not 2026-11-01, and Last 120 Days held 2026-08-04 and
not 2026-07-31: the first day is N days before today. Last 90 Days, with no
order between 2026-08-24 and 2026-09-19, agrees. The first read of the three
stopped at a Direct order numbered `-MI` (section 1.3), until the reader
read that shape.

**Send to BAN**, on a Direct order of 52 lines and 94 cards, every line
sendable: the panel said "Sent 94 cards", and mtgban.com's upload opened
headed TCGplayer with 94 cards in 41 rows, one for each printing, condition
and price among the 52 lines, and nothing refused. `handoff_origins` lists
`https://store.tcgplayer.com`.

## 12. The cart

`https://www.tcgplayer.com/cart` is a page of TCGplayer's own app, reached
with or without a load and drawn after it, so the script on
`www.tcgplayer.com` looks at the path every half second and draws its
buttons wherever a redraw has left none.

### 12.1 The page

Each seller's items are one package (read 2026-11-27 on a saved cart of 30,
and 2026-11-28 on a signed-in one):

```
<div id="package-0723a9ff" class="package">
  <article class="package-tab-container" data-testid="packageContainerFor-<seller>">
    <section class="tab-header non-direct-package">
      <a href="https://www.tcgplayer.com/sellers/<Seller>/0723a9ff"><span class="tab-title"><seller></span></a>
    <section class="tab-content non-direct-package" data-testid="nonDirectPackage-0723a9ff">
      <ul><li> ... Remove | Save for later </li> ...
      <div class="all-items-actions">
        <button data-testid="btnRemoveAllItems">Remove all items</button>
        <button data-testid="btnSaveAllItems">Save all items</button>
```

The eight hex digits are the seller's key. TCGplayer Direct's package is
`<div id="package-UZyqerwO">`, its content `data-testid="directPackage"`,
with the same row of actions; its `.tab-title` also holds a tooltip's
sentence, so a package is named by its article's `packageContainerFor-`
test id. A gift card's package is `giftCardPackage`, by TCGplayer's script,
not yet seen on a page.

### 12.2 The API

Read from the cart page's own script (2026-11-27) and run on a signed-in
cart (2026-11-28). The cart's key is the
`CK` in the `StoreCart_PRODUCTION` cookie, `CK=<32 hex>&Ignore=false`,
which the page can read; every call is to
`https://mpgateway.tcgplayer.com/v1/cart/<key>/` with the visitor's cookies:

| Call | What |
|---|---|
| `POST validatecart?validateForCheckout=false&countryCode=US` | the cart: `results[0].cartItems` |
| `DELETE items/bulkdelete`, `{items: [cartItemId]}` | takes items out; answers with no body |
| `POST items/bulkadd`, `{items: [{sku, sellerId, channelId: 0, requestedQuantity, price, isDirect, customListingKey}]}` | adds listings, each from its seller, Direct or not as `isDirect` says |

A cart item carries `cartItemId`, `sku`, `sellerId`, `sellerKey`,
`quantity`, `currentPrice`, `savedPrice`, `sellerOriginalPrice`,
`sellerQuantityAvailable`, `resultingQuantity`, `isDirect`,
`isConsignment`, `isSYP`, `customListingKey`, `giftCardKey` and `status`:
no names. An item with `isDirect` is in Direct's package whoever sells it,
and every other item in its seller's, as the page's own script sorts them.
The page names cards from `POST
https://mp-search-api.tcgplayer.com/v1/product/getProductForSkus` with a
list of skus, which answers `results[0]` with each sku's `productName`,
`setName`, `condition` and more, and sellers from its own shipping data.
The page itself loads the cart with
`validatecartandautosaveforlater`, which also moves what is no longer for
sale to Save for later; the extension asks `validatecart`, which moves
nothing.

Save for later (`v1/cart/movetosaveforlater`, and back with
`v1/wishlist/movesaveforlatertocart`) keeps a card's `sku` and quantity but
not its seller: a saved item comes back from whichever seller TCGplayer
picks. So the extension does not use it. `bulkadd` with a seller and a price
is what the page's own undo of a removed package sends.

Direct's stock comes from `POST
https://mp-search-api.tcgplayer.com/v1/search/directQuantitiesAtPrice`,
`{items: [{sku, productId, price}], nonDirectSellersInCart: [sellerId]}`,
which the page asks for its Direct items. It answers `results[0]`, one entry
per card and price: `sellerQuantities`, each Direct seller's `{sellerId,
quantity, isConsignment}` at that price, and `directInventoryAvailable`. The
page counts what Direct can ship as the sellers' quantities not on
consignment, no more than `directInventoryAvailable`, and the consigned ones
on top. `directInventoryAvailable` is the card's, the same at every price
asked (43 at five prices of one card, 3 at two of another), and counts what
Direct's package already holds of the card from any seller: a cart holding
3 of a card in Direct, listed at $0.39 by two sellers, had no room for a
fourth from the sellers listed at $0.40, and an add of it with `isDirect:
true` came in as not Direct (read 2026-11-28). A seller named in `nonDirectSellersInCart` is left out of the
answer, so the extension names none. A listing's quantity counts what the
cart already holds of it. A seller's listing can ship by Direct and still be
in the cart as not Direct, when it was added with `isDirect: false`; adding
it again with `isDirect: true` puts it in Direct's package (read 2026-11-28).

### 12.3 Only this seller, Put back and Clear

**Only this seller** sits in a row of its own below each package's *Remove
all items* and *Save all items*. The package is read off the page at the
click, and one the cart holds nothing of is refused, with nothing taken out. It
reads the cart, keeps every item in another package (a gift card stays)
with its seller, the name the page heads its package with, its price and
quantity in localStorage,
`banner-tcgplayer-stash`, takes them out in one `bulkdelete`, and reads the
cart again: an item of this run still there, by its `cartItemId`, comes off
the set-aside list and is counted. Only that package is left to check out.
An entry the cart already holds again before the run, put back by hand, is
dropped first, and a listing set aside again joins its entry (the same sku,
seller and Direct) rather than standing twice.

**Put back**, on the panel, reads the cart, adds in one `bulkadd` what is
set aside and not in the cart already (the same card from the same seller,
as many), and reads the cart again. What came back is told by what the cart
gained of each card from each seller:

- a listing that came back is off the list, and a price TCGplayer now asks
  that is not the one set aside is named with both;
- one that came back Direct where it was not, or not Direct where it was, is
  off the list too, and named;
- one that came back short is named with how many of how many, and the rest
  stays set aside, with how many of it the cart then held (`beside`), so
  those copies do not pass for the rest being back;
- one none of which came back is no longer for sale, and named.

Only for those does it ask the catalogue for the cards' names; a card it does
not name is told by its SKU. If the add is refused, everything that did not
come back stays set aside to try again. The cart's counts from before the add
are kept with the list (`adding`) until the check is read, so after a check
that failed the next run first takes off the list what the cart has gained,
and no copy is added twice.

**Clear**, in red beside it, forgets what is set aside once the visitor says
yes to the browser's question, and asks TCGplayer nothing: the cart stays as
it is. Both are off while nothing is set aside or a run goes.

**Consolidate**, in green, follows *Only this seller* on Direct's package
alone.
It reads the cart, asks the catalogue for the product id of each card not
in Direct, and asks Direct's stock for each of those cards at the price it
is in the cart. For each card and price it plans Direct listings for as
many as the cart holds there, Direct's and the others together, no more
than Direct can ship: from the non-Direct items' own sellers first, then
the other Direct sellers, each no more than its listing has beyond what
Direct's package already holds of it. What Direct can ship of a card is its
`directInventoryAvailable` less every copy not on consignment Direct's
package holds of the card, at any price, and a card at two prices shares
it. Then it keeps every non-Direct item
set aside, as Only this seller does, takes them out in one `bulkdelete`,
adds the plan in one `bulkadd`, and reads the cart again. What Direct
gained of a card at a price comes off the set-aside list; the rest stays
there, named with how many of how many, for Put back. Nothing is taken out
before the catalogue and the stock have answered.

A set-aside listing is held again only Direct or not as it was set aside,
so a card set aside from a seller whose Direct listing is in the cart is
still put back.

Requests go one at a time, `PACE` apart. TCGplayer's page does not hear of a
change made through the API, so a run that changed the cart reloads it, and
the panel shows what was done again once the page is back (sessionStorage,
`banner-tcgplayer-said`). A run that changed nothing leaves the page as it
is. One whose last read of the cart does not answer reloads the page too when
TCGplayer took the change, and otherwise says to reload it. A run goes on when
the visitor leaves the cart for another page of the app: that page is not
reloaded, what was done is told on coming back, and coming back sooner shows
the run still going.

Run on a signed-in cart of six items from five packages, Direct's among
them, and on one of 52 items from 37 packages (2026-11-28): both buttons in
each direction, Direct's package kept and set aside, every listing back
from its seller at its price, and the panel's word kept across the reload. A
listing that sold out, changed price, or came back short or not Direct has
not come up live. Consolidate was run on a cart of 110
items, 13 of them from six sellers outside Direct (2026-11-28): 37 of their
47 cards moved into Direct from their own sellers at their own prices, and
the 10 Direct had no room for were set aside, each as the stock answer
said.
