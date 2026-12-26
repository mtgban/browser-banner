# AGENTS.md

Guidance for AI coding agents working on Journey's End Games' part of
**BANner**, the browser extension: it sends an order's Magic singles to
mtgban's uploader or saves them as CSV. Read `SPECIFICATIONS.md` for what it
does and what is known about the store's pages; this file is about how to
work on it without breaking it.

The root's `AGENTS.md` holds here too: how to run the tests, the rules, the
traps and the commits. This file says only what is this store's own.

## The one rule that matters

**Verify against saved orders, not against a fixture.**

```
JE_SAVED="<order.html>:<order.html>" bun test sites/journeysend
```

Each page is an order's page saved with every line drawn ("Show more"
pressed until it goes), beside the catalogue's answer for its products,
`<page>.products.json`, asked as `src/read.js` asks it.
`tests/saved.test.js` reads each, prints what it made of it, and checks
every line reads and has a price. Without the variable it skips.

**Saved pages are not committable as they are.** An order's page carries the
account's name, email, postal address, phone number, payment and tracking. The
fixtures are cut by `scripts/cut-fixtures.mjs`, which runs `scripts/cut.js`,
never by editing a saved page down; `tests/repo.test.js` scans every fixture
for what a cut must never keep. `tests/cut.test.js` cuts the fixtures again
and expects them back. The account pages' Content-Security-Policy refuses a
request to anywhere but Shopify's own, so a page is saved through a window it
opens, not by posting it.

## Layout

```
src/ui.js        core/ui.js's panel and download, the panel headed JE, its words and buttons
src/split.js     a single's title into the columns mtgban's upload reads
src/read.js      an order's page, "Show more", and the catalogue's products
src/order.js     an order's cards, and their CSV
src/history.js   the order list's orders, an order's date and totals, the history CSV
src/listpanel.js     the panel an order and the cart share: Send to BAN and CSV
src/orderpanel.js    an order's panel, reading the order as drawn
src/historypanel.js  the list's panel: the range, and the walk through the orders
src/cart.js      the storefront's cart, read into an order's rows
src/cartpanel.js content script on the cart: the shared panel, reading the cart
src/handoff.js   core/handoff.js's sender, Magic only, the store's words
src/page.js      content script: follows the app's address to the panel it calls for
scripts/cut.js            cuts a fixture from a drawn order and its products
scripts/cut-fixtures.mjs  runs it on saved pages, locally only
tests/panel.js   stands the script up in a window, drawing an order as the app does
tests/mutations.json  each guard, the text that breaks it, the test that fails
tests/           bun + happy-dom, no browser
```

## Rules

- **Split, do not resolve.** `split.js` takes a title apart into name, set,
  treatment and grade, and mtgban's matcher finds the printing. Nothing here
  decides which printing a line is.
- **The id is the store's tag, and only that.** A product tagged `Link
  Product Tid: <n>` sends n as its TCGplayer id; one without a tag sends
  none. Every tagged product of the saved orders named the card its title
  names, on Scryfall and through mtgban's upload; check that again before
  trusting a new kind of tag.
- **The title, not the tags, says the card.** The tags carry a set and a
  grade on some products only, and write the set two ways.
- **The app is moved as its own links move it.** `JEB.go` replaces the
  address and tells the app, which draws the page; nothing else drives it.
  The history goes back to the list between orders, since straight from one
  order to another the app shows the old lines under the new heading.
- **An order is read whole or not at all.** The lines must come to the
  subtotal's items and amount, so a list the app has not finished drawing is
  refused rather than sent short. Where a line does not read, the panel says
  what the others come to.
- **Measure a rule change against mtgban's upload.** Run every line of the
  saved orders through `internal/docparse` in mtgban-website, before and
  after, and look at every card that moved.
