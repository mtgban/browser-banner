# AGENTS.md

Guidance for AI coding agents working on Hareruya's part of **BANner**, the
browser extension: it saves a buyer's order history as CSV, one line per
order, and sends an order's cards to mtgban's uploader or saves them as CSV.
Read `SPECIFICATIONS.md` for what it does and what is known about Hareruya's
pages; this file is about how to work on it without breaking it.

The root's `AGENTS.md` holds here too: how to run the tests, the rules, the
traps and the commits. This file says only what is this store's own.

## The one rule that matters

**Verify against saved Hareruya pages, not against a fixture.**

```
HA_SAVED="<list.html>:<order.html>:<order.html>" bun test sites/hareruya
```

`tests/saved.test.js` reads each page, prints what it made of it, and checks
an order's lines add up to its own totals. Without the variable it skips.

**Saved pages are not committable as they are.** An order's page carries the
account's name, postal address, phone number, payment and delivery. The
fixtures are cut by `scripts/cut-fixtures.mjs`, which runs `scripts/cut.js`,
never by editing a saved page down; `tests/repo.test.js` scans every fixture
for what a cut must never keep. `tests/cut.test.js` cuts the fixtures again
and expects them back. `cut.js` is a plain script, so a signed-in page can run
it on what it fetches, and save what it cuts.

## Layout

```
src/ui.js        core/ui.js's panel and download, the panel headed HA
src/read.js      the order list's pages, an order's page, yen and dates
src/rates.js     the dollar's price in yen, from the feed go-mtgban reads
src/split.js     a product line into the columns mtgban's upload reads
src/history.js   an order to its line, and the history CSV
src/order.js     an order's cards, and their CSV
src/handoff.js   core/handoff.js's sender, Magic only, Hareruya's words
src/page.js      content script: the list's panel (core/walk.js), an order's panel
scripts/cut.js            cuts a fixture from a parsed page
scripts/cut-fixtures.mjs  runs it on saved pages, locally only
tests/panel.js   stands the script up in a window; pages from the fixtures
tests/mutations.json  each guard, the text that breaks it, the test that fails
tests/           bun + happy-dom, no browser
```

## Rules

- **Split, do not resolve.** `split.js` takes a product line apart into
  name, set, collector number and words, and mtgban's matcher finds the
  printing. Nothing here decides which printing a line is.
- **An order's page writes its markers in Japanese.** Each one `split.js`
  knows goes to the word the order list prints in English. One it does not
  know stays in Variant as it is, and the panel counts the lines that carry
  one, rather than dropping a word that may name the printing.
- **Measure a rule change against mtgban's upload.** Run every line of the
  saved orders through `internal/docparse` in mtgban-website, before and
  after, and look at every card that moved.
- **Prices go in dollars or not at all.** The upload reads a price as
  dollars; one the rate cannot convert is left empty and counted.
- **One page at a time, PACE apart.** A history opens every order in range.
