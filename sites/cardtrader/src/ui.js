// The panel and the download are core/ui.js's; here the panel is headed
// "CT BANner", CT being what mtgban calls CardTrader.

globalThis.CTB = globalThis.CTB || {};

(function (CTB, BAN) {
  "use strict";

  CTB.panel = function () {
    return BAN.panel("CT");
  };
  CTB.download = BAN.download;
})(globalThis.CTB, globalThis.BAN);
