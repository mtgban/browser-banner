# Fixtures

Cut by `scripts/cut-fixtures.py` from saved pages and a published price list;
see SPECIFICATIONS.md, section 14. None holds an account's own data.

| File | From | What is real, what is not |
|------|------|---------------------------|
| `order-history.html`, `selling-history.html` | saved history pages | CK's markup and statuses; order ids, amounts, dates and the list's size are synthetic |
| `sell-cart.html`, `buy-cart.html` | saved carts | CK's markup; every item is drawn from `pricelist.json`, at its price |
| `pricelist.json` | CK's 2026-09-17 price list | the rows of the items the carts hold, as published |
| `sell-invoice.html` | a saved sell invoice | CK's table; every item is drawn from `invoice-pricelist.json`, the order id and totals synthetic |
| `invoice-pricelist.json` | CK's 2026-11-22 price list | the rows of the items the invoice holds, as published |
| `purchase-invoice.html` | a saved purchase invoice | CK's table; every item is drawn from `purchase-pricelist.json`, the order id and totals synthetic |
| `purchase-pricelist.json` | CK's 2026-11-22 price list | the rows of the items the purchase invoice holds, as published |

The cutter cannot take its own output, so `tests/cutters.test.js` at the
root only parses it and runs each history through the cut as far as its
check, which refuses it: a history's ids, sizes and dates are already the
synthetic ones the check looks for, a cart or an invoice is refilled with
items drawn from a price list that here holds only the ones it was filled
with, and a buy cart is cloned from the one line a saved page holds, where
its fixture has six.

Tests that need a row the fixtures lack (another status, a price that moved)
edit a copy in the test and say so there.
