// Marks every line of Card Kingdom's sell cart (/sellcart) and buy cart
// (/cart) against the price list, beside the line's Save for Later.
//
// The list is read only on a click and kept for an hour (store.js); a cart
// opened while a kept list is fresh is marked at once, with no request. CSV
// saves the cart as it stands, with each line's Scryfall id from the list,
// once there is one in hand, and BAN sends those same rows to mtgban's
// upload. The one thing that changes a cart is Update price on a better sell line
// (update.js), CK's answer deciding what happened: one line per click, or
// every better line in turn from Update all, under Empty Cart.

(function (CKB) {
  "use strict";

  var SIDES = { "/sellcart": "sell", "/cart": "buy" };
  var side = SIDES[location.pathname.replace(/\/+$/, "")];
  if (!side) {
    return;
  }

  // A better sell line gets Update price instead (update below), and a line
  // the list agrees with gets no mark at all.
  var BADGES = {
    dropped: ["Price dropped", "good"],
    worse: ["Keep price", "warn"],
    raised: ["Price went up", "warn"],
    kept: ["Price kept", "warn"],
    current: ["Price is current", "quiet"],
    wants0: ["Wants 0", "warn"],
    nostock: ["None in stock", "warn"],
    unlisted: ["?", "quiet"],
    mismatch: ["?", "quiet"],
    unreadable: ["?", "quiet"],
  };

  // The panel's count, in the order the spec's table gives them, in the
  // same words on both carts: better is the side that favours the visitor.
  var ORDER = {
    sell: [
      ["better", "better"],
      ["worse", "worse"],
      ["wants0", "not wanted"],
      ["same", "the same"],
      ["kept", "kept by Card Kingdom"],
      ["current", "already current"],
    ],
    buy: [["dropped", "better"], ["raised", "worse"], ["nostock", "out of stock"], ["same", "the same"]],
  };
  var SKIPPED = [["unlisted", "not listed"], ["mismatch", "not matching"], ["unreadable", "unreadable"]];

  var panel = null;
  var button = null;
  var csv = null;
  var ban = null;
  // all is the Update all control the last marking placed, if any.
  var all = null;
  var expiry = null;
  var store = CKB.openStore();

  // state is everything the panel knows, and render() draws the panel from
  // it: nothing else sets the heading, the tooltip or which controls work.
  var state = {
    // list is the price list in hand, and seen what CK's answers to Update
    // price said it pays now, by product id, against it (store.js keeps it).
    list: null,
    seen: {},
    // checked is when CK last said which list it serves, newer whether that
    // is a newer one than the list in hand, and asking a check nothing waits
    // for.
    checked: 0,
    newer: false,
    asking: null,
    // reading is a read of the list in flight, peeking a check an update
    // waits for, and writing an Update price in flight, progress its word;
    // run is an Update all under way.
    reading: null,
    peeking: false,
    writing: false,
    progress: "",
    run: null,
    // locked is why a cart's state is no longer known after a failed update,
    // so no other may be sent before the page is reloaded, or ""; leaving is
    // a page let go for a reload, drawn no more until then.
    locked: "",
    leaving: false,
    // counts is the last marking's verdicts, shown its cart's signature,
    // wanted the lines it gave a mark, by line id, and jumped the line the
    // heading last went to.
    counts: null,
    shown: "",
    wanted: {},
    jumped: -1,
    // said is what the last piece of work said, a mark and a recap, standing
    // in for the count's own until the cart is marked again.
    said: null,
  };

  var REDRAWN = "The page redrew the cart, so Update all stopped; press it again for the rest";

  // A list checked with CK this recently is taken as its latest, on this
  // page or the next. Cloudflare holds the list about ten minutes, so a
  // check sooner than this could not see a newer one anyway.
  CKB.CHECK_GAP = 300000;

  CKB.reload = function () {
    location.reload();
  };

  function each(cents) {
    return CKB.dollars(cents) + " each";
  }

  function change(cents) {
    return (cents > 0 ? "+" : "") + CKB.dollars(cents);
  }

  function keptTip(price, buy) {
    return "Card Kingdom kept " + each(price) + ". Remove the card and add it again to take " + each(buy) + ".";
  }

  function currentTip(buy, listed) {
    return "Card Kingdom pays " + each(buy) + " now, not the " + each(listed) + " the price list said; the cart keeps its price.";
  }

  function lineTip(line, result) {
    var p = CKB.dollars(result.price);
    var c = CKB.dollars(line.each);
    var by = " (" + change(result.price - line.each) + " each)";
    switch (result.verdict) {
      case "better":
      case "worse":
        return "Buylist currently pays " + p + ".";
      case "wants0":
        return "List wants none, at " + p + ".";
      case "kept":
        return keptTip(line.each, result.price);
      case "current":
        return currentTip(result.price, result.listed);
      case "dropped":
      case "raised":
        return "List asks " + p + " in " + line.condition + ", cart has " + c + by + ".";
      case "nostock":
        return "List has no " + line.condition + " in stock, at " + p + ".";
      case "unlisted":
        return "Not in the price list.";
      case "mismatch":
        return "Could not match this card to the price list (id " + line.productID + ").";
      default:
        return "Could not read this line: " + line.problem + ".";
    }
  }

  // mark puts one line's badge and tooltip first in its Save for Later box,
  // beside the link and never inside it, replacing any mark already there.
  // A signed-out line has no such box, so its mark gets one of its own in
  // the same place, taken away again when the line needs no mark.
  function mark(line, result) {
    var host = line.host;
    if (host) {
      var old = host.querySelectorAll(".ban-line");
      for (var i = 0; i < old.length; i++) {
        old[i].remove();
      }
      if (result.verdict === "same" && host.classList.contains("ban-own")) {
        host.remove();
      }
    }
    if (result.verdict === "same" || (!host && !line.details)) {
      return;
    }
    if (!host) {
      host = document.createElement("div");
      host.className = "save-for-later-button text-right ban-own";
      line.details.appendChild(host);
    }
    // The box lays its controls out in one row, the mark left of the link.
    host.classList.add("ban-host");
    var box = document.createElement("div");
    box.className = "ban-line";
    box.setAttribute("data-line", String(line.lineID));
    box.setAttribute("data-product", String(result.id || line.productID));
    box.setAttribute("data-verdict", result.verdict);

    var badge;
    if (side === "sell" && result.verdict === "better") {
      badge = document.createElement("button");
      badge.type = "button";
      // CK's own btn class, so the box's `.btn` rule draws it like Save for Later.
      badge.className = "btn ban-update";
      badge.textContent = "Update price";
      badge.addEventListener("click", function () {
        update(line.lineID, line.productID);
      });
    } else {
      badge = badgeOf(BADGES[result.verdict][0], BADGES[result.verdict][1]);
    }
    var tip = document.createElement("span");
    tip.className = "ban-linetip";
    tip.id = "ban-line-" + line.lineID;
    tip.setAttribute("role", "tooltip");
    tip.textContent = lineTip(line, result);
    badge.setAttribute("aria-describedby", tip.id);

    box.appendChild(badge);
    box.appendChild(tip);
    host.insertBefore(box, host.firstChild);
  }

  function badgeOf(text, tone) {
    var badge = document.createElement("span");
    badge.className = "ban-badge ban-" + tone;
    badge.tabIndex = 0;
    badge.textContent = text;
    return badge;
  }

  // boxOf is the mark a line has now, or null: the page may redraw the line
  // at any time, taking its mark along.
  function boxOf(lineID) {
    return document.querySelector('.ban-line[data-line="' + lineID + '"]');
  }

  // swap replaces a line's control with a badge, and says why on its
  // tooltip, where the line still has its mark.
  function swap(lineID, text, tone, tip) {
    var box = boxOf(lineID);
    if (!box) {
      return;
    }
    var control = box.querySelector(".ban-badge, .ban-update");
    var badge = badgeOf(text, tone);
    badge.setAttribute("aria-describedby", control.getAttribute("aria-describedby"));
    control.replaceWith(badge);
    box.querySelector(".ban-linetip").textContent = tip;
  }

  function busy() {
    return !!(state.reading || state.peeking || state.writing);
  }

  // heading is the heading's word: the work under way, or else how many
  // lines the list favours, once the cart is marked.
  function heading() {
    if (state.reading) {
      return "fetching API";
    }
    if (state.peeking) {
      return "checking API";
    }
    if (state.writing) {
      return state.progress;
    }
    var top = ORDER[side][0];
    if (!state.counts) {
      return "";
    }
    return state.counts[top[0]] ? state.counts[top[0]] + " " + top[1] : "ready";
  }

  // render draws the panel from state: the heading and its jump, the mark
  // and recap, the spinner, and which controls work, in the panel and on
  // the lines. Refresh is greyed out while the list in hand is fresh, since
  // reading it again would change nothing, and comes back as it ages.
  function render() {
    if (state.leaving) {
      return;
    }
    var counts = state.counts;
    var working = busy();
    var key = ORDER[side][0][0];
    panel.word(heading());
    panel.jump(!working && counts && counts[key] ? next : null);
    var said = state.said || (counts ? { mark: "done", recap: recapOf(counts) } : { mark: "", recap: "" });
    panel.mark(said.mark);
    panel.recap(said.recap);
    panel.busy(working);
    button.textContent = counts ? "Refresh" : "Load prices";
    var left = state.list ? state.list.fetchedAt + CKB.LIST_TTL - Date.now() : 0;
    if (!working) {
      button.disabled = left > 0 && !state.newer;
      // A marked cart has a list in hand, so CSV and BAN are ready.
      csv.disabled = !counts;
      ban.disabled = !counts;
    }
    var controls = document.querySelectorAll(".ban-update, .ban-update-all");
    for (var i = 0; i < controls.length; i++) {
      controls[i].disabled = working || !!state.locked;
    }
    clearTimeout(expiry);
    if (left > 0) {
      expiry = setTimeout(render, left);
    }
  }

  // say stands a mark and a recap in for the count's own.
  function say(mark, recap) {
    state.said = { mark: mark, recap: recap };
    render();
  }

  function fail(message) {
    say("failed", message);
  }

  // summarize lets the count speak for the panel again, but on a locked cart,
  // which goes on saying why.
  function summarize() {
    state.said = state.locked ? { mark: "failed", recap: state.locked } : null;
    render();
  }

  // write starts an update, progress its word.
  function write(progress) {
    state.writing = true;
    state.progress = progress;
    state.said = { mark: "", recap: "" };
    render();
  }

  // leave lets the page go for a reload, so the cart shows CK's own figures:
  // the panel stays busy, and nothing else is sent, until then.
  function leave() {
    state.leaving = true;
    panel.release();
    CKB.reload();
  }

  // update sends the one request for the line its control was made for,
  // once the line is still that line, still better, and the list still
  // fresh; otherwise it asks for a new check and sends nothing.
  function update(lineID, productID) {
    if (state.writing || state.locked || state.reading || state.peeking) {
      return;
    }
    latest(function () {
      updateLine(lineID, productID);
    });
  }

  // noted keeps what CK last said about the list in hand, for the next page.
  function noted(createdAt) {
    store
      .then(function (s) {
        return CKB.keepCheck(s, createdAt, state.checked, state.newer);
      })
      .catch(function () {});
  }

  // ask asks CK whether it has a newer list than the one in hand, unless
  // it said in the last few minutes, here or on another page, or is being
  // asked already, and shows the answer once no other work holds the panel.
  function ask(s) {
    if (state.asking) {
      return state.asking;
    }
    var asked = state.list;
    var told = function (at, isNewer) {
      if (state.list !== asked || state.reading) {
        return false;
      }
      state.checked = at;
      state.newer = isNewer;
      render();
      return true;
    };
    var done = function () {
      state.asking = null;
    };
    state.asking = CKB.keptCheck(s, asked.createdAt).then(function (check) {
      if (check && Date.now() - check.at < CKB.CHECK_GAP) {
        told(check.at, check.newer);
        return null;
      }
      return CKB.peekList().then(function (createdAt) {
        if (told(Date.now(), createdAt !== asked.createdAt)) {
          noted(asked.createdAt);
        }
      });
    });
    state.asking.then(done, done);
    return state.asking;
  }

  // back runs when the page is shown again. A timer does not count the
  // time the computer slept, so the hour may be up already, and CK may
  // have built a newer list since it last said.
  function back() {
    if (document.hidden || !state.list || busy()) {
      return;
    }
    render();
    // A page that refused an update keeps saying so until it is reloaded.
    if (!state.locked && !state.newer && CKB.fresh(state.list, Date.now())) {
      store.then(ask).catch(function () {});
    }
  }

  // latest calls then once the list in hand is the one CK serves now: at
  // once when CK said so in the last few minutes, or after peeking at the date
  // of the list it serves, and after reading that list first when it is
  // newer. A peek that fails tells nothing, and then goes ahead, CK's own
  // answer to Update price still deciding what happened.
  function latest(then) {
    if (!state.newer && Date.now() - state.checked < CKB.CHECK_GAP) {
      then();
      return;
    }
    var go = function () {
      if (state.newer) {
        check(then);
      } else {
        then();
      }
    };
    if (state.newer) {
      go();
      return;
    }
    state.peeking = true;
    render();
    CKB.peekList().then(
      function (createdAt) {
        state.peeking = false;
        state.checked = Date.now();
        state.newer = createdAt !== state.list.createdAt;
        noted(state.list.createdAt);
        render();
        go();
      },
      function () {
        state.peeking = false;
        render();
        then();
      }
    );
  }

  function updateLine(lineID, productID) {
    var line = CKB.readCart(document, location.href, side).filter(function (l) {
      return l.lineID === lineID && l.productID === productID;
    })[0];
    var box = boxOf(lineID);
    // A newer list read first may leave the line nothing to update.
    if (!box || !box.querySelector(".ban-update")) {
      summarize();
      return;
    }
    if (!CKB.fresh(state.list, Date.now())) {
      swap(lineID, "Check again", "warn", "The price list is over an hour old; check prices again before updating.");
      return;
    }
    var result = line ? CKB.compare(line, state.list, side, state.seen) : null;
    if (!result || result.verdict !== "better") {
      swap(lineID, "Check again", "warn", "This line changed since it was marked; check prices again.");
      return;
    }
    // A line with no product id of its own goes with the one its card has.
    line.productID = result.id;
    line.listed = result.price;

    box.querySelector(".ban-update").textContent = "Updating";
    write("updating");
    CKB.updatePrice(line)
      .then(function (answer) {
        return answered(line, answer);
      })
      .catch(function (err) {
        broke(line, err);
      });
  }

  function answered(line, answer) {
    learn(line, answer);
    // Both of these end in a reload, so the line stays "Updating", and the
    // panel busy, until the cart shows CK's own figures; nothing else is sent.
    if (answer.outcome === "repriced") {
      leave();
      return;
    }
    if (answer.outcome === "quantity") {
      return CKB.restoreQuantity(line, answer.lineID, line.qty).then(function (restored) {
        if (!restored) {
          refused(line, "Card Kingdom set this line to " + answer.qty + ", and putting back " + line.qty + " failed");
          return;
        }
        leave();
      });
    }
    if (answer.outcome === "lowered") {
      lowered(line, answer);
      return;
    }
    if (answer.outcome !== "kept" && answer.outcome !== "current") {
      refused(line, answer.message);
      return;
    }

    state.writing = false;
    settled(line, answer);
    placeAll();
    summarize();
  }

  // learn keeps what CK's answer said it pays now for the line's card, so
  // the list in hand is not believed over it, on this page or the next.
  function learn(line, answer) {
    if (answer.buy === undefined) {
      return;
    }
    // A quantity CK changed is put back, but a price it kept stays kept.
    var kept = answer.outcome === "kept" || (answer.outcome === "quantity" && answer.price < answer.buy);
    state.seen[line.productID] = { buy: answer.buy, kept: kept };
    var createdAt = state.list.createdAt;
    var seen = state.seen;
    store
      .then(function (s) {
        return CKB.keepSeen(s, createdAt, seen);
      })
      .catch(function () {});
  }

  // settled marks a line CK left as it was: kept, though it pays more, or
  // current, since the line already has what it pays now.
  function settled(line, answer) {
    if (answer.outcome === "kept") {
      swap(line.lineID, "Price kept", "warn", keptTip(answer.price, answer.buy));
    } else {
      swap(line.lineID, "Price is current", "quiet", currentTip(answer.buy, line.listed));
    }
  }

  // lowered reports CK repricing a line below what it had, the list having
  // said it paid more, and sends nothing more until the page is reloaded.
  function lowered(line, answer) {
    refused(line, "Card Kingdom lowered this line to " + each(answer.price) + " from " + each(line.each) +
      ", though the price list said " + each(line.listed), "Price lowered");
  }

  // refused marks the line "Not updated", or with badge, and sends nothing
  // more until the page is reloaded, since the cart may no longer be what
  // the page shows.
  function refused(line, message, badge) {
    state.writing = false;
    state.run = null;
    state.locked = message + ". Reload the page to see what Card Kingdom holds; no other update will be sent until then.";
    swap(line.lineID, badge || "Not updated", "bad", message + ". Reload the page to see what Card Kingdom holds.");
    summarize();
  }

  // broke ends an update the page itself failed on once CK had answered as
  // a refusal ends, rather than leaving the panel busy.
  function broke(line, err) {
    refused(line, "The page failed after Card Kingdom answered (" + (err && err.message ? err.message : String(err)) + ")");
  }

  // updateAll sends Update price's request for every line the list pays
  // more for, top to bottom, one at a time and paced, and stops at the first
  // that fails. Escape stops it once the request in flight is answered. A
  // cart CK changed is reloaded at the end.
  function updateAll() {
    if (state.writing || state.locked || state.reading || state.peeking) {
      return;
    }
    latest(updateEvery);
  }

  function updateEvery() {
    if (!CKB.fresh(state.list, Date.now())) {
      fail("The price list is over an hour old; load prices again before updating.");
      return;
    }
    var lines = CKB.readCart(document, location.href, side).filter(function (l) {
      var result = CKB.compare(l, state.list, side, state.seen);
      if (result.verdict !== "better" || !document.querySelector('.ban-line[data-line="' + l.lineID + '"] .ban-update')) {
        return false;
      }
      l.productID = result.id;
      l.listed = result.price;
      return true;
    });
    if (!lines.length) {
      summarize();
      return;
    }
    state.run = { stopped: false, changed: false, redrawn: false };
    all.querySelector("button").textContent = "Updating";
    write("updating");
    send(lines, 0);
  }

  function send(lines, i) {
    if (i >= lines.length || state.run.stopped) {
      ran();
      return;
    }
    var line = lines[i];
    state.progress = "updating " + (i + 1) + "/" + lines.length;
    render();
    CKB.after(i ? CKB.PACE : 0)
      .then(function () {
        if (state.run.stopped) {
          return null;
        }
        // A line redrawn since the run began is not the one it read.
        var box = boxOf(line.lineID);
        if (!box) {
          state.run.redrawn = true;
          return null;
        }
        box.querySelector(".ban-update").textContent = "Updating";
        return CKB.updatePrice(line);
      })
      .then(function (answer) {
        if (!answer) {
          ran();
          return;
        }
        learn(line, answer);
        if (answer.outcome === "repriced") {
          state.run.changed = true;
          swap(line.lineID, "Updated", "good", "Card Kingdom now pays " + each(answer.buy) + ".");
          send(lines, i + 1);
        } else if (answer.outcome === "kept" || answer.outcome === "current") {
          settled(line, answer);
          send(lines, i + 1);
        } else if (answer.outcome === "lowered") {
          lowered(line, answer);
        } else if (answer.outcome === "quantity") {
          state.run.changed = true;
          return CKB.restoreQuantity(line, answer.lineID, line.qty).then(function (restored) {
            if (!restored) {
              refused(line, "Card Kingdom set this line to " + answer.qty + ", and putting back " + line.qty + " failed");
              return;
            }
            swap(line.lineID, "Updated", "warn", "Card Kingdom set this line to " + answer.qty + "; it was put back to " + line.qty + ".");
            send(lines, i + 1);
          });
        } else {
          refused(line, answer.message);
        }
      })
      .catch(function (err) {
        broke(line, err);
      });
  }

  // ran ends an Update all that was not refused: with a reload when CK
  // changed the cart, so it shows CK's own figures, or else as it stands. One
  // that met a redrawn line says it stopped, and marks the cart again.
  function ran() {
    var run = state.run;
    if (run.changed) {
      if (run.redrawn) {
        fail(REDRAWN);
      }
      leave();
      return;
    }
    state.writing = false;
    state.run = null;
    if (run.redrawn) {
      annotate();
      fail(REDRAWN);
      return;
    }
    placeAll();
    summarize();
  }

  // placeAll puts Update all under the sidebar's Empty Cart once the cart is
  // marked, in CK's own button style: counting the lines that offer Update
  // price, or greyed out, its tooltip saying why, when none does.
  function placeAll() {
    if (all) {
      all.remove();
      all = null;
    }
    var n = document.querySelectorAll(".ban-update").length;
    var empty = document.querySelector('form[action$="/sellcart/empty_cart"]');
    var slot = empty && empty.closest(".cart-button-padding");
    if (!slot) {
      return;
    }
    all = document.createElement("div");
    all.className = "cart-button-padding ban-all";
    var justified = document.createElement("div");
    justified.className = "btn-group-justified";
    var group = document.createElement("div");
    group.className = "btn-group";
    var control = document.createElement("button");
    control.type = "button";
    control.className = "btn btn-default ban-update-all";
    group.appendChild(control);
    justified.appendChild(group);
    all.appendChild(justified);
    if (!n) {
      // Greyed rather than disabled, so its tooltip shows on hover and focus.
      control.textContent = "Update prices";
      control.classList.add("disabled");
      control.setAttribute("aria-disabled", "true");
      control.setAttribute("aria-describedby", "ban-alltip");
      var tip = document.createElement("span");
      tip.className = "ban-alltip";
      tip.id = "ban-alltip";
      tip.setAttribute("role", "tooltip");
      tip.textContent = "All the best prices are already in the cart.";
      all.appendChild(tip);
    } else {
      control.textContent = "Update " + n + (n === 1 ? " price" : " prices");
      control.addEventListener("click", updateAll);
    }
    slot.after(all);
  }

  // next takes the page to the next line the list favours, after the one
  // it went to last and round again, and focuses its control.
  function next() {
    var boxes = document.querySelectorAll('.ban-line[data-verdict="' + ORDER[side][0][0] + '"]');
    if (!boxes.length) {
      return;
    }
    state.jumped = (state.jumped + 1) % boxes.length;
    boxes[state.jumped].scrollIntoView({ block: "center" });
    boxes[state.jumped].querySelector(".ban-update, .ban-badge").focus({ preventScroll: true });
  }

  function signature(lines) {
    return lines
      .map(function (l) {
        return [l.lineID, l.productID, l.qty, l.each, l.condition].join(":");
      })
      .join("|");
  }

  // recapOf is the count's tooltip: every verdict by name, and when the
  // list was built, with how many of its rows could not be read when any
  // could not. "2 prices are the same", then when the list is from, on its
  // own line.
  function recapOf(counts) {
    var said = [];
    ORDER[side].concat(SKIPPED).forEach(function (pair) {
      var n = counts[pair[0]];
      if (n) {
        said.push(said.length ? n + " " + pair[1] : n + (n === 1 ? " price is " : " prices are ") + pair[1]);
      }
    });
    var list = state.list;
    var built = "Price list of " + list.createdAt.replace(/:\d\d$/, "");
    if (list.skipped > 0) {
      built += " (" + list.skipped + (list.skipped === 1 ? " row" : " rows") + " unreadable)";
    }
    if (state.newer) {
      built += "; a newer one is out";
    }
    return said.join(", ") + "\n" + built;
  }

  function annotate() {
    var lines = CKB.readCart(document, location.href, side);
    var counts = {};
    state.wanted = {};
    lines.forEach(function (line) {
      var result = CKB.compare(line, state.list, side, state.seen);
      mark(line, result);
      counts[result.verdict] = (counts[result.verdict] || 0) + 1;
      if (result.verdict !== "same") {
        state.wanted[line.lineID] = true;
      }
    });
    state.counts = counts;
    state.shown = signature(lines);
    state.jumped = -1;
    placeAll();
    summarize();
  }

  // marked says whether every line the last marking marked still has it.
  function marked(lines) {
    return (!all || document.contains(all)) && lines.every(function (l) {
      return !state.wanted[l.lineID] || !(l.host || l.details) || (l.host && l.host.querySelector('.ban-line[data-line="' + l.lineID + '"]'));
    });
  }

  // saveCSV writes the cart as it stands, each line with its Scryfall id
  // from the list in hand, of any age since ids do not go stale. It is
  // greyed out until a list is in hand.
  function saveCSV() {
    if (state.reading || state.writing) {
      return;
    }
    CKB.download(CKB.cartCSV(CKB.readCart(document, location.href, side), state.list), "ck-" + side + "-cart.csv");
  }

  // sendToBan hands the rows CSV would save to mtgban's upload, Magic's, in
  // a tab of its own. It runs straight from the click: window.open needs
  // one. Greyed out with CSV, so the rows always carry their Scryfall ids.
  function sendToBan() {
    if (state.reading || state.writing) {
      return;
    }
    var lines = CKB.readCart(document, location.href, side);
    // Until mtgban's page says it is listening, which it does only once the
    // reader is signed in there with the upload open to them.
    say("", "Waiting for mtgban's upload page to take the cart");
    CKB.handOff("magic", CKB.cartCSV(lines, state.list), lines.length, function (error) {
      // The later send speaks for itself.
      if (error === CKB.REPLACED) {
        return;
      }
      if (error) {
        fail(error);
        return;
      }
      say("done", "Sent " + lines.length + (lines.length === 1 ? " line" : " lines") + " to BAN");
    });
  }

  // check reads the list and marks the cart with it, and then, once the
  // cart is marked, calls then when given. The read holds the panel until
  // then, so no other update starts in between.
  function check(then) {
    if (state.writing) {
      return;
    }
    var controller = new AbortController();
    state.reading = controller;
    state.said = { mark: "", recap: "" };
    render();
    CKB.fetchList({ signal: controller.signal })
      .then(function (fetched) {
        return store.then(function (s) {
          return CKB.keptSeen(s, fetched.createdAt).then(function (prices) {
            // Escape stopped the read, and nothing of it is kept.
            if (state.reading !== controller) {
              return null;
            }
            state.reading = null;
            state.list = fetched;
            state.seen = prices;
            state.checked = Date.now();
            state.newer = false;
            noted(fetched.createdAt);
            annotate();
            if (typeof then === "function") {
              then();
            }
            return CKB.keepList(s, fetched).catch(function () {});
          });
        });
      }, function (err) {
        // A read Escape cancelled has nothing to say.
        if (state.reading !== controller) {
          return;
        }
        state.reading = null;
        return restore().then(function () {
          fail(err && err.message ? err.message : String(err));
        });
      })
      .catch(function (err) {
        // The list came, and marking the cart with it failed; a read begun
        // since holds the panel, and one Escape stopped has nothing to say.
        if (state.reading === controller) {
          state.reading = null;
        }
        if (!state.reading && !controller.signal.aborted) {
          fail(err && err.message ? err.message : String(err));
        }
      });
  }

  // restore puts the panel back as it was before a read: marked from the
  // list in hand, or waiting for a first one.
  function restore() {
    render();
    if (!state.list) {
      return Promise.resolve();
    }
    return store.then(function () {
      annotate();
    });
  }

  function cancel() {
    if (!state.reading) {
      return;
    }
    state.reading.abort();
    state.reading = null;
    restore();
  }

  // refresh re-marks the cart when its lines changed, or when the page
  // redrew a line and took its mark with it; its own marks change neither.
  function refresh() {
    var lines = CKB.readCart(document, location.href, side);
    panel.root.hidden = !lines.length;
    if (!state.list || state.reading || state.writing || (signature(lines) === state.shown && marked(lines))) {
      return;
    }
    store.then(function () {
      annotate();
    });
  }

  function install() {
    if (document.getElementById("ban-panel")) {
      return;
    }
    panel = CKB.panel();
    button = document.createElement("button");
    button.type = "button";
    button.className = "ban-go";
    button.textContent = "Load prices";
    button.addEventListener("click", function () {
      check();
    });
    panel.actions.appendChild(button);
    csv = document.createElement("button");
    csv.type = "button";
    csv.className = "ban-go ban-csv";
    csv.textContent = "CSV";
    csv.addEventListener("click", saveCSV);
    panel.actions.appendChild(csv);
    ban = document.createElement("button");
    ban.type = "button";
    ban.className = "ban-go ban-send";
    ban.textContent = "BAN";
    ban.setAttribute("aria-label", "Send to BAN");
    ban.addEventListener("click", sendToBan);
    panel.actions.appendChild(ban);
    panel.hint("Compare this cart with Card Kingdom's price list, read once and kept for an hour");
    panel.root.hidden = !CKB.readCart(document, location.href, side).length;
    document.body.appendChild(panel.root);
    render();

    store
      .then(function (s) {
        return CKB.keptList(s, Date.now()).then(function (kept) {
          if (!kept || state.list || state.reading) {
            return null;
          }
          return CKB.keptSeen(s, kept.createdAt).then(function (prices) {
            if (state.list || state.reading) {
              return null;
            }
            state.list = kept;
            state.seen = prices;
            annotate();
            // Marked at once; CK then says whether it has a newer list.
            return ask(s);
          });
        });
      })
      .catch(function () {});

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        if (CKB.cancelSend()) {
          summarize();
        }
        cancel();
        if (state.run) {
          state.run.stopped = true;
        }
      }
    });
    document.addEventListener("visibilitychange", back);

    var pending = null;
    new MutationObserver(function () {
      if (pending !== null) {
        return;
      }
      pending = setTimeout(function () {
        pending = null;
        refresh();
      }, 300);
    }).observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", install);
  } else {
    install();
  }
})(globalThis.CKB);
