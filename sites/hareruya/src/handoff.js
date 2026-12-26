// mtgban's handoff is core/handoff.js's, bound here with Hareruya's words.
// It sends Magic alone, the one game these pages have shown.

globalThis.HAB = globalThis.HAB || {};

(function (HAB, BAN) {
  "use strict";

  HAB.REPLACED = "Another order was sent instead";
  HAB.CLOSED = "The upload page was closed; try again";
  HAB.BLOCKED = "The upload page was blocked; allow pop-ups here and try again";

  var sender = BAN.handoff({
    games: ["magic"],
    words: { blocked: HAB.BLOCKED, closed: HAB.CLOSED, replaced: HAB.REPLACED },
  });

  // handOff opens mtgban's page straight from a click and gives it rows,
  // { csv, rows } or a promise of them; done(said) hears "" once they have
  // gone, null when there was nothing to send, or what went wrong.
  HAB.handOff = function (rows, done) {
    sender.handOff("magic", rows, done);
  };

  // cancelSend withdraws a send still waiting for its tab, and says whether
  // there was one.
  HAB.cancelSend = sender.cancel;
})(globalThis.HAB, globalThis.BAN);
