// The panel and the download are core/ui.js's; here the panel is headed
// "MMC BANner", MMC being what mtgban calls MTGMintCard. The panels share
// the words and buttons below.

globalThis.MMCB = globalThis.MMCB || {};

(function (MMCB, BAN) {
  "use strict";

  MMCB.panel = function () {
    return BAN.panel("MMC");
  };
  MMCB.download = BAN.download;
  MMCB.plural = BAN.plural;
  MMCB.saying = BAN.saying;

  // control is a button of the panel's row.
  MMCB.control = function (className, text, click) {
    var made = document.createElement("button");
    made.type = "button";
    made.className = className;
    made.textContent = text;
    made.addEventListener("click", click);
    return made;
  };
})(globalThis.MMCB, globalThis.BAN);
