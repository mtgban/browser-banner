# AGENTS.md

Guidance for AI coding agents working on MTGMintCard's part of **BANner**,
the browser extension: it sends a purchase's or a buylist sale's cards to
mtgban's uploader or saves them as CSV. Read `SPECIFICATIONS.md` for what it
does and what is known about the store's pages; this file is about how to
work on it without breaking it.

The root's `AGENTS.md` holds here too: how to run the tests, the rules, the
traps and the commits. This file says only what is this store's own.

## The one rule that matters

**Verify against saved pages, not against a fixture.**

```
MMC_SAVED="<page.html>:<page.html>" bun test sites/mtgmintcard
```

Each is a purchase's or a sale's page, saved from a signed-in browser.
`tests/saved.test.js` reads each, prints what it made of it, and checks
every line reads. Without the variable it skips.

**Saved pages are not committable as they are.** A record's page carries the
account's name, email, address, remarks, payment and tracking number. The
fixtures are cut by `scripts/cut-fixtures.mjs`, which runs `scripts/cut.js`,
never by editing a saved page down; `tests/repo.test.js` scans every fixture
for what a cut must never keep. `tests/cut.test.js` cuts the fixtures again
and expects them back.

## Layout

```
src/ui.js           core/ui.js's panel and download, the panel headed MMC
src/read.js         a purchase's page and a sale's, into plain records
src/split.js        a product name into the columns mtgban's upload reads
src/order.js        a purchase's and a sale's cards, and their CSV
src/handoff.js      core/handoff.js's sender, Magic only, the store's words
src/listpanel.js    the panel a purchase and a sale share: Send to BAN and CSV
src/orderpanel.js   a purchase's panel and a sale's
src/page.js         content script on the account pages: the panel each calls for
scripts/cut.js            cuts a fixture from a saved page
scripts/cut-fixtures.mjs  runs it on saved pages, locally only
tests/panel.js   stands the script up in a window, the records served
tests/mutations.json  each guard, the text that breaks it, the test that fails
tests/           bun + happy-dom, no browser
```

## Rules

- **Split, do not resolve.** `split.js` takes a product name apart into
  name, words and grade, and mtgban's matcher finds the printing from them
  with the page's own Edition. Nothing here decides which printing a line
  is, nor rewrites the store's edition.
- **A grade is the store's.** A purchase's Condition column and a sale's
  grade for each copy each go to the word mtgban reads, and nothing else is
  a condition.
- **Measure a rule change against mtgban's upload.** Run every line of the
  saved records through `internal/docparse` in mtgban-website, before and
  after, and look at every card that moved.
