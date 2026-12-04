// The panel and the download are core/ui.js's; here the panel is headed
// "MVP BANner". Every panel shares the words and buttons below.

globalThis.MVPB = globalThis.MVPB || {};

(function (MVPB, BAN) {
  "use strict";

  MVPB.panel = function () {
    return BAN.panel("MVP");
  };
  MVPB.download = BAN.download;

  MVPB.plural = BAN.plural;
  MVPB.saying = BAN.saying;

  // control is a button of the panel's row.
  MVPB.control = function (className, text, click) {
    var made = document.createElement("button");
    made.type = "button";
    made.className = className;
    made.textContent = text;
    made.addEventListener("click", click);
    return made;
  };
})(globalThis.MVPB, globalThis.BAN);
