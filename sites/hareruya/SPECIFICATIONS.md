# BANner for Hareruya: specification

What the extension does on Hareruya, what it reads, and the rules it keeps.
Every fact about the pages here was read on 2026-11-28, off a signed-in
account's whole list of 10 orders, 2019 to 2026, each order's page fetched
as section 3 says, and off a saved list.

## 1. What it is

A content script on `https://www.hareruyamtg.com/en/mypage/shopping_history*`,
with the panel every store shares (the "HA BANner" heading, a mark, a drawn
tooltip, one row of controls). On the order history,
`/en/mypage/shopping_history`, it saves the orders as CSV, one line per order
(section 3). On an order, `/en/mypage/shopping_history/detail/<id>`, it sends
the order's cards to BAN or saves them as CSV (section 4). The Japanese
pages, under `/ja/`, are not read.

## 2. The pages

- **The order list** is `ul.ec-orderHistory__list`, one
  `li.ec-orderHistory__list__item` an order, newest first, after a heading
  item (`--th`): the date, `MM/DD/YYYY`; the order's number, eight digits,
  in a link to its page, `/en/mypage/shopping_history/detail/<id>`, whose id
  is another number; one English product line per row of the order, with no
  count or price; the total paid; the payment method; and the order's
  progress as a picture. `.count_number` says how many orders there are,
  "10 Items". The list takes `pageSize` (10, 20, 50 or 100) and `page`.
- **The progress picture** is `shopping_status_<n>.gif`, the same on both
  pages: 1 confirming the order, 2 confirming payment, 3 canceled, 5
  shipped, 6 preparing, 7 a temporary order. No picture 4 was served.
- **An order's page** has `table.formdetail_.order_` (Order ID, Order Date,
  Commit Date, empty on a canceled order), the progress picture in
  `.processimage_`, `table.formlist_.goodslist_` with one row per product
  line (`td.name_`, `td.qty_`, `td.amt_`, the row's total with tax), and
  `table.formdetail_.sales_`: Item Total(tax incl.), Postage, Fee, Points
  Used, Order Total(tax incl.) and Points Earned, each in yen or points,
  whole numbers. Those six are all the 10 orders hold. The rest of the page
  is the account's (sender, payment, delivery, shipping address) and a
  second list of the order's products, each linked to its product page, by
  delivery; none of it is read.
- **A product line** on an order's page is the shop's Japanese one:
  `【EN/NM】(121)《アエリド・コンストラリ/Aerid Konstrari》[FRA] 金R` is the
  language and grade, the collector number, the Japanese and English names,
  the set and the colour and rarity. The list writes the same line in
  English, `【EN/NM】(121)《Aerid Konstrari》[FRA]`.

The pages carry no `Cross-Origin-Opener-Policy` and no
`Content-Security-Policy`.

## 3. The order history

One line per order: Order Number, Order Date, Status, Items (copies), Item
Total, Postage, Fee, Points Used and Total, in yen, newest first. The range is
the other stores': the last 30, 90 or 120 days, every year, or one year back
to 2008. The list is read 100 orders a page from the first, until it holds
every order `.count_number` says or an order is older than the range; then
each order in range is opened, `PACE` between one request and the next. A
page past the last is the list with no order on it. A walk that ends
anywhere else, on a page that adds no order or with a count that does not
read, saves nothing and says so, since what it has would pass for the
whole history. The file is `hareruya-orders-<range>.csv`. A page with
no list, or an order's page that is not the order the list named, saves
nothing for it and says why. Escape stops the read.

What an order came to is its page's totals, and only where they add up: its
rows come to Item Total, and Item Total, Postage and Fee less Points Used
come to Order Total. All 10 orders do but one canceled one, whose page has
its one row at no copies and ¥0, Item Total ¥0, Postage ¥560 and Order Total
¥3,560, which the list prints as ¥560. Any total not read, or a label not
known, leaves the amounts empty and the panel names the order. A canceled
order is all zeros.

## 4. An order's cards

Read from the page on the click. One line per row with copies, in the
page's order: Name, Set, Variant, Finish, Condition, Language, Quantity,
Price, Yen, Title, headed so mtgban's upload reads each; Language, Yen and
Title are read by no rule. The upload reads the collector number and a line's other
words from one column, so Variant carries both.

`split.js` takes the line apart, and mtgban's matcher finds the printing:

- **Name** is the English name, the first one where a line has two (a
  card's two faces, or a Secret Lair card named twice).
- **Set** is the brackets' code. A promo's, `[XLN-P]`, is its promo set's
  code, `PXLN`; any other suffix, `-BF` or a double feature's `-VOW`, goes.
  `[PWシンボル付き再版]` is The List, its number the reprint's own, `MOM-334`;
  `[Pスタンプ_DOM]` is DOM with "Promo Pack". Where the brackets hold only a
  promo mark, `[流星マーク]` or `[DCIマーク]`, the set comes from the
  parentheses: スタンダード・ショーダウン is Showdown Promo, WPNプロモ WPN
  Promo, GPプロモ GP Promos, ジャッジ褒賞 Judge Foil, and その他イベント記念系
  and 卯年プロモ Other Event Promo, as the list names them.
- **Variant** is the collector number, then each marker in the list's
  English: 拡張アート Extended Art, ボーダーレス Borderless, ショーケース
  Showcase, 旧枠 Retro Frame, フルアート Full-Art, ファイレクシア語
  Phyrexian, プロモスタンプ付 and Promo Stamped Promo Pack, 金枠 Gold Frame,
  プロモパック Promo Pack, プレリリース Prerelease, and a special foil's kind
  (サージ Surge, リップル Ripple, 銀幕 Silver Screen, ファーストプレイス First
  Place), then any other words, a player's name among them. SLD構築済み and
  ギリシャ語 are left out, as the list leaves them out. The colour and rarity
  go.
- **Finish** is Foil, Etched (エッチング or Foil Etched) or Nonfoil.

A marker not known stays in Variant as it is, and the panel counts the lines
that carry one.

Measured through mtgban-website's `internal/docparse` against the
2026-11-25 datastore, the 249 lines of the 10 orders each resolve to one
printing but 5, whose lines name no single printing (three Showdown Carnage,
a Showdown full-art Swamp, a rabbit-year Swiftfoot Boots), and the
order page's lines resolve to the same printings as the list's English ones
but one, an Extended Art Victimize the English line calls Alternate Frame,
with no number, and the order page gets right.

Price is a copy's yen, its row's total over its count, in dollars at the
day's rate from the feed go-mtgban reads; with no rate it is empty, and
counted. Left out and counted: a row with no copies, and a row whose count,
amount or name does not read. A canceled order has no cards to send. Send to
BAN opens mtgban's `/upload/handoff` on the click, and hands it the CSV once
the rate is in; its results name the store once `https://www.hareruyamtg.com`
is one of mtgban's `handoff_origins`.

## 5. The panel

A range picker and Download CSV on the list; Send to BAN and CSV on an
order. The heading counts pages, then orders, as they are read. What a
finished read has to say is on the tooltip.

## Not yet

- **The Japanese pages.** Their dates and labels have not been read.
- **The cart.** No saved page of it yet.
- **Other games.** No order with one yet.
