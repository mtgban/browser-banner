# BANner for Journey's End Games

**JE BANner** is BANner's panel on Journey's End Games' account pages.

- **On an order** (`account.journeysendgames.com/orders/<id>`) it sends the
  order's Magic singles to BAN, or saves them as CSV: the TCGplayer id where
  the store tags the product with one, then name, set, treatment, finish,
  grade, language, how many and what each copy cost, in dollars, before any
  discount code. mtgban finds each printing from those columns. Sealed
  product, gifts and other games are left out and counted.

It reads the page with the session your browser already has, and asks the
shop's public catalogue what each product is, so it needs no permission.
Send to BAN works once mtgban lists `https://account.journeysendgames.com`
among the sites it takes lists from.
