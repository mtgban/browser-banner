// mtgban's handoff is core/handoff.js's, bound here with MVP's words. It
// sends Magic alone: only Magic sealed products are read.

globalThis.MVPB = globalThis.MVPB || {};

(function (MVPB, BAN) {
  "use strict";

  MVPB.REPLACED = "Another order was sent instead";
  MVPB.CLOSED = "The upload page was closed; try again";
  MVPB.BLOCKED = "The upload page was blocked; allow pop-ups here and try again";

  var sender = BAN.handoff({
    games: ["magic"],
    words: { blocked: MVPB.BLOCKED, closed: MVPB.CLOSED, replaced: MVPB.REPLACED },
  });

  // handOff opens mtgban's page straight from a click and gives it rows,
  // { csv, rows } or a promise of them; done(said) hears "" once they have
  // gone, null when there was nothing to send, or what went wrong.
  MVPB.handOff = function (rows, done) {
    sender.handOff("magic", rows, done);
  };

  // cancelSend withdraws a send still waiting for its tab, and says whether
  // there was one.
  MVPB.cancelSend = sender.cancel;
})(globalThis.MVPB, globalThis.BAN);
