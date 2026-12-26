// The cart (SPECIFICATIONS.md, section 5): its sellers read off the page,
// an item taken out through its own quantity list, and listings put back.
//
// ManaPool keeps the cart in localStorage as seller listings and syncs it
// to its server itself. The page never shows a listing's id, so taking an
// item out is how its id is learned: the stored cart loses that listing.
// Putting one back is a change written into the stored cart and announced
// as another tab's write would be; the page syncs it while it has focus.

globalThis.MPB = globalThis.MPB || {};

(function (MPB) {
  "use strict";

  MPB.CART_KEY = "manapool-cart";
  MPB.STASH_KEY = "banner-manapool-stash";
  // TICK is how often a removal looks for ManaPool's answer, which takes a
  // few milliseconds; OPEN is how long a quantity list gets to open, WAIT how
  // long ManaPool gets to answer each change, and LEAVE how long it gets to
  // draw the items taken out off the page.
  MPB.TICK = 5;
  MPB.OPEN = 1000;
  MPB.WAIT = 3000;
  MPB.LEAVE = 1000;
  // LATE is how long an item ManaPool did not take out in time is watched
  // for leaving after all.
  MPB.LATE = 15000;
  // SYNC is how long Put back waits for ManaPool to sync what it wrote.
  MPB.SYNC = 15000;

  function text(node) {
    return node ? node.textContent.replace(/\s+/g, " ").trim() : "";
  }

  // waitFor polls test until it answers something, or ms run out.
  MPB.waitFor = waitFor;
  function waitFor(test, ms, every) {
    var until = Date.now() + ms;
    return new Promise(function (done) {
      (function poll() {
        var got = test();
        if (got || Date.now() >= until) {
          done(got || null);
          return;
        }
        setTimeout(poll, every || 50);
      })();
    });
  }

  // stored is ManaPool's stored cart, or null when it cannot be read.
  MPB.stored = function () {
    try {
      var cart = JSON.parse(localStorage.getItem(MPB.CART_KEY));
      return cart && cart.cart && Array.isArray(cart.cart.entries) && Array.isArray(cart.changes) ? cart : null;
    } catch (err) {
      return null;
    }
  };

  // headerOf is the row across a seller's section, the name at its left and
  // its right empty, or the name's own box where the page draws no such row.
  function headerOf(section, named) {
    var row = named.closest(".justify-between");
    return row && section.contains(row) ? row : named.closest("h3").parentElement;
  }

  // sellers reads the cart page's sections: { slug, name, header, items }
  // for each list of items under one seller's links, header being the row
  // that holds the seller's name.
  MPB.sellers = function (doc) {
    var found = [];
    var lists = doc.querySelectorAll("ul");
    for (var i = 0; i < lists.length; i++) {
      var items = [];
      for (var j = 0; j < lists[i].children.length; j++) {
        var li = lists[i].children[j];
        if (li.tagName === "LI" && li.querySelector('[aria-label="Update Quantity"]')) {
          items.push(li);
        }
      }
      if (!items.length) {
        continue;
      }
      var section = lists[i].parentElement;
      var hrefs = [];
      while (section) {
        hrefs = [];
        var links = section.querySelectorAll('a[href*="/shop/"]');
        for (var k = 0; k < links.length; k++) {
          if (hrefs.indexOf(links[k].getAttribute("href")) < 0) {
            hrefs.push(links[k].getAttribute("href"));
          }
        }
        if (hrefs.length) {
          break;
        }
        section = section.parentElement;
      }
      var named = section && hrefs.length === 1 ? section.querySelector('h3 a[href*="/shop/"]') : null;
      if (!named) {
        continue;
      }
      found.push({
        slug: hrefs[0].replace(/^.*\/shop\//, "").replace(/[/?#].*$/, ""),
        name: text(named),
        header: headerOf(section, named),
        items: items,
      });
    }
    return found;
  };

  // unread is how many items the page shows under a seller that sellers could
  // not read.
  MPB.unread = function (doc) {
    return MPB.sellers(doc).reduce(function (n, s) {
      return n - s.items.length;
    }, doc.querySelectorAll('li [aria-label="Update Quantity"]').length);
  };

  // itemOf is what an item says of itself, to name it later.
  MPB.itemOf = function (li) {
    var tags = li.querySelectorAll("h3 + div span");
    return {
      name: text(li.querySelector("h3")),
      set: text(li.querySelector("h3 + div p")),
      tags: Array.prototype.map.call(tags, text).join(" "),
    };
  };

  // key presses a key on el as a person would. MPB.keying is set while it
  // does, so the panel's own Escape does not take it for the person's.
  function key(el, name) {
    MPB.keying = true;
    try {
      ["keydown", "keyup"].forEach(function (type) {
        el.dispatchEvent(new KeyboardEvent(type, { key: name, code: name, bubbles: true, cancelable: true }));
      });
    } finally {
      MPB.keying = false;
    }
  }

  // lost is the listings of before, a stored cart, that the cart no longer
  // holds.
  function lost(before) {
    var after = MPB.stored();
    return after ? before.cart.entries.filter(function (e) {
      return !after.cart.entries.some(function (a) {
        return a.inventoryId === e.inventoryId;
      });
    }) : [];
  }

  // pickRemove picks "remove" in a quantity list that is the browser's own
  // select, and answers whether it has one.
  function pickRemove(select) {
    var remove = Array.prototype.filter.call(select.options, function (o) {
      return text(o).toLowerCase() === "remove";
    })[0];
    if (!remove) {
      return false;
    }
    remove.selected = true;
    ["input", "change"].forEach(function (type) {
      select.dispatchEvent(new Event(type, { bubbles: true }));
    });
    return true;
  }

  // keyRemove picks "remove" in a list ManaPool draws itself, by keyboard,
  // and answers whether it opened with one.
  function keyRemove(box) {
    box.focus();
    key(box, "ArrowDown");
    return waitFor(function () {
      // This box's own list: an item just taken out leaves its list on the
      // page for a moment, open beside this one.
      var list = box.ownerDocument.getElementById(box.getAttribute("aria-controls") || "");
      return list && list.querySelector('[role="option"][data-value="0"][data-highlighted]');
    }, MPB.OPEN, MPB.TICK).then(function (remove) {
      key(box, remove ? "Enter" : "Escape");
      return !!remove;
    });
  }

  // removeItem takes one item out through its quantity list, as a person
  // would, and answers with the stored listings it took: one, with its
  // quantity. Where ManaPool took none in time, the error's
  // late(quiet) goes on watching while quiet() says that nothing else is
  // changing the cart, and answers with the listing once the cart has lost
  // that one alone and the item is off the page, or with null.
  MPB.removeItem = function (li) {
    var before = MPB.stored();
    // Read first: ManaPool may empty the item as it takes it out.
    var name = MPB.itemOf(li).name;
    var box = li.querySelector('[aria-label="Update Quantity"]');
    if (!before || !box) {
      return Promise.reject(new Error("ManaPool's cart could not be read"));
    }
    return Promise.resolve(box.tagName === "SELECT" ? pickRemove(box) : keyRemove(box))
      .then(function (picked) {
        if (!picked) {
          throw new Error("ManaPool offered no remove for " + name);
        }
        return waitFor(function () {
          var gone = lost(before);
          return gone.length ? gone : null;
        }, MPB.WAIT, MPB.TICK);
      })
      .then(function (gone) {
        if (!gone) {
          var err = new Error("ManaPool did not take out " + name);
          err.item = li;
          err.late = function (quiet) {
            return waitFor(function () {
              var since = quiet() ? lost(before) : [];
              return since.length === 1 && !li.isConnected ? since : null;
            }, MPB.LATE);
          };
          throw err;
        }
        if (gone.length !== 1) {
          throw new Error("ManaPool's cart lost more than " + name + " at once; check what is left in it");
        }
        return gone;
      });
  };

  // QUIET is on the root while removals drive ManaPool's quantity lists, and
  // cart.css hides every list under it: each would otherwise open where the
  // person is looking and stay until its item leaves. quiets counts the runs.
  MPB.QUIET = "ban-quiet";
  var quiets = 0;

  function hush() {
    quiets++;
    document.documentElement.classList.add(MPB.QUIET);
  }

  // unhush lifts QUIET once the last run's lists are off the page too.
  function unhush() {
    return waitFor(function () {
      return !document.querySelector('[role="listbox"]');
    }, MPB.LEAVE).then(function () {
      if (--quiets === 0) {
        document.documentElement.classList.remove(MPB.QUIET);
      }
    });
  }

  // removeAll takes items out one at a time, each as soon as ManaPool has
  // answered the last, calling took(li, gone) after each; going() answers
  // false to stop. It ends once the page has drawn them off, no list of
  // theirs seen on the way.
  MPB.removeAll = function (items, took, going) {
    hush();
    var run = walk(items, took, going);
    run.then(unhush, unhush);
    return run;
  };

  function walk(items, took, going) {
    var i = 0;
    function next() {
      if (i >= items.length || !going()) {
        return waitFor(function () {
          return !items.slice(0, i).some(function (li) {
            return li.isConnected;
          });
        }, MPB.LEAVE);
      }
      var li = items[i++];
      return MPB.removeItem(li).then(function (gone) {
        took(li, gone);
        return next();
      });
    }
    return next();
  }

  // setAside adds a listing to the stash, once: set aside again, it keeps the
  // larger quantity. The two are not added up, since the cart may have held
  // the very copies in stash, written by a Put back not yet synced.
  MPB.setAside = function (stash, kept) {
    var had = stash.items.filter(function (s) {
      return s.entry.inventoryId === kept.entry.inventoryId;
    })[0];
    if (!had) {
      stash.items.push(kept);
    } else if (kept.entry.quantitySelected > had.entry.quantitySelected) {
      had.entry = kept.entry;
    }
    return stash;
  };

  // stash is what Only this seller set aside: { items: [{ entry, seller,
  // item }] }, each listing once, kept in ManaPool's own localStorage beside
  // the cart.
  MPB.stash = function () {
    try {
      var kept = JSON.parse(localStorage.getItem(MPB.STASH_KEY));
      return kept && Array.isArray(kept.items) ? kept.items.reduce(MPB.setAside, { items: [] }) : { items: [] };
    } catch (err) {
      return { items: [] };
    }
  };

  MPB.keepStash = function (stash) {
    if (stash.items.length) {
      localStorage.setItem(MPB.STASH_KEY, JSON.stringify(stash));
    } else {
      localStorage.removeItem(MPB.STASH_KEY);
    }
  };

  // putBack writes the stashed listings into the stored cart as changes,
  // as ManaPool's own add does, and announces the write; answers with the
  // ones it wrote, leaving out any the cart already holds.
  MPB.putBack = function (items) {
    var cart = MPB.stored();
    if (!cart) {
      throw new Error("ManaPool's cart could not be read");
    }
    var added = items.filter(function (s) {
      return !cart.cart.entries.some(function (e) {
        return e.inventoryId === s.entry.inventoryId;
      });
    });
    var next = {
      version: cart.version,
      revision: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      cart: { entries: cart.cart.entries.concat(added.map(function (s) { return s.entry; })) },
      changes: cart.changes.concat(added.map(function (s) {
        return [s.entry.inventoryId, s.entry.quantitySelected, s.entry.source || null, !!s.entry.optimizerTouched];
      })),
    };
    var oldValue = localStorage.getItem(MPB.CART_KEY);
    var newValue = JSON.stringify(next);
    localStorage.setItem(MPB.CART_KEY, newValue);
    window.dispatchEvent(new StorageEvent("storage", { key: MPB.CART_KEY, oldValue: oldValue, newValue: newValue }));
    return added;
  };
})(globalThis.MPB);
