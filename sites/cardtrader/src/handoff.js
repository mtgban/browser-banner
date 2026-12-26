// mtgban's handoff is core/handoff.js's, bound here with CardTrader's
// words. It sends Magic alone; an order's other games are left out.

globalThis.CTB = globalThis.CTB || {};

(function (CTB, BAN) {
  "use strict";

  CTB.REPLACED = "Another order was sent instead";
  CTB.CLOSED = "The upload page was closed; try again";
  CTB.BLOCKED = "The upload page was blocked; allow pop-ups here and try again";

  var sender = BAN.handoff({
    games: ["magic"],
    words: { blocked: CTB.BLOCKED, closed: CTB.CLOSED, replaced: CTB.REPLACED },
  });

  // handOff opens mtgban's page straight from a click and gives it rows,
  // { csv, rows } or a promise of them; done(said) hears "" once they have
  // gone, null when there was nothing to send, or what went wrong.
  CTB.handOff = function (rows, done) {
    sender.handOff("magic", rows, done);
  };

  // cancelSend withdraws a send still waiting for its tab, and says whether
  // there was one.
  CTB.cancelSend = sender.cancel;
})(globalThis.CTB, globalThis.BAN);
