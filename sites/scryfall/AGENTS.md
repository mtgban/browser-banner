# AGENTS.md

Guidance for AI coding agents working on Scryfall's part of **BANner**. On a
Scryfall card page it adds a button for each finish to "Buy This Card" that
opens the printing on mtgban. Read `SPECIFICATIONS.md` for what it reads and
where it links; this file is about working on it.

The root's `AGENTS.md` holds here too. Scryfall is not a store: nothing is
read from an account, sent, or saved, and there is no panel.

## Layout

```
src/page.js      content script: the printing, its finishes, a button each
scripts/cut.js   what a fixture keeps of a saved card page: Buy This Card
scripts/cut-fixtures.mjs  cuts tests/fixtures/ from saved card pages
tests/page.test.js        the script in a window at a card page's address
tests/repo.test.js        the manifest's match, the one URL src names
tests/mutations.json      each guard, what breaks it, the test that fails
```

The script binds `globalThis.SFB`.

## Fixtures

A card page saved by a signed-in visitor carries their name in the menu.
Fixtures are cut, never hand-edited:

```
bun sites/scryfall/scripts/cut-fixtures.mjs nonfoil-foil:<m21/180.html> etched:<cmr/514.html> foil:<sld/VS.html>
```

keeps only the Buy This Card box, and `tests/cutters.test.js` runs it again
on the fixtures and expects them back.

## Things not to do

- **Do not ask mtgban for prices.** Its price API needs a key, and answers
  nothing a page on scryfall.com may read (SPECIFICATIONS.md section 3).
- **Do not guess a finish.** A finish is one Scryfall's own TCGplayer button
  names; with none named, the one button opens every finish.
