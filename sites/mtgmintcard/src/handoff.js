// mtgban's handoff is core/handoff.js's, bound here with MTGMintCard's
// words. It sends Magic alone, the one game the store sells.

globalThis.MMCB = globalThis.MMCB || {};

(function (MMCB, BAN) {
  "use strict";

  MMCB.REPLACED = "Another list was sent instead";
  MMCB.CLOSED = "The upload page was closed; try again";
  MMCB.BLOCKED = "The upload page was blocked; allow pop-ups here and try again";

  var sender = BAN.handoff({
    games: ["magic"],
    words: { blocked: MMCB.BLOCKED, closed: MMCB.CLOSED, replaced: MMCB.REPLACED },
  });

  // handOff opens mtgban's page straight from a click and gives it rows,
  // { csv, rows } or a promise of them; done(said) hears "" once they have
  // gone, null when there was nothing to send, or what went wrong.
  MMCB.handOff = function (rows, done) {
    sender.handOff("magic", rows, done);
  };

  // cancelSend withdraws a send still waiting for its tab, and says whether
  // there was one.
  MMCB.cancelSend = sender.cancel;
})(globalThis.MMCB, globalThis.BAN);
