# BANner for MVP Sports and Games

**MVP BANner** is BANner's panel on MVP Sports and Games' account pages.

- **On your orders** (`go.mvpsportsandgames.com/MyOrders`) you pick a year,
  every year, or the last 30, 90 or 120 days, and download a CSV of those
  orders, one line each: number, date, status, the first item's title as the
  list cuts it, total, paid and due, in dollars. The list gives all of it,
  so no order is opened.
- **On an order** (`go.mvpsportsandgames.com/OrderDetails/<id>`) it sends
  the order's Magic sealed products to BAN, or saves them as CSV: the name,
  with the store's flags, brand and pack count taken off, "Sealed", how many
  were ordered and the price each, in dollars, then the store's own title
  and SKU. mtgban looks each name up among its sealed products and lists
  the ones it cannot find. Singles, which the store titles with no set, and
  other games are left out and counted.

It reads the page with the session your browser already has, so it needs no
permission. Send to BAN works once mtgban lists
`https://go.mvpsportsandgames.com` among the sites it takes lists from.
