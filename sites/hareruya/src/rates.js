// The dollar's price in yen, for the prices mtgban's upload compares in
// dollars.
//
// The feed is the one go-mtgban reads, quoting every currency against the
// dollar. A price that cannot be converted is left empty rather than sent
// in yen, which the upload would read as dollars.

globalThis.HAB = globalThis.HAB || {};

(function (HAB) {
  "use strict";

  var FEED = "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json";

  // yenPerDollar reads the feed's quote, or null for anything but a
  // positive number.
  HAB.yenPerDollar = function (payload) {
    var quoted = payload && payload.usd && payload.usd.jpy;
    return typeof quoted === "number" && isFinite(quoted) && quoted > 0 ? quoted : null;
  };

  // fetchRate answers with yen per dollar, or null when the feed cannot be
  // read: the cards are still worth sending without their prices. The feed
  // says a copy keeps for a week, so the browser checks it with jsDelivr
  // first rather than price with a rate days old.
  HAB.fetchRate = function () {
    return fetch(FEED, { cache: "no-cache", signal: HAB.deadline() })
      .then(function (response) {
        if (!response.ok) {
          throw new Error("rate: HTTP " + response.status);
        }
        return response.json();
      })
      .then(HAB.yenPerDollar)
      .catch(function () {
        return null;
      });
  };

  // toCents converts yen into dollar cents at rate, or null without one.
  HAB.toCents = function (yen, rate) {
    return rate ? Math.round((yen * 100) / rate) : null;
  };
})(globalThis.HAB);
