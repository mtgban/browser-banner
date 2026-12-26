# AGENTS.md

Guidance for AI coding agents working on MVP Sports and Games' part of
**BANner**, the browser extension: it saves the order history as CSV, and
sends an order's Magic sealed products to mtgban's uploader or saves them as
CSV. Read `SPECIFICATIONS.md` for what it does and what is known about the
store's pages; this file is about how to work on it without breaking it.

The root's `AGENTS.md` holds here too: how to run the tests, the rules, the
traps and the commits. This file says only what is this store's own.

## The one rule that matters

**Verify against saved pages, not against a fixture.**

```
MVP_SAVED="<getorders.json>:<order.html>:<order.html>" bun test sites/mvp
```

The list is `/GetOrders`' answer, saved as the page asks for it (section 3
of the specification); each order is its `/OrderDetails/<id>` page, saved
whole. `tests/saved.test.js` reads each, prints what it made of it, and
checks every listed order and every line reads. Without the variable it
skips.

**Saved pages are not committable as they are.** The list's answer carries
the account's email, the receiver's name and every shipment's tracking; an
order's page carries the shipping address and the payment, and a second
shipment's line is titled with its tracking number. The fixtures are cut by
`scripts/cut-fixtures.mjs`, which runs `scripts/cut.js`, never by editing a
saved page down; `tests/repo.test.js` scans every fixture for what a cut
must never keep. `tests/cut.test.js` cuts the fixtures again and expects
them back.

## Layout

```
src/ui.js        core/ui.js's panel and download, the panel headed MVP, its words and buttons
src/read.js      the order list, page by page, its dates and amounts, and an order's page
src/sealed.js    an order's Magic sealed products, named without the store's decoration, and their CSV
src/history.js   a listed order's line, and the history CSV
src/handoff.js   core/handoff.js's sender, Magic only, the store's words
src/historypanel.js  the list's panel: the range, and Download CSV
src/orderpanel.js    an order's panel: Send to BAN and CSV
src/page.js      content script: the panel My Orders or an order's page calls for
scripts/cut.js            cuts a fixture from the list's answer and an order's page
scripts/cut-fixtures.mjs  runs it on saved pages, locally only
tests/panel.js   stands the script up in a window, answering the list from the fixture
tests/mutations.json  each guard, the text that breaks it, the test that fails
tests/           bun + happy-dom, no browser
```

## Rules

- **Name, do not resolve.** `sealed.js` takes the store's flags, brand and
  pack count off a title, and mtgban's upload looks the name up among its
  sealed products. Nothing here decides which product a line is, and a name
  mtgban does not know is listed by its upload, not guessed at here.
- **The SKU says what a line is.** `CGM` and a year is Magic sealed,
  `CGMTGSNGL` a Magic single; anything else is another game's. The SKU is
  read from the line's link, since the store cuts its text short.
- **An order is read whole or the panel says how not.** Every line must come
  to its count times its price; a line that does not is counted, and where
  the lines do not come to the order's items or its total the panel gives
  both figures.
- **The list is read whole or not at all.** It must come to the count it
  gives, with no order twice, or nothing is saved.
- **Measure a cleaning change against mtgban's upload.** Run every sealed
  line of the saved orders through `internal/docparse` in mtgban-website,
  before and after, and look at every name that moved.
