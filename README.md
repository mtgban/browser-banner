# browser-banner

**BANner** is a browser extension that reads a card store's own pages and
gets what they list to [mtgban](https://www.mtgban.com), as a CSV or by
handing it to mtgban's upload page. It asks for no permissions and runs only
on the stores' pages, each with its own panel.

| Store | Directory | What it reads |
|---|---|---|
| Cardmarket | [`sites/cardmarket`](sites/cardmarket) | a seller's offers, one purchase, and the purchase lists |
| Card Kingdom | [`sites/cardkingdom`](sites/cardkingdom) | the sell and buy carts, order and selling history, and both invoices |
| TCGplayer | [`sites/tcgplayer`](sites/tcgplayer) | the order history, an order to send, and the cart |
| ManaPool | [`sites/manapool`](sites/manapool) | the order history, an order or a package to send, and the cart by seller |
| Star City Games | [`sites/starcitygames`](sites/starcitygames) | the order history, and an order to send; the sell requests, and a request to send |
| Hareruya | [`sites/hareruya`](sites/hareruya) | the order history, and an order to send |
| CardTrader | [`sites/cardtrader`](sites/cardtrader) | the Done orders, the order shown to send, your items, and the cart |
| Journey's End Games | [`sites/journeysend`](sites/journeysend) | the order history, an order to send, and the cart |
| Game Nerdz | [`sites/gamenerdz`](sites/gamenerdz) | the order history, an order to send, and the cart |
| MVP Sports and Games | [`sites/mvp`](sites/mvp) | the order history, and an order's Magic sealed products to send |
| MTGMintCard | [`sites/mtgmintcard`](sites/mtgmintcard) | the history of purchases and buylist sales, either to send, and the cart |
| ABU Games | [`sites/abugames`](sites/abugames) | the order and buylist histories |
| 401 Games | [`sites/games401`](sites/games401) | the order history, each order's cards, either to send, and the cart |
| Scryfall | [`sites/scryfall`](sites/scryfall) | a card page's printing, to compare on BAN in each finish |

Each store's own README says what it does there; its SPECIFICATIONS.md
says what is known about the store's markup.
[SPECIFICATIONS.md](SPECIFICATIONS.md) says what every store shares.

[docs/single-extension-plan.md](docs/single-extension-plan.md) is the plan
that made the first three stores' extensions one, with its reasons.

## Installing it

One unpacked folder works in Chrome, Firefox and Safari: this repository's
root, or a release's zip unpacked. Each
[release](https://github.com/mtgban/browser-banner/releases) is built from a
`v<version>` tag on master, and every CI run keeps the same folder as its
`banner-<version>` artifact. `bun scripts/pack.mjs` builds it locally, into
`dist/`.

**Chrome** - `chrome://extensions`, turn on Developer mode, *Load unpacked*,
and pick this folder.

**Firefox** - `about:debugging#/runtime/this-firefox`, *Load Temporary
Add-on*, and pick `manifest.json`. Firefox runs a Manifest V3 extension on a
site only once you allow it there, so a store's panel does not appear until
you do: on the store's page, click the Extensions button (the puzzle piece),
then BANner, and choose to always allow it there; or in `about:addons`,
BANner, *Permissions*, turn on the store. Firefox drops a temporary add-on
when it restarts, so this needs redoing each session.

**Safari** - Safari runs the same extension but wants an app around it,
which needs Xcode:

```
xcrun safari-web-extension-converter .
```

Run the generated project once, then enable the extension in Safari's
settings. For an unsigned build, Safari's Develop menu has to have *Allow
Unsigned Extensions* turned on, which Safari resets when it quits.

Without Xcode, each CI run on GitHub keeps the built app as its
`banner-<version>-safari` artifact. It is signed ad hoc, not by Apple, so
macOS holds a downloaded copy back until it is let through:

```
xattr -dr com.apple.quarantine BANner.app
```

Then open it once and carry on as above.

## Testing

```
bun install
bun run test
bun run mutate
```

The last breaks each guard a site lists in `tests/mutations.json` and
checks a test notices.

## Releasing

Set the new version in `manifest.json` and `package.json` (a test holds them
equal) and merge that. Then tag master and push the tag:

```
git tag v0.3.0 origin/master
git push origin v0.3.0
```

`.github/workflows/release.yml` tests and lints that commit, packs it, and
publishes a GitHub release with `banner-<version>.zip`. It can also be run
from the Actions tab with a tag: one already pushed is released as above,
and a new one is made on master's tip. Run with no tag, it publishes
master's tip as a prerelease tagged `dev-<version>-<short sha>`, which is
not signed for Firefox or sent to the Chrome Web Store, since each takes a
version once. A tag that is not the manifest's version, or not on master,
publishes nothing.

Firefox keeps an add-on across restarts only once Mozilla has signed it.
With the repository secrets `AMO_JWT_ISSUER` and `AMO_JWT_SECRET`, an API
key from addons.mozilla.org's Developer Hub, the release also signs the
build as an unlisted add-on and attaches the `.xpi`. Mozilla asks an
add-on to declare in its manifest what data it sends out, and Send hands
mtgban the rows read from the store's page and that page's address, so
`browser_specific_settings.gecko.data_collection_permissions` requires
`websiteContent` and `browsingActivity`. Firefox asks for that consent at
install from version 140, the oldest BANner supports (142 on Android).

Chrome keeps an extension installed from outside its Web Store only in
Developer mode. With the repository secrets `CWS_SERVICE_ACCOUNT` (the JSON
key of a Google Cloud service account), `CWS_PUBLISHER_ID` and
`CWS_ITEM_ID`, the release also uploads the zip to the Chrome Web Store and
submits it for review, after the GitHub release is out.
`scripts/webstore.mjs` does it through the store's v2 API, which cannot make
an item: the first version is uploaded by hand in the Developer Dashboard,
with its store listing and privacy tabs filled in and its visibility set to
unlisted, which every later upload keeps. The service account is added under
the dashboard's Account section, and the publisher ID is under Publisher,
Settings. A dev build is not sent, since the store takes each version once.
