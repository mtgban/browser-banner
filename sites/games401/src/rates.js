// The dollar's price in Canadian dollars, for the prices mtgban's upload
// compares in US dollars.
//
// The feed is the one go-mtgban reads, quoting every currency against the
// dollar. A price that cannot be converted is left empty rather than sent
// in Canadian dollars, which the upload would read as US ones.

globalThis.G4B = globalThis.G4B || {};

(function (G4B) {
  "use strict";

  G4B.FEED = "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json";

  // cadPerDollar reads the feed's quote, or null for anything but a
  // positive number.
  G4B.cadPerDollar = function (payload) {
    var quoted = payload && payload.usd && payload.usd.cad;
    return typeof quoted === "number" && isFinite(quoted) && quoted > 0 ? quoted : null;
  };

  // fetchRate answers with Canadian dollars per US dollar, or null when the
  // feed cannot be read: the cards are still worth sending without their
  // prices. The feed says a copy keeps for a week, so the browser checks it
  // with jsDelivr first rather than price with a rate days old.
  G4B.fetchRate = function () {
    return fetch(G4B.FEED, { cache: "no-cache", signal: G4B.deadline() })
      .then(function (response) {
        if (!response.ok) {
          throw new Error("rate: HTTP " + response.status);
        }
        return response.json();
      })
      .then(G4B.cadPerDollar)
      .catch(function () {
        return null;
      });
  };

  // toUSD converts Canadian cents into US cents at rate, or null without
  // one.
  G4B.toUSD = function (cad, rate) {
    return rate ? Math.round(cad / rate) : null;
  };
})(globalThis.G4B);
