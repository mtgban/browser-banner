// The store's catalogue (SPECIFICATIONS.md, section 3): StorePass, which
// draws Game Nerdz's own product pages, asked by product id for each
// product's SKU, card name and TCGplayer id.

globalThis.GNB = globalThis.GNB || {};

(function (GNB) {
  "use strict";

  // STOREPASS answers any origin, with no cookie and no token; STORE is
  // the id it knows Game Nerdz by, which the store's own pages send.
  GNB.STOREPASS = "https://store.storepass.com/saas/search";
  GNB.STORE = "OvpVz0pNlL";
  // BATCH is how many products one request asks for.
  GNB.BATCH = 50;
  GNB.NO_CATALOGUE = "The store's catalogue did not answer; try again";

  function query(ids) {
    var params = {
      store_id: GNB.STORE,
      product_line: "All",
      mongo: "true",
      retail_products: "true",
      limit: String(GNB.BATCH),
      product_ids: ids.join(","),
    };
    return Object.keys(params).map(function (k) {
      return k + "=" + encodeURIComponent(params[k]);
    }).join("&");
  }

  // recordOf reads one product of the answer into { sku, name, tid }: tid
  // the TCGplayer id, "" where it is not a whole number.
  function recordOf(p) {
    var data = (p && p.product_data) || {};
    var tid = data.tcgplayer_productId;
    return {
      sku: typeof p.sku === "string" ? p.sku : "",
      name: typeof data.name === "string" ? data.name : "",
      tid: typeof tid === "number" && Math.floor(tid) === tid && tid > 0 ? String(tid) : "",
    };
  }

  // products asks the catalogue for each id, BATCH at a time, and answers
  // with what it found by id, or null once alive() is false. A product it
  // does not list is one the store no longer lists.
  GNB.products = function (ids, alive) {
    var wanted = ids.filter(function (id, i) {
      return id && ids.indexOf(id) === i;
    });
    var found = Object.create(null);

    function ask(from) {
      if (!alive()) {
        return Promise.resolve(null);
      }
      if (from >= wanted.length) {
        return Promise.resolve(found);
      }
      var batch = wanted.slice(from, from + GNB.BATCH);
      return fetch(GNB.STOREPASS + "?" + query(batch), {
        credentials: "omit",
        signal: GNB.net.deadline(),
        headers: { Accept: "application/json" },
      })
        .then(function (response) {
          if (!response.ok) {
            throw new Error(GNB.NO_CATALOGUE);
          }
          return response.json();
        })
        .then(function (body) {
          if (!body || !Array.isArray(body.products)) {
            throw new Error(GNB.NO_CATALOGUE);
          }
          body.products.forEach(function (p) {
            var id = p && String(p.product_id);
            if (batch.indexOf(id) >= 0) {
              found[id] = recordOf(p);
            }
          });
          return ask(from + GNB.BATCH);
        })
        .catch(GNB.net.timedOut);
    }

    return ask(0);
  };
})(globalThis.GNB);
