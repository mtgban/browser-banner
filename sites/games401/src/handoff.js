// mtgban's handoff is core/handoff.js's, bound here with 401 Games' words.
// It sends Magic alone: only Magic singles are read.

globalThis.G4B = globalThis.G4B || {};

(function (G4B, BAN) {
  "use strict";

  G4B.REPLACED = "Another list was sent instead";
  G4B.CLOSED = "The upload page was closed; try again";
  G4B.BLOCKED = "The upload page was blocked; allow pop-ups here and try again";

  var sender = BAN.handoff({
    games: ["magic"],
    words: { blocked: G4B.BLOCKED, closed: G4B.CLOSED, replaced: G4B.REPLACED },
  });

  // handOff opens mtgban's page straight from a click and gives it rows,
  // { csv, rows } or a promise of them; done(said) hears "" once they have
  // gone, null when there was nothing to send, or what went wrong.
  G4B.handOff = function (rows, done) {
    sender.handOff("magic", rows, done);
  };

  // cancelSend withdraws a send still waiting for its tab, and says whether
  // there was one.
  G4B.cancelSend = sender.cancel;
})(globalThis.G4B, globalThis.BAN);
