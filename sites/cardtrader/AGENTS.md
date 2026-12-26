# AGENTS.md

Guidance for AI coding agents working on CardTrader's part of **BANner**,
the browser extension: it saves a buyer's Done orders as CSV, one line per
order, and sends the order shown, everything the account lists, or the
cart, to mtgban's uploader or saves its cards as CSV. Read `SPECIFICATIONS.md` for what it does and what is known about
CardTrader's pages; this file is about how to work on it without breaking
it.

The root's `AGENTS.md` holds here too: how to run the tests, the rules, the
traps and the commits. This file says only what is this store's own.

## The one rule that matters

**Verify against saved CardTrader responses, not against a fixture.**

```
CT_SAVED="<buyer_done.json>:<order.json>" bun test sites/cardtrader
```

`tests/saved.test.js` reads each response, a page of the Done tab or an
order as the app fetches them, prints what it made of it, and checks an
order's amounts and items add up. It reads the API's `/products/export`
with its `/expansions`, and a saved profile or cart page (`.html`), the
same way. Without
the variable it skips.

**Saved responses are not committable as they are.** An order carries the
account's and the seller's names, addresses, phone, tracking and chat. The
fixtures are cut by `scripts/cut-fixtures.mjs`, which runs `scripts/cut.js`,
never by editing a response down; `tests/repo.test.js` scans every fixture for
what a cut must never keep. `tests/cut.test.js` cuts the fixtures again and
expects them back.

## Layout

```
src/ui.js        core/ui.js's panel and download, the panel headed CT
src/read.js      the paths of the Done tab and of an order, and their JSON
src/history.js   a Done order to its line, and the history CSV
src/order.js     an order's Magic cards, priced at its rate, and their CSV
src/ids.js       their ids from CardTrader's API, and what is kept of them
src/inventory.js the account's products from the API, as an order's lines
src/cart.js      the cart page's items, as an order's lines, and their sets
src/lists.js     the panel for a list read whole: Load ids, Send to BAN, CSV
src/handoff.js   core/handoff.js's sender, Magic only, CardTrader's words
src/page.js      content script: the panel, following the order shown
src/items.js     content script: the panel on the account's own items
src/cartpage.js  content script: the panel on the cart
src/panel.css    the panel's two rows of controls
scripts/cut.js            cuts a fixture from a saved response
scripts/cut-fixtures.mjs  runs it on saved responses, locally only
tests/panel.js   stands the page's scripts up in a window; JSON from the fixtures
tests/mutations.json  each guard, the text that breaks it, the test that fails
tests/           bun + happy-dom, no browser
```

## Rules

- **CardTrader's ids, not ours.** A line's id is the Scryfall id, or else
  the TCGplayer product id, CardTrader's blueprint carries, and its other
  columns are CardTrader's name, set name, collector number and version,
  for mtgban's matcher where there is none. Nothing here decides which
  printing a line is.
- **Send to BAN never waits on the API.** Ids are loaded on their own click
  and kept; a send carries what is kept and says how many lines have none.
- **The token stays on CardTrader.** It is read off the account's API page,
  kept in CardTrader's own localStorage under its account's name, used for
  that account alone, and sent to CardTrader's API alone.
- **Measure a column change against mtgban's upload.** Run every line of the
  saved orders through `internal/docparse` in mtgban-website, before and
  after, and look at every card that moved.
- **Prices go in dollars or not at all.** A copy's dollars come from the
  order's own rate, its dollar subtotal over the subtotal paid, and only
  where the items add up to that subtotal. A listing's price is in dollars
  only where the account lists in dollars; there is no rate to convert it.
- **The store's pages one at a time, PACE apart.** A history reads every
  page of its range. The API takes API_AT_ONCE exports together, each
  started API_GAP after the last: an export is two requests with its
  preflight, and the documentation allows 200 per 10 seconds.
