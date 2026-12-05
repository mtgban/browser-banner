// The panel every store shares: a heading (the stroopwafel, the store's
// "BANner", one word, a mark) with a tooltip the panel draws itself, over
// one row of controls. It is a fixed width, and nothing is ever written
// under the row: what a finished or failed piece of work has to say goes on
// the tooltip.
//
// A factory and nothing else: each store binds what it uses onto its own
// global, so no state here is shared between stores or between tests.

globalThis.BAN = globalThis.BAN || {};

(function (BAN) {
  "use strict";

  // hold asks the browser to confirm before the page goes anywhere, which
  // would take a running read with it. The wording is the browser's own.
  function hold(event) {
    event.preventDefault();
    event.returnValue = "";
    return "";
  }

  // panel builds the box, headed with the store's short name, two or three
  // capitals, and answers with what changes it. Nothing is on the page until
  // the caller appends root.
  BAN.panel = function (store) {
    // el is a new element of the class given, with attrs set in order, and
    // text, if any, as its only child.
    function el(tag, className, attrs, text) {
      var made = document.createElement(tag);
      made.className = className;
      for (var name in attrs) {
        made.setAttribute(name, attrs[name]);
      }
      if (text) {
        made.textContent = text;
      }
      return made;
    }

    var root = document.createElement("div");
    root.id = "ban-panel";
    var label = el("div", "ban-label", { tabindex: "0", "aria-describedby": "ban-tip" });
    label.appendChild(document.createTextNode(store + " BAN"));
    label.appendChild(el("i", "ban-ner", {}, "ner"));
    label.appendChild(el("span", "ban-sep", { hidden: "" }, " - "));
    label.appendChild(el("span", "ban-spin", { "aria-hidden": "true" }));
    label.appendChild(el("b", "ban-word", {}));
    label.appendChild(el("span", "ban-mark", { "aria-hidden": "true", hidden: "" }));
    root.appendChild(label);
    root.appendChild(el("span", "ban-tip", { id: "ban-tip", role: "tooltip" }));
    root.appendChild(el("div", "ban-actions", {}));

    var hinted = "";
    var recapped = "";
    var jumper = null;

    function at(selector) {
      return root.querySelector(selector);
    }

    label.addEventListener("click", function () {
      if (jumper) {
        jumper();
      }
    });
    label.addEventListener("keydown", function (event) {
      if (jumper && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        jumper();
      }
    });

    function working() {
      return root.classList.contains("ban-busy");
    }

    // One tooltip: what the last piece of work said while that stands, or
    // else what the panel offers. Quiet while work runs, since the heading
    // holds the progress then.
    function tip() {
      at(".ban-tip").textContent = recapped || (working() ? "" : hinted);
    }

    var panel = {
      root: root,
      actions: at(".ban-actions"),

      // word is the heading's one word; with none, the heading is just the
      // name and its mark.
      word: function (text) {
        at(".ban-word").textContent = text;
        at(".ban-sep").hidden = !text;
      },

      hint: function (text) {
        hinted = text;
        tip();
      },

      recap: function (text) {
        recapped = text;
        tip();
      },

      // mark is the sign beside the word: "done" a tick, "failed" a red
      // cross, "" neither.
      mark: function (how) {
        var sign = at(".ban-mark");
        sign.hidden = !how;
        sign.textContent = how === "failed" ? "✗" : "✓";
        sign.classList.toggle("ban-failed", how === "failed");
      },

      fail: function (message) {
        panel.mark("failed");
        panel.recap(message);
      },

      clear: function () {
        panel.mark("");
        panel.recap("");
      },

      // busy turns the spinner on, takes every control in the row away,
      // and holds the page, for as long as work runs.
      busy: function (on) {
        root.classList.toggle("ban-busy", on);
        var controls = panel.actions.querySelectorAll("button, select");
        for (var i = 0; i < controls.length; i++) {
          controls[i].disabled = on;
        }
        if (on) {
          window.addEventListener("beforeunload", hold);
        } else {
          window.removeEventListener("beforeunload", hold);
        }
        tip();
      },

      // jump makes the heading a control that calls go, or plain text again
      // when go is null.
      jump: function (go) {
        jumper = go;
        label.classList.toggle("ban-jumps", !!go);
        if (go) {
          label.setAttribute("role", "button");
        } else {
          label.removeAttribute("role");
        }
      },

      // release lets the page go without asking, for a reload the work
      // itself calls for; the spinner and the disabled row stay until then.
      release: function () {
        window.removeEventListener("beforeunload", hold);
      },

      working: working,
    };
    return panel;
  };

  // plural counts n of a thing: "1 card", "2 cards".
  BAN.plural = function (n, one, many) {
    return n + " " + (n === 1 ? one : many);
  };

  // saying is what went wrong, in words, for the panel to show.
  BAN.saying = function (err) {
    return err && err.message ? err.message : String(err);
  };

  // download hands text to the browser as a file.
  BAN.download = function (text, filename, type) {
    var blob = new Blob([text], { type: type || "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    // Firefox needs the object to outlive the click it was made for.
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 30000);
  };
})(globalThis.BAN);
