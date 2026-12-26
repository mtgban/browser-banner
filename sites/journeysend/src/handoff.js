// mtgban's handoff is core/handoff.js's, bound here with Journey's End's
// words. It sends Magic alone: only Magic singles are read.

globalThis.JEB = globalThis.JEB || {};

(function (JEB, BAN) {
  "use strict";

  JEB.REPLACED = "Another list was sent instead";
  JEB.CLOSED = "The upload page was closed; try again";
  JEB.BLOCKED = "The upload page was blocked; allow pop-ups here and try again";

  var sender = BAN.handoff({
    games: ["magic"],
    words: { blocked: JEB.BLOCKED, closed: JEB.CLOSED, replaced: JEB.REPLACED },
  });

  // handOff opens mtgban's page straight from a click and gives it rows,
  // { csv, rows } or a promise of them; done(said) hears "" once they have
  // gone, null when there was nothing to send, or what went wrong.
  JEB.handOff = function (rows, done) {
    sender.handOff("magic", rows, done);
  };

  // cancelSend withdraws a send still waiting for its tab, and says whether
  // there was one.
  JEB.cancelSend = sender.cancel;
})(globalThis.JEB, globalThis.BAN);
