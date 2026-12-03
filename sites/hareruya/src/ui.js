// The panel and the download are core/ui.js's; here the panel is headed
// "HA BANner", HA being what mtgban calls Hareruya.

globalThis.HAB = globalThis.HAB || {};

(function (HAB, BAN) {
  "use strict";

  HAB.panel = function () {
    return BAN.panel("HA");
  };
  HAB.download = BAN.download;
  HAB.plural = BAN.plural;
  HAB.saying = BAN.saying;
})(globalThis.HAB, globalThis.BAN);
