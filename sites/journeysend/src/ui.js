// The panel and the download are core/ui.js's; here the panel is headed
// "JE BANner", JE being Journey's End Games. Both panels share the words
// and buttons below.

globalThis.JEB = globalThis.JEB || {};

(function (JEB, BAN) {
  "use strict";

  JEB.panel = function () {
    return BAN.panel("JE");
  };
  JEB.download = BAN.download;

  JEB.plural = function (n, one, many) {
    return n + " " + (n === 1 ? one : many);
  };

  JEB.saying = function (err) {
    return err && err.message ? err.message : String(err);
  };

  // control is a button of the panel's row.
  JEB.control = function (className, text, click) {
    var made = document.createElement("button");
    made.type = "button";
    made.className = className;
    made.textContent = text;
    made.addEventListener("click", click);
    return made;
  };
})(globalThis.JEB, globalThis.BAN);
