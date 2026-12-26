// Hands a store's rows to mtgban's uploader.
//
// The upload needs mtgban's session, whose cookie is not sent on a request
// made from a store's page. So nothing is posted from here: mtgban serves
// /upload/handoff, which opens as an ordinary navigation, says when it is
// listening, takes the rows from the window that opened it, and uploads
// them itself. A store whose pages cannot be heard from the window they
// open sends the rows in the link instead (linkURL).
//
// A factory and nothing else: each store makes its own sender, with the
// games it may send and its own words, and binds it onto its own global.

globalThis.BAN = globalThis.BAN || {};

(function (BAN) {
  "use strict";

  // What the two halves of the handoff say to each other.
  var READY = "mtgban-handoff-ready";
  var ROWS = "mtgban-handoff-rows";

  var NO_GAME = "BAN does not take this game";

  // Each game is served by its own deployment. Magic is the default one and
  // answers at the bare domain: magic.mtgban.com redirects there, which
  // changes the origin on the way, so it is named as it ends up.
  //
  // All nine BAN prices are here. What a store can send is the overlap of
  // this list and the games it reads, which the store decides.
  var HOSTS = {
    magic: "mtgban.com",
    pokemon: "pokemon.mtgban.com",
    yugioh: "yugioh.mtgban.com",
    lorcana: "lorcana.mtgban.com",
    onepiece: "onepiece.mtgban.com",
    fleshandblood: "fleshandblood.mtgban.com",
    riftbound: "riftbound.mtgban.com",
    gundam: "gundam.mtgban.com",
    palworld: "palworld.mtgban.com",
  };

  // GAMES is every game BAN prices.
  BAN.GAMES = Object.keys(HOSTS);

  // isBanHost says whether an origin is one of mtgban's deployments, its
  // host, port and all, one HOSTS names. The window that answers may have
  // been redirected to another of them, so what pins the conversation to it
  // is the source check beside this one. Any other name under mtgban.com is
  // refused: a deployment that serves no game has no business taking the
  // rows.
  BAN.isBanHost = function (origin) {
    var parsed;
    try {
      parsed = new URL(origin);
    } catch (err) {
      return false;
    }
    return (
      parsed.protocol === "https:" &&
      BAN.GAMES.some(function (game) {
        return HOSTS[game] === parsed.host;
      })
    );
  };

  // handoff makes one store's sender. options.games is the games the store
  // may send; options.words is what its done hears: blocked, closed (the tab
  // went before it took the rows) and replaced (a later send took over).
  BAN.handoff = function (options) {
    var games = options.games;
    var words = options.words;

    // The handoff still waiting to hear from its tab: {listener, onFocus,
    // opened, finish, drop}. The page it opens has no deadline, so one at a
    // time is what keeps a tab that never answers from leaving its listener
    // behind for the life of the page.
    var awaiting = null;

    function handoffURL(game) {
      return games.indexOf(game) >= 0 && HOSTS[game] ? "https://" + HOSTS[game] + "/upload/handoff" : "";
    }

    // stopWaiting takes the waiting handoff's listeners down and answers
    // with it.
    function stopWaiting() {
      var was = awaiting;
      awaiting = null;
      window.removeEventListener("message", was.listener);
      window.removeEventListener("focus", was.onFocus);
      return was;
    }

    // handOff opens the game's handoff page and gives it the rows, {csv,
    // rows}, once the page says it is listening and the rows are in hand.
    // It must be called from a click, or within the few seconds a browser
    // lets one open a tab: window.open needs the click. The rows may already be in hand or
    // be a promise of them, so a read can run after the click; a promise of
    // null is nothing to send after all, and the tab is closed.
    //
    // done(said) is called once: "" when the rows have gone, null when
    // there was nothing to send, one of the store's words, or what a read
    // that failed said. A send that cancel withdraws never calls it.
    function handOff(game, rows, done) {
      if (awaiting) {
        var replaced = awaiting;
        if (!replaced.opened.closed) {
          replaced.opened.close();
        }
        replaced.finish(words.replaced);
      }
      var url = handoffURL(game);
      var opened = url ? window.open(url, "_blank") : null;
      if (!opened) {
        // The read behind the rows may still fail, with nobody to hear it.
        if (rows && typeof rows.then === "function") {
          rows.then(null, function () {});
        }
        done(url ? words.blocked : NO_GAME);
        return;
      }

      var listening = "";
      var collected = null;
      var finished = false;
      var mine = null;

      function finish(said) {
        if (finished) {
          return;
        }
        finished = true;
        if (awaiting === mine) {
          stopWaiting();
        }
        done(said);
      }

      function give() {
        if (!listening || !collected) {
          return;
        }
        if (opened.closed) {
          finish(words.closed);
          return;
        }
        // Answered to the origin that spoke, which is where the page ended
        // up. source names the page the rows were read from, so the results
        // can say where they came from.
        opened.postMessage({ type: ROWS, csv: collected.csv, rows: collected.rows, source: location.href }, listening);
        finish("");
      }

      function onMessage(event) {
        if (
          event.source !== opened ||
          !BAN.isBanHost(event.origin) ||
          !event.data ||
          event.data.type !== READY
        ) {
          return;
        }
        window.removeEventListener("message", onMessage);
        listening = event.origin;
        give();
      }

      // A tab closed before it took the rows never will. Coming back to
      // this page is when that can be seen, with no timer: it is where the
      // person is.
      function onFocus() {
        if (opened.closed) {
          finish(words.closed);
        }
      }

      // A read that failed has nothing to hand over either, and the tab
      // goes, as for a read that found nothing.
      function fail(err) {
        if (finished) {
          return;
        }
        finish(err && err.message ? err.message : String(err));
        opened.close();
      }

      function take(got) {
        if (finished) {
          return;
        }
        if (!got) {
          // Nothing to hand over after all. The tab was opened on the
          // promise of rows, so it goes again rather than waiting for good.
          finish(null);
          opened.close();
          return;
        }
        collected = got;
        give();
      }

      function drop() {
        finished = true;
      }

      mine = { listener: onMessage, onFocus: onFocus, opened: opened, finish: finish, drop: drop };
      awaiting = mine;
      window.addEventListener("message", onMessage);
      window.addEventListener("focus", onFocus);

      // Rows in hand are taken at once, so a page that is already listening
      // gets them in the same turn.
      if (rows && typeof rows.then === "function") {
        rows.then(take, fail);
      } else {
        take(rows);
      }
    }

    // cancel withdraws the send still waiting: its tab closes and its rows
    // go nowhere, even if a read of them is still to finish. It answers
    // whether there was one.
    function cancel() {
      if (!awaiting) {
        return false;
      }
      var was = stopWaiting();
      was.drop();
      if (!was.opened.closed) {
        was.opened.close();
      }
      return true;
    }

    // linkURL is the game's handoff page with the rows in its fragment, for a
    // store whose Cross-Origin-Opener-Policy cuts its pages off from the
    // windows they open. mtgban's page takes them when the referrer is the
    // store's, so the link must send one. "" for a game the store may not
    // send.
    function linkURL(game, got) {
      var page = handoffURL(game);
      if (!page) {
        return "";
      }
      var here = location.href;
      var list = { csv: got.csv, rows: got.rows, source: here };
      return page + "#" + ROWS + "=" + encodeURIComponent(JSON.stringify(list));
    }

    return { handOff: handOff, cancel: cancel, handoffURL: handoffURL, linkURL: linkURL };
  };
})(globalThis.BAN);
