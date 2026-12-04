# BANner for MTGMintCard

**MMC BANner** is BANner's panel on MTGMintCard's account pages and cart.

- **On your order history** (`www.mtgmintcard.com/account-order-history`),
  which lists purchases and buylist sales together, you pick a year, every
  year, or the last 30, 90 or 120 days, and download a CSV of those records,
  one line each: record number, date, purchase or buylist, status, copies,
  subtotal, discount, shipping, total, store credit and, for a sale, what
  the store offered. Each record is opened for its copies and amounts; that
  takes a second and a half a record, so keep the page open until it is
  done. A cancelled or refunded purchase is all zeros, and a sale not yet
  graded has its offer alone.
- **On a purchase** it sends the purchase's cards to BAN, or saves them as
  CSV: name, set, the words of the name's parentheses, finish, condition,
  language, how many, and what each copy cost after any coupon.
- **On a buylist sale** it does the same with what the store paid for each
  copy as it graded it. A copy the store found missing, or took for nothing,
  is left out; a copy not yet graded goes at the offer, with no condition.
- **On the cart** it does the same with the cart's cards and prices.

It reads the pages with the session your browser already has, so it needs no
permission. Send to BAN works once mtgban lists `https://www.mtgmintcard.com`
among the sites it takes lists from.
