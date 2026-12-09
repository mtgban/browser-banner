// The panel and the download are core/ui.js's; here the panel is headed
// "401 BANner", 401 being 401 Games. Every panel shares the words and
// buttons below.

globalThis.G4B = globalThis.G4B || {};

(function (G4B, BAN) {
  "use strict";

  G4B.panel = function () {
    return BAN.panel("401");
  };
  G4B.download = BAN.download;

  G4B.plural = BAN.plural;
  G4B.saying = BAN.saying;

  // control is a button of the given class.
  G4B.control = function (className, text, click) {
    var made = document.createElement("button");
    made.type = "button";
    made.className = className;
    made.textContent = text;
    made.addEventListener("click", click);
    return made;
  };
})(globalThis.G4B, globalThis.BAN);
