// The panel and the download are core/ui.js's; here the panel is headed
// "GN BANner", GN being Game Nerdz. Every panel shares the words and buttons
// below.

globalThis.GNB = globalThis.GNB || {};

(function (GNB, BAN) {
  "use strict";

  GNB.panel = function () {
    return BAN.panel("GN");
  };
  GNB.download = BAN.download;

  GNB.plural = BAN.plural;
  GNB.saying = BAN.saying;

  // control is a button of the panel's row.
  GNB.control = function (className, text, click) {
    var made = document.createElement("button");
    made.type = "button";
    made.className = className;
    made.textContent = text;
    made.addEventListener("click", click);
    return made;
  };
})(globalThis.GNB, globalThis.BAN);
