# AGENTS.md

Guidance for AI coding agents working on ABU Games' part of **BANner**, the
browser extension: it saves the order history and the buylist history as
CSV. Read `SPECIFICATIONS.md` for what it does and what is known about the
store's pages; this file is about how to work on it without breaking it.

The root's `AGENTS.md` holds here too: how to run the tests, the rules, the
traps and the commits. This file says only what is this store's own.

## The one rule that matters

**Verify against saved pages, not against a fixture.**

```
ABU_SAVED="<page.html>:<page.html>" bun test sites/abugames
```

Each page is a list as the app drew it, saved whole, any page of either
list. `tests/saved.test.js` reads each, prints what it made of it, and
checks every order on it reads. Without the variable it skips.

**Saved pages are not committable as they are.** A page carries the
account's name, and every order on the order list its ship-to address. The
fixtures are cut by `scripts/cut-fixtures.mjs`, which runs `scripts/cut.js`,
never by editing a saved page down; `tests/repo.test.js` scans every fixture
for what a cut must never keep. `tests/cut.test.js` cuts the fixtures again
and expects them back. The pages have no Content-Security-Policy, so one is
saved through a window it opens.

## Layout

```
src/ui.js        core/ui.js's panel and download, the panel headed ABU, its words and buttons
src/read.js      a list as drawn: its count, page, orders and next page, and the wait for a page
src/history.js   each list's CSV
src/historypanel.js  a list's panel: the range, and the walk through its pages
src/page.js      content script: follows the app's address to the panel it calls for
scripts/cut.js            cuts a fixture from a saved list page
scripts/cut-fixtures.mjs  runs it on saved pages, locally only
tests/panel.js   stands the script up in a window, drawing a list page by page as the app does
tests/mutations.json  each guard, the text that breaks it, the test that fails
tests/           bun + happy-dom, no browser
```

## Rules

- **Read the page as drawn, never the app's token.** The app asks its API
  with a token it keeps in the page's storage; nothing here reads it, and
  nothing here makes a request. The walk presses the app's own buttons.
- **Never read the ship-to column.** The order list draws each order's
  address beside it; columns are read by their headings, and that one is
  passed over.
- **A list is read whole or not at all.** Every page must give the same
  count, newest first, with no order twice, and the walk must come to the
  count; otherwise nothing is saved.
- **The app leaves the list on its own.** It goes to its error page when
  one of its requests fails; a walk the app leaves stops and says so.
