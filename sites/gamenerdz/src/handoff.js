// mtgban's handoff is core/handoff.js's, bound here with Game Nerdz's words.
// It sends Magic alone: only Magic singles are read.

globalThis.GNB = globalThis.GNB || {};

(function (GNB, BAN) {
  "use strict";

  GNB.REPLACED = "Another list was sent instead";
  GNB.CLOSED = "The upload page was closed; try again";
  GNB.BLOCKED = "The upload page was blocked; allow pop-ups here and try again";

  var sender = BAN.handoff({
    games: ["magic"],
    words: { blocked: GNB.BLOCKED, closed: GNB.CLOSED, replaced: GNB.REPLACED },
  });

  // handOff opens mtgban's page straight from a click and gives it rows,
  // { csv, rows } or a promise of them; done(said) hears "" once they have
  // gone, null when there was nothing to send, or what went wrong.
  GNB.handOff = function (rows, done) {
    sender.handOff("magic", rows, done);
  };

  // cancelSend withdraws a send still waiting for its tab, and says whether
  // there was one.
  GNB.cancelSend = sender.cancel;
})(globalThis.GNB, globalThis.BAN);
