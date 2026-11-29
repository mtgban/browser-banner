# BANner for CardTrader

**CT BANner** is BANner's panel on CardTrader's orders
(`www.cardtrader.com/<locale>/orders`).

- **Your Done orders as CSV.** Pick a year, every year, or the last 30, 90
  or 120 days, and click *Download CSV* for one line per order: code, date,
  seller, state, cards, subtotal, shipping, fees and total in the currency
  you paid in, and the total in dollars. CardTrader's range only bounds the
  start, so the extension asks from the range's first day, reads every page
  of fifty, keeps the orders of the year you picked, and saves nothing
  unless it read every order the tab counts.
- **The order shown, to BAN or as CSV.** On any tab (Done, Paid, Sent,
  Arrived and the rest), *Send to BAN* opens mtgban's uploader and hands it
  the order's Magic cards: name, set, collector number and version, finish,
  condition, language, how many, and what each copy cost in dollars at the
  order's own rate. mtgban finds each printing from those columns. *CSV*
  saves the same lines, with the price you paid and CardTrader's set code
  and blueprint. Sealed Magic goes too; other games are left out and
  counted; a cancelled order is refused.

It reads CardTrader's own order JSON with the session your browser already
has, so it needs no permission. Send to BAN works once mtgban lists
`https://www.cardtrader.com` among the sites it takes lists from.
