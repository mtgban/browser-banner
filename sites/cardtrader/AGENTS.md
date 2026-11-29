# AGENTS.md

Guidance for AI coding agents working on CardTrader's part of **BANner**,
the browser extension: it saves a buyer's Done orders as CSV, one line per
order, and sends the order shown to mtgban's uploader or saves its cards as
CSV. Read `SPECIFICATIONS.md` for what it does and what is known about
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
order's amounts and items add up. Without the variable it skips.

**Saved responses are not committable as they are.** An order carries the
account's and the seller's names, addresses, phone, tracking and chat. The
fixtures are cut by `scripts/cut-fixtures.mjs`, which runs `scripts/cut.js`,
never by editing a response down; `tests/repo.test.js` scans every fixture
for what a cut must never keep.

## Layout

```
src/ui.js        core/ui.js's panel and download, the panel headed CT
src/read.js      the paths of the Done tab and of an order, and their JSON
src/history.js   a Done order to its line, and the history CSV
src/order.js     an order's Magic cards, priced at its rate, and their CSV
src/handoff.js   core/handoff.js's sender, Magic only, CardTrader's words
src/page.js      content script: the panel, following the order shown
scripts/cut.js            cuts a fixture from a saved response
scripts/cut-fixtures.mjs  runs it on saved responses, locally only
tests/panel.js   stands the script up in a window; JSON from the fixtures
tests/mutations.json  each guard, the text that breaks it, the test that fails
tests/           bun + happy-dom, no browser
```

## Rules

- **Columns, not printings.** `order.js` writes CardTrader's name, set name,
  collector number and version, and mtgban's matcher finds the printing.
  Nothing here decides which printing a line is.
- **Measure a column change against mtgban's upload.** Run every line of the
  saved orders through `internal/docparse` in mtgban-website, before and
  after, and look at every card that moved.
- **Prices go in dollars or not at all.** A copy's dollars come from the
  order's own rate, its dollar subtotal over the subtotal paid, and only
  where the items add up to that subtotal.
- **One request at a time, PACE apart.** A history reads every page of its
  range.
