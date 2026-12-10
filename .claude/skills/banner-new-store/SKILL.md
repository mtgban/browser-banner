---
name: banner-new-store
description: Add a new card store to BANner (mtgban/browser-banner) with the whole suite - order history, one order, and the cart where there is one. Use when asked to add, support or build BANner for a store, or to cover a store's history, order or cart page. Covers recon, saving pages without leaking the account, the site layout, the root registrations, the gates and shipping.
---

# Adding a store to BANner

A store is done when every page a buyer can read is covered: **history,
order, and cart where one exists**. Building one order page and stopping
drew a complaint on Journey's End Games. A page that cannot be built (cart
behind a Cloudflare challenge, history that needs a token you cannot have)
goes in the site's SPECIFICATIONS.md under "Not yet" with the evidence, and
is said to the user, never skipped quietly.

Helpers next to this file (`$SKILL`, section 0):
`recv.py` (page receiver), `bundle.mjs` (live paste bundle),
`zz_measure_test.go` (docparse measurement).

Read first, in the worktree: root `AGENTS.md`, root `SPECIFICATIONS.md`, and
`sites/hareruya/` plus `sites/journeysend/` (AGENTS, SPECIFICATIONS, src,
tests). They are the shape to copy. Then the site already on the store's
platform, once recon names it: `sites/starcitygames` and `sites/gamenerdz`
are BigCommerce (`account.php?action=view_order`, `/api/storefront/carts`),
`sites/journeysend` is Shopify. A BigCommerce store lists an order at what
was left to pay after store credit ($0.00 when credit paid it all), so a
history reads each order's own totals, never the list's total.

## 0. Worktree

```bash
git -C ~/src/browser-banner fetch https://github.com/mtgban/browser-banner.git master
git -C ~/src/browser-banner update-ref refs/remotes/origin/master FETCH_HEAD
git -C ~/src/browser-banner worktree add -b <store> ~/src/claude-scratchpad/worktrees/browser-banner/<store> origin/master
cd ~/src/claude-scratchpad/worktrees/browser-banner/<store> && bun install
```

`origin` is SSH, which this machine cannot reach; fetch and push over
HTTPS, where the gh credential helper answers. Never work in
`~/src/browser-banner` itself, beyond moving it as in section 6.
Saved pages and probes go in the session scratchpad,
`<scratchpad>/<store>/`, never in the repo.

`$SKILL` below is this folder in that worktree,
`~/src/claude-scratchpad/worktrees/browser-banner/<store>/.claude/skills/banner-new-store`.
Write it out in full in each command: a shell variable does not outlast one
call, and section 5 runs commands from an mtgban-website worktree.

## 1. Recon in the user's Chrome (Claude in Chrome)

Load the tools in one ToolSearch (`tabs_context_mcp`, `tabs_create_mcp`,
`navigate`, `computer`, `read_page`, `get_page_text`, `javascript_tool`,
`read_network_requests`, `list_connected_browsers`). Work in a new tab. Never sign in or out for the
user.

0. **Check the session first.** Open the order URL you were given and read
   `location.pathname` and `document.title`. A store that sends a signed-out
   visitor to its sign-in page (BigCommerce: `/login.php?from=...`) means the
   connected Chrome is not signed in, whatever the task says; there may be
   only one browser (`list_connected_browsers`). Ask the user to sign in in
   that tab, and do the public half of recon while you wait: headers, the cart endpoint, product
   pages, the catalogue behind them.
1. **Find the pages**: order history, one order, cart. Note each URL
   pattern exactly; it becomes a manifest `matches`.
2. **Where the data lives**, per page, in this order of preference:
   - server-rendered HTML: the order's text is in
     `document.documentElement.outerHTML` of a fresh load;
   - an embedded JSON blob: `script[type="application/json"]`,
     `__NEXT_DATA__`, `window.__*` state;
   - a same-origin JSON endpoint: look at what the page asked for, then
     `fetch` it once with the page's cookies. `read_network_requests` only
     records from its first call, so it misses a load that came before it;
     `performance.getEntriesByType("resource").filter(e => /fetch|xmlhttprequest/.test(e.initiatorType)).map(e => e.name.split("?")[0])`
     lists every one, third-party catalogues included;
   - a public catalogue on another origin, asked with no cookie and no
     token: Journey's End's Shopify Storefront API, Game Nerdz's StorePass
     (`store.storepass.com`). Fetch it from the page as its own product
     pages do; its host goes in root SPECIFICATIONS.md section 2;
   - drawn client-side from a token-gated API: read the drawn DOM, as
     Journey's End does, and never lift the app's token.
3. **Dump one raw record, every key at every level, before parsing**
   (`~/.claude/CLAUDE.md`). Print the whole JSON object or every attribute
   of one row; a field you do not decode is not a field the store does not
   send. Two names that look alike can disagree (a shelf name and a catalog
   set name); measure where they part.
   Claude in Chrome blanks any tool result that looks like a URL query or
   cookie (`[BLOCKED: Cookie/query string data]`), which takes most of a
   JSON record with it. For a public endpoint (a CDN script, a catalogue
   with `access-control-allow-origin: *`), fetch it once from Bash with
   `curl` into the scratchpad and walk the keys there. For a signed-in
   answer, save it through the receiver (section 2) and walk it on disk.
4. **Headers**: `fetch(location.href).then(r => [r.headers.get("content-security-policy"), r.headers.get("cross-origin-opener-policy")])`,
   plus any `meta[http-equiv=Content-Security-Policy]`.
   - `Cross-Origin-Opener-Policy: same-origin` cuts the page off from a tab
     it opens: use the **link handoff** (ManaPool's `sendLink`, root
     SPECIFICATIONS.md section 7). `same-origin-allow-popups` or none: the
     **message handoff** (Hareruya, Journey's End).
   - `connect-src`: every request the panel needs must be allowed by it. If
     it refuses localhost, saving pages needs the receiver (section 2).
   - `script-src` without `unsafe-eval`: `eval` fails in the page, which is
     why the live check pastes through `javascript_tool` (section 5).
5. **Vendor ids**: search the raw record for `tcgplayer`, `productId`,
   `scryfall`, `cardmarket`, `mkm`, `multiverse`, `oracle`, and tags such as
   `Link Product Tid: <n>`. Verify a sample (10 or more, and every new kind of
   tag) against Scryfall from Bash, a request at a time:
   `curl -s -H 'User-Agent: banner-check/1.0' -H 'Accept: application/json' https://api.scryfall.com/cards/tcgplayer/<id>`.
   The card, set and treatment must be what the store's title names. An id
   that disagrees means the column is not sent, not guessed at. Where the ids
   come from a catalogue rather than the store's own page, check every one
   on the saved orders (71 took seconds), and look for a name field in the
   record beside the id: a third-party catalogue can carry another card's id
   (StorePass: `Clickslither (VMA-156)` holds Necroblossom Snarl's), so send
   the id only where the record's card name is the title's.
   An order page with no product link may still name the product: a
   BigCommerce line's picture path is `/products/<product id>/`.
6. **Cloudflare is the budget.** Requests one at a time, seconds apart.
   A `cf-mitigated: challenge` or a "Verify you are human" page stops
   recon; it is the user's to clear, never answered in code.
7. **The cart** is usually empty. Put two cheap in-stock singles in through
   the product pages' own Add to Cart, read it, and take them out again
   before you finish; say in the spec and to the user that you did.
8. **One order is thin evidence.** Count the account's orders on the list
   first. With one, a pager is never seen: build to the platform's markup,
   refuse any other shape, and put "a list of more than one page" under Not
   yet.

Write what you found to `<scratchpad>/<store>/recon.md` as you go: URLs, data
source per page, headers, ids, counts.

## 2. Saving pages without leaking the account

Fixtures need real pages, and real pages carry the account (name, email,
address, phone, payment, tracking, cart tokens, csrf). Saved pages stay in
the scratchpad and are deleted when done.

- **Plain route**, the first choice: ask the user to `Cmd-S` (Webpage,
  Complete) each page. The save dialog does not reach the scratchpad under
  `/private/tmp` easily, so let them save to `~/Downloads` and `mv` the
  `.html` and its `_files` folder into `<scratchpad>/<store>/saved/`. Ask for
  every page you need (list, orders) in one message. For an SPA, every line
  must be drawn first (press "Show more" until it goes).
- **CSP refuses localhost**: the popup receiver. Chrome's Local Network
  Access can block it too, even with no CSP: on Game Nerdz a `fetch` to
  `127.0.0.1` hung the page for 45 s and the popup opened blank, both
  waiting on a permission prompt that is the user's to answer. If the popup
  stays blank, close it and use the plain route. Start it in the background:
  `python3 -I $SKILL/recv.py <scratchpad>/<store>/saved`, then inject a
  button with `javascript_tool`:

  ```js
  const b = document.createElement("button");
  b.textContent = "save"; b.style = "position:fixed;top:8px;left:8px;z-index:2147483647";
  b.onclick = () => {
    const w = window.open("http://127.0.0.1:8766/", "recv");
    addEventListener("message", (e) => {
      if (e.data && e.data.recvReady) w.postMessage({ name: "order-1.html", body: document.documentElement.outerHTML }, "http://127.0.0.1:8766");
      if (e.data && e.data.saved) b.textContent = "saved " + e.data.saved;
    });
  };
  document.body.append(b);
  ```

  Click it with `computer` `left_click` (a real input event, so the popup is
  allowed). The receiver page is localhost's own, so it POSTs to itself past
  the store's CSP. For a JSON answer, post `JSON.stringify(data)` under a
  `.json` name. Under COOP `same-origin` the popup has no opener and this
  fails: use the plain route.
- **Fixtures** are cut, never hand-edited down:
  `sites/<store>/scripts/cut.js` is a plain script setting
  `globalThis.CUT` (keep only what the scripts read, renumber ids into a
  made-up range, redate, drop every token and the account), and
  `scripts/cut-fixtures.mjs` runs it on the saved pages through the root's
  `scripts/cut.mjs`: `cutter("<store>")` gives the cut, `page(path)`, a
  saved page with nothing left that could reach the store, and `write`.
  A picture becomes a bare `<img>` unless `CUT.img(tag)` says what it keeps.
  `tests/cut.test.js` runs the cut again on the fixtures and expects them
  back, and the root's `tests/cutters.test.js` runs `cut-fixtures.mjs`
  itself on them: add the store's arguments to its `CUTS`.
- `sites/<store>/tests/repo.test.js` scans every fixture: emails, the
  account sections' labels, ids outside the made-up range. Add a rule for
  each kind of account data this store's page carries.

## 3. The site

Pick a prefix (two letters, e.g. `JE`) and a global (`<prefix>B`, e.g.
`JEB`). Copy the shape of `sites/hareruya` (server pages, history plus
order) or `sites/journeysend` (SPA, drawn DOM, Storefront API products).

```
sites/<store>/
  AGENTS.md  README.md  SPECIFICATIONS.md
  src/ui.js        BAN.panel("<XX>") and BAN.download on the global
  src/read.js      the store's pages or JSON into plain records
  src/split.js     a title into Name/Set/Variant/Finish/Condition/Language
  src/order.js     an order's cards and their CSV, one line per card
  src/history.js   an order to its line, and the history CSV
  src/cart.js      the cart's cards and CSV, where there is a cart
  src/handoff.js   BAN.handoff({games: ["magic"], words}) bound to the global
  src/page.js      the content script: routes to each page's panel
  scripts/cut.js  scripts/cut-fixtures.mjs
  tests/panel.js   harness: siteManifest(site)'s scripts in a happy-dom
                   window, tests/clock.js's clock, fixtures served, every
                   other request recorded
  tests/*.test.js  read, split, order, history, cart
  tests/repo.test.js   manifest matches, the only URLs src may name, fixture scan
  tests/saved.test.js  <XX>_SAVED="a.html:b.html" runs real saved pages; skips without
  tests/mutations.json  {guard, file, find, replace, expectFailing} per guard
```

Rules that bite:
- Plain ES5-ish scripts, `globalThis.<XX>B = globalThis.<XX>B || {}` then an
  IIFE taking `(<XX>B, BAN)`. No modules, no build, no extension API, no
  permission, nothing web-accessible.
- Every `src/` file is listed in the site AGENTS.md layout block as
  `src/<file>  <what it is>`; a root test compares the list to the folder.
- **Split, do not resolve.** Columns are named for mtgban-website's
  `internal/docparse` `ParseHeader` (read it on origin/master). An order
  CSV that carries ids names the column so ParseHeader reads it (Journey's
  End: `TCGplayer Product ID`). Keep the raw Title as a column no rule reads.
- **Nothing guessed**: an unknown grade, set, price shape or currency is an
  empty column or a row left out, and the panel counts it. Money by shape to
  cents via `core/money.js`, never `parseFloat`.
- **Read whole or not at all**: an order's lines must match the page's own
  totals (items and amount), a history walk that misses a page or sees the
  list move writes nothing. A total can be what was left to pay after store
  credit ($0.00 where credit paid it all, on Star City Games and Game
  Nerdz): check the lines against the subtotal of the goods, never the
  amount charged.
- **A store that sells several games** can list a Magic name under another
  game (Game Nerdz's `/lightning-bolt-beta` is a Sorcery card). Read the
  field that says the game (a SKU prefix, a product line, a breadcrumb)
  before anything reads a title.
- History: `BAN.rangeSelect(RECENT, FIRST_YEAR)`, read back with
  `BAN.rangeOf`, an order's date held to it with `BAN.before` and
  `BAN.inRange`, and `BAN.rangeFile("<stem>", choice, today)`, all from
  `core/ranges.js`, one line per order. Walks are one page at a time,
  `PACE` apart. A store whose order list is pages of orders, each opened for
  its line, builds its history panel with `BAN.walk` from `core/walk.js`,
  counted (the list says how many orders it holds) or paged (it does not),
  and its manifest entry loads `core/walk.js`; do not copy a walk by hand.
- Panel: never resize it, nothing under its buttons, status in the heading
  mark and tooltip.
- Tests never sleep (use the harness's `settle`/`until`), never patch a
  prototype, never hand `expect` a DOM node.
- Put what the panel does in `tests/panel.js` tests, clicking real buttons
  and asserting on their text. A test that reads source proves nothing runs.
- Every guard (refusal, strict shape, totals check) gets a mutations.json
  entry whose `find` occurs exactly once in `file`.
- A manifest entry loads every `core/` file its site files call: a cart
  that names its file with `BAN.ymd` needs `core/ranges.js` (and so
  `core/panel.css`). JE's `listPanel` clears its run before naming the file,
  so a throw there is swallowed and the click silently does nothing: name
  and write the file before the run ends.

## 4. Root registrations (the repo tests fail until all are done)

- `manifest.json`: one entry per page group, matches on the store's host
  only, `core/*` first then the site's files in load order, `core/panel.css`
  in `css` whenever `core/ranges.js` loads. Add the store to the top-level
  `description` list.
- `tests/repo.test.js`: the store's hosts in `HOSTS`; the global in the
  regex of "core binds nothing of a store's" (`MKM|CKB|...|JEB|<XX>B`); the
  store's names (every spelling it uses) in "core names no store".
- Root `AGENTS.md`: the global in the `core/` rule's list of globals.
- `.github/workflows/ci.yml`: the site in the `mutate` matrix `site: [...]`.
- Root `README.md`: a table row with `sites/<store>` and what it reads.
- Root `SPECIFICATIONS.md`:
  - section 1, both tables (host/prefix/global row, and the history /
    order / carts row);
  - section 2, any request off the store's own origin (an API host, a
    public file), and anything kept in the store's storage;
  - section 5, the history file stem;
  - section 7, the count of stores that send Magic alone ("the other N"),
    and a link-handoff store named beside ManaPool.

## 5. Gates

1. `bun run test` in the worktree. All green.
2. **Commit**, then `bun run mutate sites/<store>`. Every guard must be
   caught. A mutation that survives means the named test passes anyway:
   strengthen the test, never drop the entry. Check the test's input reaches
   the guard at all: `"Peek (10E-094) - "` is trimmed to `... -` and fails an
   earlier regex, so the empty-set guard it was meant for was never run.
   `STALE ... found N times` means the `find` text drifted. Check for
   invisible characters the Write tool may have inserted literally instead
   of as an escape such as `\u200d`:
   `grep -rnP '[\x{200B}-\x{200F}\x{2060}\x{FEFF}]' sites/<store>` prints
   nothing. And no em dash anywhere:
   `grep -rn $'\xe2\x80\x94' sites/<store> manifest.json README.md SPECIFICATIONS.md AGENTS.md`.
3. **Saved pages**: `<XX>_SAVED="<paths>" bun test sites/<store>` reads
   every real page with nothing unreadable, unpriced or short.
4. **Measure the CSV through mtgban's upload.** From the saved pages write
   two CSVs with the site's own functions through `tests/panel.js` (one
   with the id column, one with it blanked), then:

   ```bash
   git -C ~/src/mtgban-website fetch origin
   git -C ~/src/mtgban-website worktree add --detach ~/src/claude-scratchpad/worktrees/mtgban-website/zz-<store> origin/master
   cp $SKILL/zz_measure_test.go ~/src/claude-scratchpad/worktrees/mtgban-website/zz-<store>/internal/docparse/
   cd ~/src/claude-scratchpad/worktrees/mtgban-website/zz-<store>
   ZZ_DATASTORE=$(ls -t ~/src/claude-scratchpad/datastores/*/allprintings5.json | head -1) ZZ_CSV=<abs>/<store>-ids.csv go test ./internal/docparse -run TestZZMeasure -count=1 -v
   ```

   Same for `<store>-names.csv`. Each writes `<csv>.out`
   (`n  ok|alias|miss|err  Name|SET|number|finish`). Every row should be
   `ok`, and the ids and names runs should name the same printing per row:
   `diff <(cut -f2,3 a.out) <(cut -f2,3 b.out)`. Look at every row that
   moved; a wrong id is worse than none. Put the counts and the datastore
   date in the commit body and the site SPECIFICATIONS.md. Remove the
   mtgban-website worktree after.
5. **Live check**: `bun $SKILL/bundle.mjs <worktree> <store> [entry] > <scratchpad>/<store>/bundle.js`
   (it lists the entries on stderr), then
   `bun build <scratchpad>/<store>/bundle.js --minify --target browser --format iife --outfile <scratchpad>/<store>/paste.js`,
   which halves it, and pass `paste.js`'s text to `javascript_tool` on the
   real page. That route bypasses the page's CSP;
   `eval` does not. Reload the tab between pastes. If BANner is installed in
   that Chrome its own panel shows too; the pasted one is the new code.
   Check the panel reads the page and the CSV text (call the global's CSV
   function rather than downloading). Clicking Send to BAN uploads the user's
   order to mtgban: ask before doing it.
   **Where the page has no CSP**, skip the paste (a 50 KB bundle is slow to
   send through the tool): push the branch, then in the page fetch the
   manifest and the entry's files from
   `https://raw.githubusercontent.com/mtgban/browser-banner/<pushed sha>/`
   and run each with `(0, eval)(code)`, the css into a `<style>`. Set
   `<XX>B.download = (text, name) => window.__got.push({name, text})` first,
   click the real button with `computer`, and read `window.__got`. A sha,
   not a branch name, so a cached copy is never the old code.
6. **Each commit stands alone.** After a rebase or fixup, check out each
   commit and run `bun test sites/<store>/tests/ tests/`; a later commit's
   fix folded into the wrong one shows up here.

## 6. Shipping

- One PR off master for the store, one commit per page (order, history,
  cart), never stacked on another open PR. Commit subject plain, e.g.
  `<Store>: an order's Magic singles to BAN and as CSV`; body wrapped at
  80 with what was measured; no `Co-Authored-By`; no em dash.
- Push over HTTPS after gating, skipping the hook:
  `git push --no-verify https://github.com/mtgban/browser-banner.git HEAD:refs/heads/<branch>`.
  A later push: `--force-with-lease=refs/heads/<branch>:<remote head sha>`
  (get it from `gh pr view <n> --repo mtgban/browser-banner --json headRefOid`).
- `gh pr create --repo mtgban/browser-banner --base master --head <branch>`,
  body ending with the Claude Code attribution line.
- After every push: check `git -C ~/src/browser-banner status --porcelain`
  is empty (stop and say so if not), then
  `git -C ~/src/browser-banner checkout --detach <pushed sha>` (fetch first,
  as in section 0),
  and tell the user to press Reload on BANner in `about:debugging` and
  reload the store's tab. That folder is what their Firefox loads.
- After every push:
  `gh api repos/mtgban/browser-banner/pulls/<n> --jq '{mergeable, rebaseable}'`,
  both true.
- **Review**: `banreviewer[bot]` answers within minutes. Read its reviews
  and comments on the current head yourself
  (`gh api repos/mtgban/browser-banner/pulls/<n>/reviews`, `.../comments`);
  never end a turn asking the user to link or merge. Fix every blocker and
  fold in every nit (or answer it on the PR with the reason), amend into the
  commit it belongs to, gate, push with lease, and wait for a fresh review.
  No round limit.
- **Merge on a clean approval** (approved on the current head, CI green, no
  blockers or nits): `gh pr merge <n> --repo mtgban/browser-banner --rebase --match-head-commit <sha>`.
  Never squash, never a merge commit.
- After the merge, fetch as in section 0, then
  `git -C ~/src/browser-banner checkout master && git -C ~/src/browser-banner merge --ff-only origin/master`,
  then `git -C ~/src/browser-banner worktree remove ~/src/claude-scratchpad/worktrees/browser-banner/<store>`,
  and delete the saved pages.
- **Tell the user**: Send to BAN works only once `https://<store host>` is in
  mtgban's `handoff_origins` (infrastructure config, not code). Until then
  mtgban's page refuses the list; CSV still works.
