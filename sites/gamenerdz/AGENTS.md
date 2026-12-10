# AGENTS.md

Guidance for AI coding agents working on Game Nerdz's part of **BANner**, the
browser extension: it saves a buyer's order history as CSV, one line per order
with what the order came to, and sends an order's Magic singles to mtgban's
uploader or saves them as CSV. Read `SPECIFICATIONS.md` for what it does and
what is known about the store's pages; this file is about how to work on it
without breaking it.

The root's `AGENTS.md` holds here too: how to run the tests, the rules, the
traps and the commits. This file says only what is this store's own.

## The one rule that matters

**Verify against saved pages, not against a fixture.**

```
GN_SAVED="<list.html>:<order.html>:<invoice.html>" GN_CATALOGUE="<answer.json>" bun test sites/gamenerdz
```

Each page is saved whole (`Cmd-S`, complete), an invoice beside its order
where the catalogue no longer lists one of its products; each answer is the
catalogue's for an order's products, asked as `src/catalogue.js` asks it.
`tests/saved.test.js` reads each, prints what it made of it, and checks every
order on a list reads, and every line of an order reads, has a price and comes
to the order's subtotal, and its totals to what was left to pay. Without the
variables it skips.

**Saved pages are not committable as they are.** An order's page carries the
account's name, the address it was shipped and billed to, the payment method
and each line's own id; an invoice, the addresses and payment; the order
list, the account's store credit. The
fixtures are cut by `scripts/cut-fixtures.mjs`, which runs `scripts/cut.js`,
never by editing a saved page down; `tests/repo.test.js` scans every fixture
for what a cut must never keep. `tests/cut.test.js` cuts the fixtures again
and expects them back. The catalogue's answers are public, and are cut to the
four fields read.

## Layout

```
src/ui.js        core/ui.js's panel and download, the panel headed GN, its words and buttons
src/read.js      the order list's pages and their pager, an order's page, and its invoice
src/split.js     a single's title into the columns mtgban's upload reads
src/catalogue.js StorePass, asked by product id for each product's SKU, name and TCGplayer id
src/order.js     an order's cards and their CSV, and what its totals say
src/history.js   what an order came to, its line, and the history CSV
src/cart.js      the cart, as the store's cart endpoint answers, read into an order's rows
src/handoff.js   core/handoff.js's sender, Magic only, the store's words
src/listpanel.js the panel Send to BAN and CSV live in
src/orderpanel.js  an order's panel: the page, the catalogue, and the invoice for a product it lacks
src/historypanel.js  the list's panel: core/walk.js's, with Game Nerdz's reading
src/cartpanel.js content script on the cart: the shared panel, reading the cart
src/page.js      content script: the panel the account page calls for
scripts/cut.js            cuts a fixture from a saved list, order or invoice, or the catalogue's answers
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
  (`Lightning Bolt - Beta`). A SKU starting `MTG-` is Magic. Where the
  catalogue no longer lists a product, the SKU is the order's invoice's,
  asked only then. A line with no SKU from either is read from its title,
  where that splits, and the panel counts it as read from the title alone:
  its game is then unconfirmed, and a SKU that names another game still
  leaves a line out.
- **The id is the catalogue's, and only where its card is the title's.** A
  catalogue record names its card, and a few name another card than the
  product (`Clickslither (VMA-156)` carries Necroblossom Snarl's id). Such a
  line goes without an id rather than with the wrong one.
- **An order is read whole or not at all.** Its lines, at the prices they
  list, must come to its subtotal.
- **An order's listed total is not what it came to.** It is what was left
  to pay after store credit, $0.00 on an order paid with it. What it came to
  is read off the order's own totals, and only when they come to that.
- **One page at a time, PACE apart.** A history opens every order in range.
- **Measure a rule change against mtgban's upload.** Run every line of the
  saved orders through `internal/docparse` in mtgban-website, with the id
  column and without it, and look at every card that moved.
