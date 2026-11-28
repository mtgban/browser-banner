# BANner for Hareruya

**HA BANner** is BANner's panel on Hareruya's English pages.

- **On your order history** (`www.hareruyamtg.com/en/mypage/shopping_history`)
  you pick a year, every year, or the last 30, 90 or 120 days, and download a
  CSV of those orders, one line each: order number, date, status, copies,
  item total, postage, fee, points used and total, in yen. The list says
  neither how many copies an order holds nor what it came to item by item,
  so each order is opened; that takes a second and a half an order, so keep
  the page open until it is done. A canceled order is all zeros.
- **On an order** it sends the order's cards to BAN, or saves them as CSV:
  name, set, number and treatment, finish, grade, language, how many, and
  what each copy cost, in dollars at the day's rate and in yen. mtgban finds
  each printing from those columns.

It reads the pages with the session your browser already has, so it needs no
permission. Send to BAN works once mtgban lists `https://www.hareruyamtg.com`
among the sites it takes lists from.
