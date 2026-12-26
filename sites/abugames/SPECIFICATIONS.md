# BANner for ABU Games: specification

What the extension does on ABU Games, what it reads, and the rules it keeps.
Every fact about the pages here was read on 2026-12-04, off a signed-in
account's order list, 114 orders from 2018 to 2026, and its buylist, 224
buylist orders from 2018 to 2026, a first and a last page of each saved
whole.

## 1. What it is

A content script on `https://abugames.com/*`, with the panel every store
shares (the "ABU BANner" heading, a mark, a drawn tooltip, one row of
controls). The site is one Angular app that changes its address without
loading, so the script looks at the address twice a second and puts up the
panel it calls for: the order history's on `/account/orders/list`, the
buylist history's on `/account/buylistorders/list` (section 3), and none
elsewhere. The panel stays up while it walks a list, and on the app's error
page.

## 2. The pages

The app is served behind Cloudflare with no `Content-Security-Policy` and
no `Cross-Origin-Opener-Policy`. It asks `api.abugames.com` for everything
with a token it keeps in the page's `localStorage`; nothing here reads the
token or asks the API.

- **A list** is a section headed `<n> orders`, the count the list holds,
  then a pager, the page's orders, and the pager again. The pager is an
  input and buttons: `PREVIOUS`, page numbers, the page in front disabled,
  and `NEXT`, which the last page has not. Each press has the app ask its
  API and draw the page in its place, in about a third of a second.
- **An order** is a table of two rows, its columns' headings and its cells.
  On the order list: `order #`, `order placed`, `order status`, `total`,
  `ship to`, `points`. On the buylist: `buylist order #`, `buylist placed`,
  `buylist status`, `total`, `payment type`, `details`.
- **Fifteen orders** a page, newest first: an order's number is digits, a
  buylist order's `B` and digits; placed is `2026-11-18 13:17:50`; status
  as the store writes it (`SHIPPED`, `CANCELLED`, `Completed`,
  `Cancelled`); total `$1,192.50`; points `0`, `0.00`, `188.68`, `-35.57` or
  `-9.4100000000001`, written as the page writes them; payment
  type `Trade` on every buylist order seen; details `Coming soon` on every
  one.
- **Other tabs** of the order list, `/account/orders/completed`, `pending`
  and `cancelled`, are the same list filtered; the panel is on All Orders
  alone.
- **The ship-to column** holds the account's name and address; it is never
  read.
- **The error page.** The app goes to `/error`, "We are experiencing
  technical errors", whenever one of its API requests fails. On the account
  read it did so on its own, twenty seconds to a minute after loading a
  list, with Chrome's debugger attached to the tab and every request the
  page timed answering 200.

## 3. The histories

One line per order, newest first: Order Number, Order Date, Status, Total,
Points on the order list; Buylist Number, Buylist Date, Status, Total,
Payment Type on the buylist; dates as placed, amounts in dollars. The range
is the other stores': the last 30, 90 or 120 days, every year, or one year
back to 2018. The files are `abu-orders-<range>.csv` and
`abu-buylist-<range>.csv`.

The walk starts from the first page, pressing the pager's `1` where another
is in front, and reads each page as drawn. It stops at the first order older
than the range; otherwise it presses `NEXT`, `PACE` after the last press,
and waits for the next page to be drawn, for at most `DRAW_WAIT`. A page is
drawn once it holds all its orders: as many as the first page, or on the last
what the count leaves, since the app may move its pager before the orders
come. Every page must be that full, and give the same count, its number in
the pager, orders newest first and none seen before; a walk that finds no `NEXT` must have read the count.
Otherwise nothing is saved. An order whose number, date, status, total, or
points or payment type does not read is left out and counted. The app
leaving the list, to its error page or anywhere else, stops the walk, and
the panel says so there. Escape stops it.

Read live on 2026-12-04: the order list's 8 pages and the buylist's 15
walked whole, all 114 and 224 orders read. With `PACE` at 1.5 seconds the
app went to its error page on the buylist's walk, which stopped and said
so; at half a second both walks finished, each in under twenty seconds.

## Not yet

- **An order's cards.** Neither list shows them, the app has no page for
  one order, and a buylist order's details read `Coming soon`. Its API
  would need the app's token, which is not read.
- **The carts.** The store has a cart and a buylist cart, both empty when
  read; filling them to read changes the account's carts at the store.
