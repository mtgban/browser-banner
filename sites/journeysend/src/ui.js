// The panel and the download are core/ui.js's; here the panel is headed
// "JE BANner", JE being Journey's End Games.

globalThis.JEB = globalThis.JEB || {};

(function (JEB, BAN) {
  "use strict";

  JEB.panel = function () {
    return BAN.panel("JE");
  };
  JEB.download = BAN.download;
})(globalThis.JEB, globalThis.BAN);
