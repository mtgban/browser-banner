# AGENTS.md

Guidance for AI coding agents working on Game Nerdz's part of **BANner**,
the browser extension: it sends an order's Magic singles to mtgban's
uploader or saves them as CSV. Read `SPECIFICATIONS.md` for what it does and
what is known about the store's pages; this file is about how to work on it
without breaking it.

The root's `AGENTS.md` holds here too: how to run the tests, the rules, the
traps and the commits. This file says only what is this store's own.

## The one rule that matters

**Verify against saved pages, not against a fixture.**

```
GN_SAVED="<order.html>:<order.html>" GN_CATALOGUE="<answer.json>" bun test sites/gamenerdz
```

Each order page is saved whole (`Cmd-S`, complete); each answer is the
catalogue's for its products, asked as `src/catalogue.js` asks it.
`tests/saved.test.js` reads each, prints what it made of it, and checks
every line reads, has a price and comes to the order's subtotal. Without the
variables it skips.

**Saved pages are not committable as they are.** An order's page carries
the account's name, the address it was shipped and billed to, the payment
method and each line's own id. The fixtures are cut by
`scripts/cut-fixtures.mjs`, which runs `scripts/cut.js`, never by editing a
saved page down; `tests/repo.test.js` scans every fixture for what a cut
must never keep. The catalogue's answers are public, and are cut to the four
fields read.

## Layout

```
src/ui.js        core/ui.js's panel and download, the panel headed GN, its words and buttons
src/read.js      an order's page: its lines, their products, its totals
src/split.js     a single's title into the columns mtgban's upload reads
src/catalogue.js StorePass, asked by product id for each product's SKU, name and TCGplayer id
src/order.js     an order's cards and their CSV, and what its totals say
src/handoff.js   core/handoff.js's sender, Magic only, the store's words
src/listpanel.js the panel Send to BAN and CSV live in
src/orderpanel.js  an order's panel, reading the page and the catalogue
src/page.js      content script: the panel the account page calls for
scripts/cut.js            cuts a fixture from a saved order and the catalogue's answers
scripts/cut-fixtures.mjs  runs it on saved pages, locally only
tests/panel.js   stands the script up in a window; pages and catalogue from the fixtures
tests/mutations.json  each guard, the text that breaks it, the test that fails
tests/           bun + happy-dom, no browser
```

## Rules

- **Split, do not resolve.** `split.js` takes a title apart into name, set,
  number, treatment, finish and grade, and mtgban's matcher finds the
  printing. Nothing here decides which printing a line is.
- **The game is the SKU's, never the title's.** The store sells Sorcery and
  others beside Magic, and a Sorcery card can carry a Magic card's name
  (`Lightning Bolt - Beta`). A SKU starting `MTG-` is Magic.
- **The id is the catalogue's, and only where its card is the title's.** A
  catalogue record names its card, and a few name another card than the
  product (`Clickslither (VMA-156)` carries Necroblossom Snarl's id). Such a
  line goes without an id rather than with the wrong one.
- **An order is read whole or not at all.** Its lines, at the prices they
  list, must come to its subtotal.
- **Measure a rule change against mtgban's upload.** Run every line of the
  saved orders through `internal/docparse` in mtgban-website, with the id
  column and without it, and look at every card that moved.
