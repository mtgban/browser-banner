# AGENTS.md

Guidance for AI coding agents working on 401 Games' part of **BANner**, the
browser extension: it saves a buyer's order history as CSV, one line per
order, and sends an order's or the cart's Magic singles to mtgban's uploader
or saves them as CSV. Read `SPECIFICATIONS.md` for what it does and what is
known about the store's pages; this file is about how to work on it without
breaking it.

The root's `AGENTS.md` holds here too: how to run the tests, the rules, the
traps and the commits. This file says only what is this store's own.

## The one rule that matters

**Verify against saved answers, not against a fixture.**

```
G4_SAVED="<orders-1.html>:<cart.json>" G4_PRODUCTS="<a.json>:<b.json>" bun test sites/games401
```

A page of the order list is saved as the account page asks for it,
`/account?view=flits_order_template&page=<n>`; the cart as `/cart.js`
answers; each product as `/products/<handle>.js` answers, one to a file or
several by handle. `tests/saved.test.js` reads each, prints what it made of
it, and checks every order reads whole and every line splits. Without the
variables it skips.

**Saved answers are not committable as they are.** A page of the order list
carries each order's shipping and billing addresses, the store's own ids for
the order and the account, and a tracking link; the cart, its token. The
fixtures are cut by `scripts/cut-fixtures.mjs`, which runs `scripts/cut.js`,
never by editing a saved answer down; `tests/repo.test.js` scans every
fixture for what a cut must never keep. `tests/cut.test.js` cuts the
fixtures again and expects them back. The products are public, and are cut
to the fields read.

The store's Cloudflare answers a burst with 429, `curl` among it: save
through the signed-in page, a request at a time, two seconds apart.

## Layout

```
src/ui.js        core/ui.js's panel and download, the panel headed 401, its words and buttons
src/read.js      the store's requests, the order list's pages, and an order on them
src/rates.js     Canadian dollars per US dollar, from the public feed go-mtgban reads
src/products.js  each line's product, /products/<handle>.js, a request at a time
src/split.js     a single's product and variant into the columns mtgban's upload reads
src/order.js     the cards of an order or the cart, and their CSV
src/history.js   an order's line in the history, and the history CSV
src/cart.js      the cart, as /cart.js answers, read into rows
src/handoff.js   core/handoff.js's sender, Magic only, the store's words
src/listpanel.js what Send to BAN and CSV do, for an order or the cart
src/accountpanel.js  the account page's panel, the list's walk, and each order's buttons
src/cartpanel.js the cart's panel
src/page.js      content script: the panel the account page or the cart calls for
scripts/cut.js            cuts a fixture from a saved list page, products or cart
scripts/cut-fixtures.mjs  runs it on saved answers, locally only
tests/panel.js   stands the script up in a window; list, products, cart and rate from the fixtures
tests/mutations.json  each guard, the text that breaks it, the test that fails
tests/           bun + happy-dom, no browser
```

## Rules

- **Read what the server sends, never the page as drawn.** The account
  page's orders are drawn by the Flits app, and the theme can redraw every
  price in US dollars. The list is asked of the server, whose amounts are
  the store's own, in Canadian dollars.
- **Never read an address.** An order on the list carries the shipping and
  billing addresses; nothing reads `.flits-order-address`, and the cut keeps
  none of it.
- **The game is the product's type**, `Magic: The Gathering Singles`.
- **Split, do not resolve.** `split.js` reads the name and set off the
  product's title, the number and finish off its SKU, the grade off its
  variant, and the TCGplayer id off its one `TCG_` tag. A SKU that names no
  printing (`MTG-999-368`, `MTG-Beckett-...`) is a one-off listing, often a
  graded slab, and is left out and counted.
- **An order is read whole or not at all.** Its lines, at the prices they
  list, must come to its subtotal and count its items; an amount under a
  label not known refuses it.
- **Prices go in US dollars**, at the day's rate, with what was paid in
  Canadian dollars beside them; no rate, or a discount on the whole cart,
  leaves them empty, and the panel says why.
- **One request at a time, PACE apart.** An order's buttons walk the list to
  the order, then ask for each product once.
- **Measure a rule change against mtgban's upload.** Run the saved lines
  through `internal/docparse` in mtgban-website, with the id column and
  without it, and look at every card that moved.
