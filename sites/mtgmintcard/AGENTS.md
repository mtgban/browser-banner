# AGENTS.md

Guidance for AI coding agents working on MTGMintCard's part of **BANner**,
the browser extension: it saves the history of purchases and buylist sales
as CSV, and sends a purchase's, a sale's or the cart's cards to mtgban's
uploader or saves them as CSV. Read `SPECIFICATIONS.md` for what it does and
what is known about the store's pages; this file is about how to work on it
without breaking it.

The root's `AGENTS.md` holds here too: how to run the tests, the rules, the
traps and the commits. This file says only what is this store's own.

## The one rule that matters

**Verify against saved pages, not against a fixture.**

```
MMC_SAVED="<page.html>:<page.html>" bun test sites/mtgmintcard
```

Each is a page of the history, a purchase, a sale or the cart, saved from a
signed-in browser. `tests/saved.test.js` reads each, prints what it made of
it, and checks every record adds up and every line reads. Without the
variable it skips.

**Saved pages are not committable as they are.** A record's page carries the
account's name, email, address, remarks, payment and tracking number, and
the history carries the tracking numbers too. The fixtures are cut by
`scripts/cut-fixtures.mjs`, which runs `scripts/cut.js`, never by editing a
saved page down; `tests/repo.test.js` scans every fixture for what a cut
must never keep. `tests/cut.test.js` cuts the fixtures again and expects
them back.

## Layout

```
src/ui.js           core/ui.js's panel and download, the panel headed MMC
src/read.js         the history's and the records' pages into plain records
src/split.js        a product name into the columns mtgban's upload reads
src/order.js        a purchase's, a sale's and the cart's cards, and their CSV
src/history.js      a record into its line of the history, and the history CSV
src/handoff.js      core/handoff.js's sender, Magic only, the store's words
src/listpanel.js    the panel the records and the cart share: Send to BAN, CSV
src/orderpanel.js   a purchase's panel and a sale's
src/cartpanel.js    content script on the cart: the shared panel on it
src/historypanel.js the history's panel, core/walk.js's
src/page.js         content script on the account pages: each one's panel
scripts/cut.js            cuts a fixture from a saved page
scripts/cut-fixtures.mjs  runs it on saved pages, locally only
tests/panel.js   stands the script up in a window, history and records served
tests/mutations.json  each guard, the text that breaks it, the test that fails
tests/           bun + happy-dom, no browser
```

## Rules

- **Split, do not resolve.** `split.js` takes a product name apart into
  name, words and grade, and mtgban's matcher finds the printing from them
  with the page's own Edition. Nothing here decides which printing a line
  is, nor rewrites the store's edition.
- **A record is read whole or not at all.** A purchase's lines must come to
  its Sub Total, copies and amount, and its totals to its Total; a sale's
  offers to its offer, its grades to its graded Sub Total. One that does not
  is saved with no amounts and named in the panel, and its cards go with a
  word to check them against the page.
- **A grade is the store's.** A purchase's Condition column, a sale's grade
  for each copy, the grade the cart's name carries: each goes to the word
  mtgban reads, and nothing else is a condition.
- **Measure a rule change against mtgban's upload.** Run every line of the
  saved records through `internal/docparse` in mtgban-website, before and
  after, and look at every card that moved.
- **One page at a time, PACE apart.** A history opens every record in range.
