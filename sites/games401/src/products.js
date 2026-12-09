// The products an order's or the cart's lines are (SPECIFICATIONS.md,
// section 3): each product's own data, /products/<handle>.js, which the
// store answers anyone, asked one product at a time, PACE apart.

globalThis.G4B = globalThis.G4B || {};

(function (G4B) {
  "use strict";

  G4B.productURL = function (handle) {
    return "/products/" + handle + ".js";
  };

  // recordOf reads a product's answer into { title, type, tags, variants },
  // its variants by id, each { title, sku }; or null.
  G4B.recordOf = function (p) {
    if (!p || typeof p.title !== "string" || !Array.isArray(p.variants) || !Array.isArray(p.tags)) {
      return null;
    }
    var variants = {};
    p.variants.forEach(function (v) {
      if (v && (typeof v.id === "number" || typeof v.id === "string")) {
        variants[String(v.id)] = { title: String(v.title || ""), sku: String(v.sku || "") };
      }
    });
    return { title: p.title, type: String(p.type || ""), tags: p.tags.map(String), variants: variants };
  };

  // products asks for each handle's product, PACE before each, and answers
  // with what it found by handle, null for a product the store no longer
  // lists; or null once alive() is false.
  G4B.products = function (handles, alive) {
    var wanted = handles.filter(function (h, i) {
      return handles.indexOf(h) === i;
    });
    var found = Object.create(null);

    function ask(i) {
      if (!alive()) {
        return Promise.resolve(null);
      }
      if (i >= wanted.length) {
        return Promise.resolve(found);
      }
      return G4B.after(G4B.PACE)
        .then(function () {
          return alive() ? G4B.getJSON(G4B.productURL(wanted[i])) : null;
        })
        .then(function (p) {
          found[wanted[i]] = G4B.recordOf(p);
          return ask(i + 1);
        });
    }

    return ask(0);
  };
})(globalThis.G4B);
