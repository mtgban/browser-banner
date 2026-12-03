// The panel and the download are core/ui.js's; here the panel is headed
// "CT BANner", CT being what mtgban calls CardTrader.

globalThis.CTB = globalThis.CTB || {};

(function (CTB, BAN) {
  "use strict";

  CTB.panel = function () {
    return BAN.panel("CT");
  };
  CTB.download = BAN.download;
  CTB.plural = BAN.plural;
  CTB.saying = BAN.saying;
})(globalThis.CTB, globalThis.BAN);
