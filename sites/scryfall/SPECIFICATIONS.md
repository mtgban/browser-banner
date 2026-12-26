# BANner on Scryfall: specification

What it reads from a Scryfall card page and where it links. Every markup fact
here was read from three public card pages on 2026-12-20: `m21/180` (regular
and foil), `cmr/514` (etched only) and `sld/VS` (foil only).

## 1. The page

`https://scryfall.com/card/<set>/<number>/<name>`, rendered on the server.
`/card/<set>/<number>` alone answers too. A printing in another language is
at `/card/<set>/<number>/<lang>/<name>`, and at that address with no name,
where only the code, one of Scryfall's own, tells it from a name. The number
is written as printed, and may carry a star (`war/1★`, sent as
`1%E2%98%85`) or letters (`sld/VS`).

"Buy This Card" is

```
<div class="toolbox-column" id="stores">
  <h6>Buy This Card</h6>
  <ul class="toolbox-links">
    <li>
      <a class="button-n tcgplayer" href="https://partner.tcgplayer.com/...?subId1=card-detail-buy-nonfoil&u=...">
        <svg>...</svg> <i>Buy on TCGplayer</i> <span class="price currency-usd">$2.36</span>
      </a>
      <a class="button-n tcgplayer" href="...?subId1=card-detail-buy-foil&u=...">
        <svg>...</svg> <i>Buy foil on TCGplayer</i> <span class="price currency-usd">✶ $1.56</span>
      </a>
    </li>
    <li> Cardmarket's buttons </li>
    <li> Cardhoarder's button </li>
```

one `li` per store, one button per finish. TCGplayer's buttons name their
finish in `subId1`: `card-detail-buy-nonfoil`, `-foil` or `-etched`; an
etched-only printing has the etched one alone, a foil-only printing the foil
one alone. No other store's button names a finish in its address.

## 2. What it adds

`page.js` reads the set and number from the address, and the finishes from
TCGplayer's buttons, in their order. It puts one `li` last in the list,
holding an `a.button-n.ban-compare` per finish, each the BAN mark and words:
*Check on BAN* for the regular finish, *Check foil on BAN*, *Check etched on
BAN*. The mark is a stroopwafel's rim and diagonal grid, an `svg` of two
filled paths with no fill of their own, in a 14 by 14 `viewBox`, as
Scryfall's own store marks are: Scryfall's CSS (`.button-n svg`,
`.button-n path`) sizes, spaces and colours it like theirs. Each links to

```
https://mtgban.com/card/<set>/<number>/<finish>
```

the set and number each encoded as one path part. mtgban answers that with a
search for the printing in that finish (`CardRedirect` in mtgban-website's
`redirect.go`): `/card/m21/180/foil` became
`/search?q=Feline Sovereign s:m21 cns:180 f:foil` on 2026-12-20, and so did
`nonfoil`, `cmr/514/etched` and `sld/VS/foil`. With no finish TCGplayer
names, the one button links to `/card/<set>/<number>`, every finish of the
printing. It opens in the same tab, as Scryfall's own buttons do.

Nothing is added on a printing in another language, a page with no "Buy This
Card" list, or an address whose parts do not decode.

## 3. Not yet

**Prices on the buttons.** mtgban's price API (`/api/mtgban/`, `/api/v2/`)
needs a signed key, which an extension cannot hold without publishing it,
and sends no `Access-Control-Allow-Origin`, so a page on scryfall.com could
not read its answer anyway. Prices need an mtgban endpoint a scryfall.com
page may read, which is mtgban's decision.

**Per-store links.** mtgban's `/go/r/<store>/<id>` and `/go/b/<store>/<id>`
open one store's listing or buylist, and take a Scryfall id, but always the
printing's regular finish, and a store that does not carry it is a 404.
