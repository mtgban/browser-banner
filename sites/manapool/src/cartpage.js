// The cart's panel (SPECIFICATIONS.md, section 5): Remove seller and Only
// this seller in each seller's row, Remove on each item, Put back and Clear.

globalThis.MPB = globalThis.MPB || {};

(function (MPB) {
  "use strict";

  var plural = MPB.plural;

  // cartPanel is the cart's panel, two buttons in each seller's row, Remove
  // seller and Only this seller, which sets every other seller's items
  // aside for Put back or Clear, Remove above each item's Save for later,
  // and a reminder beside each Tracked shipping option.
  MPB.cartPanel = function () {
    var panel = MPB.panel();
    var run = null;
    var takes = 0;
    var left = false;

    var back = document.createElement("button");
    back.type = "button";
    back.className = "ban-go";
    back.textContent = "Put back";
    panel.actions.appendChild(back);

    var forget = document.createElement("button");
    forget.type = "button";
    forget.className = "ban-go ban-clear";
    forget.textContent = "Clear";
    panel.actions.appendChild(forget);

    function stashed() {
      return MPB.stash().items.length;
    }

    function idle() {
      var n = stashed();
      back.disabled = !n;
      forget.disabled = back.disabled;
      panel.word(n ? n + " in stash" : "");
      panel.hint(n
        ? "Put back what is in stash, from the sellers it came from; Clear forgets it"
        : "Beside each seller: Remove seller, or Only this seller to set the others aside; on each item: Remove");
    }

    function stop() {
      if (run) {
        run = null;
        panel.busy(false);
      }
    }

    // take removes items one at a time, calling kept for each one taken.
    function take(items, what, kept, done) {
      if (run) {
        return;
      }
      var token = { removing: true, stopped: false };
      run = token;
      var mine = ++takes;
      panel.clear();
      panel.word(what);
      panel.busy(true);
      var taken = 0;
      MPB.removeAll(items, function (li, gone) {
        taken++;
        kept(li, gone);
        if (run === token && !token.stopped) {
          panel.word(what + " " + taken + "/" + items.length);
        }
      }, function () {
        return run === token && !token.stopped;
      })
        .then(function () {
          if (run !== token) {
            return;
          }
          stop();
          idle();
          if (taken < items.length) {
            panel.clear();
            return;
          }
          panel.mark("done");
          panel.recap(done(taken));
        })
        .catch(function (err) {
          if (run !== token) {
            return;
          }
          stop();
          idle();
          var said = err && err.message ? err.message : String(err);
          var before = "; " + plural(taken, "item", "items") + " taken out before it";
          panel.fail(said + before);
          if (!err || !err.late) {
            return;
          }
          // Another removal since may be of this very item, or lose others.
          err.late(function () {
            return !run && !left && takes === mine;
          }).then(function (gone) {
            if (gone) {
              kept(err.item, gone);
              idle();
              panel.fail(said + " in time, but has since" + before);
            }
          });
        });
    }

    function removeSeller(seller) {
      // The items as the page shows them now: ManaPool may have redrawn
      // them since the button was.
      var now = MPB.sellers(document).filter(function (s) {
        return s.slug === seller.slug;
      })[0];
      take(now ? now.items : [], "removing", function () {}, function (n) {
        return "Removed " + plural(n, "item", "items") + " from " + seller.name;
      });
    }

    function removeOne(li) {
      var seller = MPB.sellers(document).filter(function (s) {
        return s.items.indexOf(li) >= 0;
      })[0];
      if (!seller) {
        return;
      }
      var name = MPB.itemOf(li).name;
      take([li], "removing", function () {}, function () {
        return "Removed " + name + " from " + seller.name;
      });
    }

    // One listener for every item's Remove: ManaPool may redraw an item by
    // copying it, and a copied button keeps no listener of its own.
    function clicked(event) {
      var button = event.target.closest && event.target.closest(".ban-item button");
      if (button) {
        removeOne(button.closest("li"));
      }
    }
    document.addEventListener("click", clicked);

    function onlySeller(seller) {
      if (run) {
        return;
      }
      var sellers = MPB.sellers(document);
      var others = sellers.filter(function (s) {
        return s.slug !== seller.slug;
      });
      if (others.length === sellers.length) {
        panel.fail("The cart shows nothing from " + seller.name + " now; reload the page");
        return;
      }
      // Another seller's items that cannot be told apart would stay in the
      // cart, so nothing is taken out.
      var unread = MPB.unread(document);
      if (unread) {
        panel.fail("The seller of " + plural(unread, "item", "items") + " could not be read, so nothing was set aside; reload the page");
        return;
      }
      // Each item is read before any is taken out: ManaPool may empty one as
      // it goes.
      var items = [];
      var told = [];
      others.forEach(function (s) {
        s.items.forEach(function (li) {
          items.push(li);
          told.push({ seller: { slug: s.slug, name: s.name }, item: MPB.itemOf(li) });
        });
      });
      take(items, "setting aside", function (li, gone) {
        var kept = told[items.indexOf(li)];
        MPB.keepStash(MPB.setAside(MPB.stash(), { entry: gone[0], seller: kept.seller, item: kept.item }));
      }, function (n) {
        return "Set aside " + plural(n, "item", "items") + " from " + plural(others.length, "other seller", "other sellers") +
          "; only " + seller.name + " is left to check out";
      });
    }

    function putBack() {
      if (run) {
        return;
      }
      var stash = MPB.stash();
      try {
        MPB.putBack(stash.items);
      } catch (err) {
        panel.fail(err.message);
        return;
      }
      var token = {};
      run = token;
      panel.clear();
      panel.word("putting back");
      panel.busy(true);
      // ManaPool's sync has run once the stored cart no longer carries the
      // changes written; whatever it then leaves out is no longer there to
      // buy. The set-aside list is kept until that is known.
      var written = stash.items.map(function (s) {
        return s.entry.inventoryId;
      });
      MPB.waitFor(function () {
        var cart = MPB.stored();
        return cart && !cart.changes.some(function (c) {
          return written.indexOf(c[0]) >= 0;
        }) ? cart : null;
      }, MPB.SYNC).then(function (cart) {
        if (run !== token) {
          return;
        }
        stop();
        if (!cart) {
          idle();
          panel.fail("ManaPool has not synced the cart yet; keep its tab in front, then Put back again");
          return;
        }
        var missing = stash.items.filter(function (s) {
          return !cart.cart.entries.some(function (e) {
            return e.inventoryId === s.entry.inventoryId;
          });
        });
        MPB.keepStash({ items: [] });
        idle();
        panel.mark(missing.length ? "failed" : "done");
        panel.recap("Put back " + plural(stash.items.length - missing.length, "item", "items") +
          (missing.length ? "; no longer listed: " + missing.map(function (s) {
            return s.item.name + " from " + s.seller.name;
          }).join(", ") : ""));
      });
    }

    // clearStash forgets what is set aside, once asked, and leaves the cart
    // as it is.
    function clearStash() {
      var n = stashed();
      if (!n || !window.confirm("Forget the " + plural(n, "item", "items") +
        " in stash? The cart is left as it is.")) {
        return;
      }
      MPB.keepStash({ items: [] });
      panel.clear();
      idle();
      panel.mark("done");
      panel.recap("Cleared " + plural(n, "item", "items") + " from stash");
    }

    back.addEventListener("click", putBack);
    forget.addEventListener("click", clearStash);
    idle();

    // saveOf is an item's own Save for later, or null.
    function saveOf(li) {
      var found = li.querySelectorAll("button");
      for (var i = 0; i < found.length; i++) {
        if (found[i].textContent.trim() === "Save for later") {
          return found[i];
        }
      }
      return null;
    }

    // tracked says whether a shipping option is Tracked: a span of its own
    // says so.
    function tracked(label) {
      var spans = label.querySelectorAll("span");
      for (var i = 0; i < spans.length; i++) {
        if (spans[i].textContent.trim() === "Tracked") {
          return true;
        }
      }
      return false;
    }

    // buttons puts Remove seller and Only this seller at the right of each
    // seller's row, Remove on a line of its own above each item's Save for
    // later, and the reminder in each Tracked option, where ManaPool's
    // redraw has not left them already.
    function buttons() {
      MPB.sellers(document).forEach(function (seller) {
        seller.items.forEach(function (li) {
          var save = saveOf(li);
          if (!save || li.querySelector(".ban-item")) {
            return;
          }
          var line = document.createElement("div");
          line.className = "ban-item";
          var remove = document.createElement("button");
          remove.type = "button";
          remove.textContent = "Remove";
          line.appendChild(remove);
          save.parentElement.parentElement.insertBefore(line, save.parentElement);
        });
        if (seller.header.querySelector(".ban-seller")) {
          return;
        }
        var row = document.createElement("div");
        row.className = "ban-seller";
        [["ban-remove", "Remove seller", removeSeller], ["ban-only", "Only this seller", onlySeller]].forEach(function (b) {
          var made = document.createElement("button");
          made.type = "button";
          made.className = b[0];
          made.textContent = b[1];
          made.addEventListener("click", function () {
            b[2](seller);
          });
          row.appendChild(made);
        });
        seller.header.appendChild(row);
      });
      // The option's last cell, its note where ManaPool offers a choice
      // and its price where Tracked is the only option.
      Array.prototype.forEach.call(document.querySelectorAll("label"), function (label) {
        if (label.querySelector(".ban-ship") || !tracked(label)) {
          return;
        }
        var note = document.createElement("span");
        note.className = "ban-ship";
        note.textContent = "picked for 15 or more cards";
        (label.lastElementChild || label).appendChild(note);
      });
    }

    return {
      panel: panel,
      refresh: buttons,
      cancel: function () {
        // The removal under way cannot be taken back: the run ends once
        // ManaPool has answered it, so no other starts beside it.
        if (run && run.removing) {
          run.stopped = true;
          panel.word("stopping");
        } else if (run) {
          stop();
          idle();
          panel.clear();
        }
      },
      leave: function () {
        left = true;
        stop();
        panel.root.remove();
        document.removeEventListener("click", clicked);
        Array.prototype.forEach.call(document.querySelectorAll(".ban-seller, .ban-item, .ban-ship"), function (row) {
          row.remove();
        });
      },
    };
  };
})(globalThis.MPB);
