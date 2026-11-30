# BANner for Journey's End Games

**JE BANner** is BANner's panel on Journey's End Games' account pages.

- **On your orders** (`account.journeysendgames.com/orders`) you pick a
  year, every year, or the last 30, 90 or 120 days, and download a CSV of
  those orders, one line each: number, date, status, copies, subtotal,
  shipping, taxes, discount, total and refunded, in dollars. The list shows
  no dates or totals, so each order is opened in turn in the tab, about two
  seconds an order; keep the page open until it is done.
- **On an order** (`account.journeysendgames.com/orders/<id>`) it sends the
  order's Magic singles to BAN, or saves them as CSV: the TCGplayer id where
  the store tags the product with one, then name, set, treatment, finish,
  grade, language, how many and what each copy cost, in dollars, before any
  discount code. mtgban finds each printing from those columns. Sealed
  product, gifts and other games are left out and counted.

- **On your cart** (`journeysendgames.com/cart`) it sends the cart's Magic
  singles to BAN, or saves them as CSV, in the same columns as an order,
  priced as the cart lists them.

It reads the page with the session your browser already has, and asks the
shop's public catalogue what each product is, so it needs no permission.
Send to BAN works once mtgban lists `https://account.journeysendgames.com`
and `https://journeysendgames.com` among the sites it takes lists from.
