// The panel and the download are core/ui.js's; here the panel is headed
// "ABU BANner". Every panel shares the words and buttons below.

globalThis.ABUB = globalThis.ABUB || {};

(function (ABUB, BAN) {
  "use strict";

  ABUB.panel = function () {
    return BAN.panel("ABU");
  };
  ABUB.download = BAN.download;

  ABUB.plural = BAN.plural;
  ABUB.saying = BAN.saying;

  // control is a button of the panel's row.
  ABUB.control = function (className, text, click) {
    var made = document.createElement("button");
    made.type = "button";
    made.className = className;
    made.textContent = text;
    made.addEventListener("click", click);
    return made;
  };
})(globalThis.ABUB, globalThis.BAN);
