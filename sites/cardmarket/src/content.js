// Puts an export control on a Cardmarket offers page.
//
// No extension API is used and no permission is asked for. The parse is a
// DOM read, the download is a blob and an anchor, and the rows reach the
// site through postMessage to the window this one opened - all plain web
// platform.
//
// They are not posted across origins. The upload needs the session, the
// site's cookie is same-site, and a request made from here would arrive
// without it. The site has a page for being handed a list instead:
// /upload/handoff opens as an ordinary navigation, so it carries the
// session, and it does its own uploading. Nothing here reaches into a form
// that belongs to somebody else.

(function (MKM) {
  "use strict";

  // The shared panel's id (core/ui.js).
  var PANEL_ID = "ban-panel";
  // What the send button says.
  var SEND = "Send to BAN";
  // What the heading's hover says to a visitor Cardmarket has not signed in.
  var SIGN_IN = "Sign in to Cardmarket to read the whole list";
  // What the file button says. It is the quieter of the two while there
  // are two, and says the whole thing when it is alone - the panel is a
  // fixed width, so the longer word is what keeps the row from shrinking
  // to the size of one small button.
  var SAVE = "CSV";
  var SAVE_ALONE = "Download CSV";
  // What the button says once the rows are read and waiting for the click
  // that sends them. The count is not on it: it goes in the heading, which
  // has room and is otherwise repeating a scope that was chosen before the
  // read and has not changed since.
  //
  // Not called READY: core/handoff.js has a READY, the message the handoff
  // page sends when it is listening.
  var ARMED = "READY";

  // The page path names the game: /<language>/<Game>/Users/...
  function gameFromPath(pathname) {
    var parts = pathname.split("/");
    return parts.length > 2 && parts[2] ? parts[2].toLowerCase() : "";
  }

  // sendable says whether this page's game has a deployment behind it. The
  // path cannot change under a content script, so it answers the same
  // thing for the life of the panel.
  function sendable() {
    return !!MKM.handoffURL(gameFromPath(location.pathname));
  }

  function today() {
    var now = new Date();
    var month = String(now.getMonth() + 1).padStart(2, "0");
    var day = String(now.getDate()).padStart(2, "0");
    return now.getFullYear() + "-" + month + "-" + day;
  }

  // SCOPES is what the button will take, in the order clicking moves
  // through them, and the word it uses for it.
  //
  // The whole list is the useful default - a file holding a twentieth of a
  // seller's stock looks exactly like a complete one - but fifty pages is
  // a minute of waiting, and somebody who wants the page in front of them
  // should not have to buy the other forty-nine to get it.
  //
  // The label is the control. A checkbox beside it would say the same thing
  // twice, in two places that could disagree.
  var SCOPES = [
    { here: false, says: "all offers" },
    { here: true, says: "this page only" },
  ];

  // hereScope is the scope that takes the page in front of us, found
  // rather than written down so that the two cannot disagree.
  function hereScope() {
    for (var i = 0; i < SCOPES.length; i++) {
      if (SCOPES[i].here) {
        return i;
      }
    }
    return 0;
  }

  // state is everything the panel knows, in one object. The handlers below
  // change it and then call render(), which is the only thing that draws
  // the panel: nothing on it is set anywhere else, so no two calls have to
  // come in a particular order to keep it in step with itself.
  var state = null;

  function fresh(ui, locked) {
    return {
      // ui is the shared panel (core/ui.js): its tooltip is the recap
      // while there is one and the hint otherwise, and no hint while a
      // read runs, since the heading holds the count then.
      ui: ui,
      // locked is a panel with nowhere to move between. Cardmarket shows
      // a signed-out visitor page one and then a page with no rows on it,
      // so the whole list is not on offer to them and the heading stops
      // being a control. Set once, because a page does not sign in under a
      // content script.
      locked: locked,
      // scope is the SCOPES entry the heading names. A signed-out visitor
      // opens on the page in front of them, the only one they can read.
      scope: locked ? hereScope() : 0,
      // generation counts the reads, and bumping it is how one is
      // abandoned. A fetch in flight cannot be recalled, so the read is not
      // stopped so much as disowned: the walk asks between pages whether
      // anyone still wants it, and everything that comes back late finds it
      // is no longer the current read and says nothing. That is also what
      // keeps a stopped read from turning the spinner off underneath the
      // one after it.
      generation: 0,
      // busy is a read running: the spinner on, the buttons out of reach,
      // since a second click would start a second walk over the same
      // pages, and the page held; see guard.
      busy: false,
      // progress is how far the running read is. It goes where the scope
      // word usually is: the heading is a line the panel already has, and
      // the count is only there while the spinner is, which is the one
      // moment the scope word is not worth reading.
      progress: "",
      // armed holds the rows a read produced, waiting for the click that
      // will open the tab to put them in.
      //
      // The reading and the opening are two clicks because they have to
      // be. window.open needs the click's transient activation, which lasts
      // about five seconds, and reading a hundred pages takes minutes - so
      // the tab cannot be opened after the reading. Opening it before the
      // reading works, but hands you an empty page to look at while the
      // count ticks along in the tab behind it. A click each is the way to
      // have both.
      //
      // It is what the panel has read rather than what a particular button
      // read, so either button fills it and either button can spend it: no
      // walking a hundred pages twice because the file was wanted as well.
      armed: null,
      // unused is rows a Send read left in hand that neither button has
      // used yet. Leaving would throw away a read that can take minutes.
      unused: false,
      // calledBy is who started the pulse: "send" when a Send read armed
      // the button, which keeps it going until the rows are spent, or
      // "hover" when the cursor did, which a page losing focus stops. ""
      // while the button is still.
      calledBy: "",
      // mark is the sign beside the count: "done" a tick when a file was
      // written, "failed" a cross when a read came to nothing. One sign
      // rather than two, since the panel never wants both.
      //
      // The download itself is the browser's business once the anchor is
      // clicked and nothing here hears about it; what the tick says is
      // that the rows were read and handed over to it.
      mark: "",
      // recap is what the last read or send had to say for itself - what
      // it skipped, what it could not price, what went wrong - kept on the
      // heading's hover rather than on a line of its own, and taking the
      // place of the heading's hint while it stands.
      //
      // It is a footnote to a number, not a thing to act on: a line under
      // the buttons for it sits there being read once and ignored after,
      // and the panel is small enough that a line it does not need is a
      // line in the way.
      recap: "",
      // shown is what the table looked like when the panel last settled on
      // it, so a change in the page can be told from the page merely being
      // touched.
      shown: "",
    };
  }

  // ready is rows in hand and somewhere to send them: the button says
  // READY and pulses. Not where there is nothing to send to - the rows are
  // real and the count still goes up in the heading, but a button that
  // cannot be clicked saying READY is an offer that is not there.
  function ready() {
    return !!state.armed && sendable();
  }

  // heading is the heading's one word: the count while a read runs, the
  // rows once it has them, and otherwise the scope. Naming the wrong scope
  // is how a twentieth of a collection gets uploaded as all of it, so the
  // heading says which it means.
  function heading() {
    if (state.busy && state.progress) {
      return state.progress;
    }
    if (!state.busy && state.armed) {
      var n = state.armed.count;
      return n + (n === 1 ? " row" : " rows");
    }
    return SCOPES[state.scope].says;
  }

  // hint is what the heading's hover says when there is no recap. The
  // number lives here rather than in the heading, which names a scope
  // instead of a count. It is written the way Cardmarket wrote it: a
  // seller past the paging limit reads "2000+", and rounding that to 2000
  // promises an exact figure that is not one.
  function hint(count) {
    if (state.locked) {
      return SIGN_IN + " - it shows a visitor this page and no more";
    }
    if (SCOPES[state.scope].here) {
      return count + " offers on this page - click for the whole list";
    }
    return (MKM.totalSaid(document) || String(count)) + " offers listed - click for this page only";
  }

  // render draws the whole panel from state.
  function render() {
    var ui = state.ui;
    var panel = ui.root;
    var count = MKM.countRows(document);
    ui.busy(state.busy);
    ui.word(heading());
    ui.hint(hint(count));
    ui.recap(state.recap);
    ui.mark(state.mark);
    // Send has two reasons to be out of reach and one outlives the other,
    // so they are decided together: a read ending must not hand back a
    // button that was never clickable in the first place.
    var send = panel.querySelector(".ban-send");
    send.disabled = state.busy || !sendable();
    send.textContent = ready() ? ARMED : SEND;
    panel.querySelector(".ban-save").disabled = state.busy;
    panel.classList.toggle("ban-armed", ready());
    panel.classList.toggle("ban-calling", state.calledBy !== "");
    panel.hidden = count === 0;
    guard();
  }

  // hold asks the browser to confirm before the page goes anywhere.
  //
  // A read lives in this page. Following a link, going back, or reloading
  // takes the content script with it, and a hundred pages of reading goes
  // too - silently, since by then there is nothing left to say so. The
  // prompt covers all three, which is the point of using this rather than
  // watching for clicks on links.
  //
  // The wording is the browser's own. Chrome, Firefox and Safari all
  // stopped showing a page's message years ago; preventDefault is what
  // asks for the prompt at all, and the other two lines are how older
  // browsers spell the same request.
  function hold(event) {
    event.preventDefault();
    event.returnValue = "";
    return "";
  }

  // guard holds the page exactly while leaving would lose something: a read
  // running, or its rows unused. The listener comes off the moment neither
  // is true, since a page carrying one is a page the browser will not keep
  // in its back/forward cache.
  function guard() {
    if (state.unused || state.busy) {
      window.addEventListener("beforeunload", hold);
    } else {
      window.removeEventListener("beforeunload", hold);
    }
  }

  // say reports what went wrong as a red cross beside the heading, with
  // the reason on its tooltip; nothing is written under the buttons. ""
  // clears both.
  function say(message) {
    state.mark = message ? "failed" : "";
    state.recap = message;
    render();
  }

  // busy starts or ends a read. Starting clears whatever the last read said
  // of a different list, since it no longer holds; ending gives the heading
  // its word back and settles on the table as it now is.
  function busy(working) {
    state.busy = working;
    state.progress = "";
    state.recap = "";
    if (working) {
      state.mark = "";
    } else {
      state.shown = tableState();
    }
    render();
  }

  // progress is how far along the read is and nothing else. The total is
  // the one printed on the page, never taken from "Page 5 of 13" beside
  // it - that sentence is written in whichever language the visitor reads.
  function progress(at) {
    if (at.expected) {
      return at.offers + " / " + at.expected;
    }
    return at.offers + " offers";
  }

  // thisPage answers in the shape a walk answers in, so that everything
  // downstream of it is the same code either way.
  function thisPage() {
    var offers = MKM.parseOffers(document, MKM.languageIDs(document));
    return {
      offers: offers,
      pages: 1,
      rows: MKM.countRows(document),
      listed: MKM.articleIDs(document).length,
      // What was on offer here, not what the seller has: nothing was
      // promised beyond this page, so nothing can be short.
      expected: offers.length,
      // Nothing was promised beyond this page, so nothing is being
      // withheld either.
      capped: false,
      stopped: "",
    };
  }

  // collect reads what the panel is set to take and converts it,
  // answering with the CSV and what to say about it.
  //
  // By default the whole list, not the page on screen: Cardmarket
  // paginates at twenty and the export follows the pager to the end. That
  // is a fetch per page, so it is slow enough to be worth narrating.
  function collect(stale) {
    if (MKM.countRows(document) === 0) {
      return Promise.resolve({ csv: "", note: "No offers on this page" });
    }

    busy(true);

    var reading;
    if (SCOPES[state.scope].here) {
      reading = Promise.resolve(thisPage());
    } else {
      reading = MKM.walkPages(document, location.href, {
        cancelled: stale,
        languages: MKM.languageIDs(document),
        onProgress: function (at) {
          if (stale()) {
            return;
          }
          state.progress = progress(at);
          render();
        },
      });
    }

    return reading
      .then(function (walked) {
        if (stale()) {
          // Abandoned while it ran. Nothing is said, and no rate is
          // fetched for rows that are about to be dropped.
          return { csv: "", note: "" };
        }
        if (walked.offers.length === 0) {
          // A read that was refused says why. It comes back with no rows
          // for the same reason it comes back with no answer, and
          // "None of the 0 offers here could be read" is a true sentence
          // that tells nobody to reload the page and pass the check.
          if (walked.stopped) {
            return { csv: "", note: walked.stopped };
          }
          // Told apart deliberately: a list whose rows all refused is not
          // an empty list, and only one of the two is worth reporting.
          return {
            csv: "",
            note: "None of the " + walked.listed + " offers here could be read",
          };
        }
        return MKM.fetchRates().then(function (rates) {
          return priced(walked, rates);
        });
      });
  }

  // priced puts a dollar price on every row and says what is worth
  // saying about them, which is usually nothing at all.
  //
  // The heading already says how many rows there are, so the note carries
  // only what the count does not: what was dropped, what will be valued as
  // something it is not, and what is missing from the list altogether.
  function priced(walked, rates) {
    var offers = walked.offers;
    // The page every row came from, which every row also links back to.
    // Read here and not in the parse, because a page fetched during a walk
    // knows its own address and not the seller's list it belongs to.
    var base = location.origin + location.pathname;
    // Read once, off the page being looked at rather than off each page the
    // walk fetched: the filter beside the table lists the whole seller's
    // expansions whichever of their pages is open.
    var expansions = MKM.expansionIDs(document);
    var unpriced = 0;
    offers.forEach(function (offer) {
      offer.priceUSD = MKM.priceUSD(offer.price, offer.currency, rates);
      offer.url = MKM.offerURL(base, offer, expansions);
      if (!offer.priceUSD) {
        unpriced++;
      }
    });

    var said = [];
    var skipped = walked.listed - offers.length;
    if (skipped > 0) {
      said.push(skipped + " skipped");
    }
    // An offer drawn again is not one left out.
    var repeated = walked.rows - walked.listed;
    if (repeated > 0) {
      said.push(repeated + " repeated");
    }
    var foreign = MKM.foreignCount(offers);
    if (foreign > 0) {
      // Worth saying: the upload reads nothing from the language column
      // yet, so these are valued as the English printing, at a price asked
      // for a different card.
      said.push(foreign + " non-English");
    }
    if (unpriced > 0) {
      // Said out loud: a blank price is a row the upload values off its
      // own prices rather than the seller's, which is a different answer.
      said.push(unpriced + " unpriced");
    }
    if (walked.capped) {
      // Cardmarket pages a seller to 100 and stops, and page 100 ends
      // like any other last page. Unsaid, the file is indistinguishable
      // from a small seller's complete one.
      said.push("capped at 100 pages");
    }
    if (walked.expected && walked.listed < walked.expected) {
      // The first page promised more than turned up. A sale mid-walk
      // shifts every later offer up a place and one falls between two
      // fetches.
      said.push(walked.expected + " were listed");
    }
    if (walked.stopped) {
      said.push(walked.stopped);
    }

    // A walk that ended before the pages did. Cardmarket answers a fetch
    // with a page holding no rows - which is what it serves a signed-out
    // visitor past page one - and a link leading to nothing is where a
    // pager stops, so the walk finishes without ever knowing it was cut
    // off. What comes out is page one wearing the shape of an inventory.
    //
    // Told apart from the ordinary shortfall by the size of it: an offer
    // sold mid-walk shifts the rest up a place and one falls between two
    // fetches, which is the note above. A whole page is not a sale.
    //
    // A capped list promises its first 2000, and is held to them.
    var missing = walked.expected ? walked.expected - walked.listed : 0;
    if (
      !walked.stopped &&
      walked.perPage > 0 &&
      missing >= walked.perPage
    ) {
      return {
        csv: "",
        note:
          "Only " + walked.listed + " of " + walked.expected +
          " offers came back, so nothing was saved",
      };
    }

    return {
      csv: MKM.toCSV(offers),
      note: said.join(", "),
      count: offers.length,
      // Short for any reason, so it goes on saying so after being handed
      // over: the tab that receives the rows cannot tell that they are
      // not all of them, and neither could anyone reading them there.
      partial: !!(walked.stopped || walked.capped),
    };
  }

  // read answers with the rows, or with null having already said why there
  // are none - or silently, if it was abandoned while it ran. It returns
  // its promise synchronously, which is what lets a caller open a window
  // in the same breath as asking for it.
  function read() {
    var mine = ++state.generation;
    var table = tableState();
    function stale() {
      return mine !== state.generation;
    }

    return collect(stale).then(
      function (done) {
        if (stale()) {
          return null;
        }
        busy(false);
        if (!done.csv) {
          say(done.note);
          return null;
        }
        // The observer sits a read out, so a table refilled during one is
        // caught here: these rows are of the list it replaced.
        if (tableState() !== table) {
          say("The list changed while it was read, so nothing was saved");
          return null;
        }
        return done;
      },
      function (err) {
        if (stale()) {
          return null;
        }
        busy(false);
        // Nothing above rejects on purpose - a refused page stops the walk
        // and a refused rate leaves the column empty. So this is a bug,
        // and a panel that says which one beats a panel that went quiet.
        say("Export failed: " + (err && err.message ? err.message : err));
        return null;
      }
    );
  }

  function filename(game) {
    return "mkm-" + (game || "cardmarket") + "-" + today() + ".csv";
  }

  function exportOffers() {
    function write(done) {
      MKM.download(done.csv, filename(gameFromPath(location.pathname)));
      state.mark = "done";
      state.recap = done.note ? "saved, " + done.note : "saved";
      render();
    }

    if (state.armed) {
      // Already read. Walking a hundred pages again to write out rows
      // that are sitting here would be a minute spent on nothing.
      state.unused = false;
      write(state.armed);
      return;
    }
    read().then(function (done) {
      if (!done) {
        return;
      }
      arm(done, false);
      write(done);
    });
  }

  // handOff opens the game's handoff page and gives it the rows, through
  // the shared sender (handoff.js, core/handoff.js).
  //
  // The window is opened from the click with nothing asynchronous in front
  // of it, because window.open needs that click - Firefox keeps one alive
  // for about five seconds and then calls the result a pop-up. The rows may
  // already be in hand or may be a moment away, so they come in as a
  // promise; the page it opens says "Waiting for the card list..." until
  // they arrive, and waits for as long as it takes.
  function handOff(rows) {
    // The tick is for a file written, and a send is not one.
    state.mark = "";
    render();
    var sent = null;
    MKM.handOff(
      gameFromPath(location.pathname),
      rows.then(function (done) {
        sent = done;
        // The count goes with them: the page receives text, and text does
        // not say whether its first line is a header or a card.
        return done ? { csv: done.csv, rows: done.count } : null;
      }),
      function (said) {
        // Nothing read, so nothing to say that the read has not said; or a
        // later send that speaks for itself.
        if (said === null || said === MKM.REPLACED) {
          return;
        }
        if (said) {
          // Rows in hand stay in hand, so this is worth another click
          // rather than another read. Rows still being read are kept once
          // they arrive, and the reason is said again over their count.
          var reading = state.busy;
          say(said);
          if (reading) {
            rows.then(function (done) {
              if (done) {
                arm(done, true);
                say(said);
              }
            });
          }
          return;
        }
        // Spent only once they have landed somewhere (the tab answered,
        // after the rows were posted to it), so a tab that never answered
        // can be tried again without reading the pages afresh.
        disarm();
        // Nothing is said of a whole list: the tab that just took it is the
        // answer. A short one keeps its warning on the tooltip, because that
        // tab cannot tell that it is short.
        if (sent.partial) {
          state.recap = sent.note;
          render();
        }
      }
    );
  }

  // sendToBan hands the rows over, reading them first if they are not
  // already in hand. How many clicks that takes depends on how long the
  // reading is, which is the only thing that decides it.
  function sendToBan() {
    if (state.armed) {
      state.unused = false;
      handOff(Promise.resolve(state.armed));
      return;
    }
    if (SCOPES[state.scope].here) {
      // One page is a DOM read and one rates fetch, comfortably inside
      // the few seconds a click stays live. The tab opens now and the
      // rows are a moment behind it.
      handOff(read());
      return;
    }
    // The whole list is not: thirteen pages already outlives the click
    // and a hundred takes minutes. Opening the tab first would mean
    // watching an empty page while the count ticks along in the tab
    // behind it, so it is read first and handed over by a second click.
    read().then(function (done) {
      if (!done) {
        return;
      }
      // Send asked, so the button keeps asking for its second click.
      arm(done, true);
    });
  }

  // arm keeps the rows a read produced. Where they can be sent, a Send
  // read's pulse starts at once and its rows wait for the second click; a
  // CSV read used its rows as it wrote them, and its pulse waits for the
  // cursor, since the file was what was asked for.
  function arm(done, calling) {
    state.armed = done;
    if (sendable()) {
      state.calledBy = calling ? "send" : "";
      state.unused = calling;
    }
    state.recap = done.note;
    render();
  }

  // disarm is for whenever the rows in hand stop describing what is on
  // offer: the table changed underneath them, they were asked for at a
  // scope nobody is asking for any more, or a tab took them. What was
  // said of them goes too, and the heading gets its word back.
  function disarm() {
    state.armed = null;
    state.unused = false;
    state.calledBy = "";
    state.mark = "";
    state.recap = "";
    state.shown = tableState();
    render();
  }

  // stopReading abandons whatever is running and puts the panel back as
  // it was.
  //
  // The rows go with it. A read that was stopped part way is not a
  // shorter export - offering one would be offering a fraction of a
  // collection as though it were the collection, which is the thing this
  // whole file is most careful about.
  function stopReading() {
    state.generation++;
    state.busy = false;
    state.progress = "";
    disarm();
  }

  // tableState is what the table looks like, for shown. Not the row count
  // alone: filtering to a different twenty offers, or sorting the same
  // twenty, leaves the count where it was while making every row in hand
  // describe something else. The first and last article ids move whenever
  // the rows do, and cost nothing to read.
  function tableState() {
    var rows = document.querySelectorAll(MKM.ROW);
    if (rows.length === 0) {
      return "0";
    }
    return rows.length + ":" + rows[0].id + ":" + rows[rows.length - 1].id;
  }

  function button(className, text) {
    var made = document.createElement("button");
    made.type = "button";
    made.className = className;
    made.textContent = text;
    state.ui.actions.appendChild(made);
    return made;
  }

  function build() {
    var ui = state.ui;
    var panel = ui.root;
    button("ban-send", SEND);
    button("ban-save", SAVE);

    // The heading is the scope control. Changing what will be taken makes
    // whatever the last export said about the other scope stale, so the
    // note goes with it. Signed out, there is nowhere to move between, so
    // the heading is not a control at all; it says why on its hover.
    if (!state.locked) {
      ui.jump(function () {
        // Not while a read is running: this line is showing the count, and
        // switching scope would write over it and abandon a read that was
        // asked for under the other one.
        if (state.busy) {
          return;
        }
        state.scope = (state.scope + 1) % SCOPES.length;
        // Rows read for the other scope are not the rows now being asked
        // for, and the note about them is stale too.
        disarm();
      });
    }
    panel.querySelector(".ban-send").addEventListener("click", sendToBan);
    // Rows a CSV read left in hand start pulsing when the cursor reaches the
    // button, and keep going after it leaves.
    panel.querySelector(".ban-send").addEventListener("mouseenter", function () {
      if (ready() && !state.calledBy) {
        state.calledBy = "hover";
        render();
      }
    });
    panel.querySelector(".ban-save").addEventListener("click", exportOffers);
    // A game BAN does not price gets the panel, the read and the file all
    // the same. What it does not get is the send button: there is no
    // deployment to open, and a button that says so is a button explaining
    // itself for ever in a panel three words wide. The file button takes
    // the row and says what it does instead.
    if (!sendable()) {
      panel.querySelector(".ban-send").hidden = true;
      panel.querySelector(".ban-save").textContent = SAVE_ALONE;
    }
    return panel;
  }

  function install() {
    if (document.getElementById(PANEL_ID)) {
      return;
    }

    // Asked before the panel is drawn, since it decides what the panel
    // opens on: a signed-out visitor is shown page one and a page with no
    // rows after it, so the whole list is not something to offer them.
    state = fresh(MKM.panel(), MKM.loggedOut(document));
    var panel = build();
    panel.classList.toggle("ban-locked", state.locked);
    document.body.appendChild(panel);
    state.shown = tableState();
    render();

    // Escape stops a read and puts the panel back.
    //
    // On the document, because the panel holds no focus worth speaking of
    // - it is a box in the corner of somebody else's page, and the key has
    // to work wherever that page has left the cursor.
    //
    // It does nothing unless there is something of ours to stop, so
    // Cardmarket's own use of the key is untouched the rest of the time.
    // It does not preventDefault even then: closing a dialog of theirs and
    // stopping a read of ours are not in conflict.
    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape") {
        return;
      }
      var sending = MKM.cancelSend();
      if (!state.busy && !state.armed && !sending) {
        return;
      }
      stopReading();
    });

    // A pulse the cursor started stops when the page loses the reader's
    // attention: another tab, another window.
    function unfocused() {
      if (state.calledBy === "hover") {
        state.calledBy = "";
        render();
      }
    }
    window.addEventListener("blur", unfocused);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        unfocused();
      }
    });

    // The page fills its table after load and refills it on every filter, so
    // the count follows the table rather than the moment this ran.
    //
    // Only a changed table counts as a change. Exporting appends an anchor
    // to the document and takes it away again, which is a mutation like any
    // other, and reacting to every one would clear the mark saying what the
    // export had just done a third of a second after it appeared.
    var pending = null;
    var observer = new MutationObserver(function () {
      if (pending !== null) {
        return;
      }
      pending = setTimeout(function () {
        pending = null;
        // Not while the walk is running. The pages being read are parsed
        // documents of their own and never touch this one, but Cardmarket
        // keeps working on its own table, and reacting to that would wipe
        // the count saying how far along the export is.
        if (state.busy) {
          return;
        }
        if (tableState() === state.shown) {
          return;
        }
        // The table itself moved, so rows read from it no longer describe
        // what is on offer, and what the last export said of it no longer
        // holds either.
        disarm();
      }, 300);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", install);
  } else {
    install();
  }
})(globalThis.MKM);
