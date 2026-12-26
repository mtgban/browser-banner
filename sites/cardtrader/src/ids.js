// Ids for the lines of an order or of the inventory, from CardTrader's API
// (SPECIFICATIONS.md, section 6): a blueprint's Scryfall id, or its
// TCGplayer product id where it has none. The API wants the account's own
// token, which its API page shows the signed-in visitor, and lists an
// expansion's blueprints at a time.
//
// Loading is its own click, the largest order's first taking some 20
// seconds; the token and the ids found are kept in localStorage, the ids
// only for the blueprints asked for: an expansion's export runs to
// megabytes.

globalThis.CTB = globalThis.CTB || {};

(function (CTB, BAN) {
  "use strict";

  var net = BAN.net("CardTrader", { slowDown: true });

  CTB.API_ROOT = "https://api.cardtrader.com/api/v2";
  CTB.API = CTB.API_ROOT + "/blueprints/export?expansion_id=";

  // API_AT_ONCE is how many exports run together, each started API_GAP after
  // the one before. An export is two requests, the browser's preflight for
  // the token's header and the export itself, so this keeps under the 200
  // requests per 10 seconds the API's documentation allows. A 429 stops the
  // load, and on a preflight the browser says only "Failed to fetch".
  CTB.API_AT_ONCE = 4;
  CTB.API_GAP = 150;
  CTB.TOKEN_KEY = "banner-cardtrader-token";
  CTB.IDS_KEY = "banner-cardtrader-ids";
  CTB.NO_TOKEN = "CardTrader's API page shows no token";
  CTB.REFUSED = "CardTrader's API refused the token";
  CTB.NOT_LIST = "CardTrader's API did not answer with a list";

  // LOAD and REFRESH are what the button that loads ids says: REFRESH once
  // every id the lines shown want is kept, a click then asking for all again.
  CTB.LOAD = "Load ids";
  CTB.REFRESH = "Refresh ids";

  // PROFILE is a profile's path, its account's name in it.
  var PROFILE = /^(?:\/[a-z]{2}-[A-Z]{2})?\/users\/([^/?#]+)\/?$/;

  function load(key, fallback) {
    try {
      var got = JSON.parse(localStorage.getItem(key));
      return got === null ? fallback : got;
    } catch (err) {
      return fallback;
    }
  }

  function keep(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      return;
    }
  }

  // menuLinks are the links of the account menu, on the page and on a
  // phone. Its Log out, /users/sign_out, is a link sent with data-method.
  CTB.menuLinks = function (doc) {
    return doc.querySelectorAll(".dropdown-menu a[href]:not([data-method]), .mobile-side-menu__item a[href]:not([data-method])");
  };

  // account is the name of the account doc is shown to, the profile its
  // menu links to, or "" where the menu links to none or to more than one.
  CTB.account = function (doc) {
    var names = [];
    [].forEach.call(CTB.menuLinks(doc), function (a) {
      var found = PROFILE.exec(a.getAttribute("href"));
      if (found && names.indexOf(found[1]) < 0) {
        names.push(found[1]);
      }
    });
    return names.length === 1 ? names[0] : "";
  };

  // token answers with the account's API token: the one kept, where it was
  // kept for the account this page is shown to, or else the one its API
  // page shows; fresh says the kept one was refused. A token is kept with
  // its account's name, and not at all where no page names one.
  CTB.token = function (locale, fresh) {
    var account = CTB.account(document);
    var kept = fresh ? null : load(CTB.TOKEN_KEY, null);
    if (account && kept && kept.account === account && typeof kept.token === "string" && kept.token) {
      return Promise.resolve(kept.token);
    }
    return net.fetchPage(locale + "/docs/api/full/reference").then(function (doc) {
      var field = doc.querySelector("textarea#token");
      var token = field ? field.value.trim() : "";
      if (!token) {
        throw new Error(CTB.NO_TOKEN);
      }
      // The API page is the session's own, so a name on it outranks this
      // page's, which another tab may have signed out of since.
      var owner = CTB.account(doc) || account;
      if (owner) {
        keep(CTB.TOKEN_KEY, { account: owner, token: token });
      }
      return token;
    });
  };

  // fromAPI asks the API for url with token, waiting ms at most; a 401 is
  // REFUSED, which the caller answers by reading the token again. All that
  // is asked of the API are lists, so any other answer fails.
  function fromAPI(url, token, ms) {
    return fetch(url, {
      signal: net.deadline(ms),
      headers: { Authorization: "Bearer " + token },
    })
      .then(function (response) {
        if (response.status === 401) {
          throw new Error(CTB.REFUSED);
        }
        return CTB.json(net.check(response), CTB.NOT_LIST);
      })
      .then(function (list) {
        if (!Array.isArray(list)) {
          throw new Error(CTB.NOT_LIST);
        }
        return list;
      })
      .catch(net.timedOut);
  }

  function exported(expansion, token) {
    return fromAPI(CTB.API + expansion, token);
  }

  // askAPI answers with path of the API, asked with the token kept, and
  // again with the token read afresh where the API refuses that one.
  CTB.askAPI = function (locale, path, ms) {
    return CTB.token(locale, false).then(function (used) {
      return fromAPI(CTB.API_ROOT + path, used, ms).catch(function (err) {
        if (err.message !== CTB.REFUSED) {
          throw err;
        }
        return CTB.token(locale, true).then(function (token) {
          if (token === used) {
            throw err;
          }
          return fromAPI(CTB.API_ROOT + path, token, ms);
        });
      });
    });
  };

  // kept is every id found so far, by blueprint: its Scryfall id, else its
  // TCGplayer product id, or "" for a blueprint with neither.
  function kept() {
    var ids = load(CTB.IDS_KEY, {});
    return ids && typeof ids === "object" ? ids : {};
  }

  // idOf is what a blueprint of the API's export is sent as.
  function idOf(b) {
    if (typeof b.scryfall_id === "string" && b.scryfall_id) {
      return b.scryfall_id;
    }
    return typeof b.tcg_player_id === "number" ? String(b.tcg_player_id) : "";
  }

  // keptIds sets each line's id from what is kept, and answers with how
  // many lines have none kept yet and how many have none at CardTrader.
  CTB.keptIds = function (lines) {
    var ids = kept();
    var counts = { unloaded: 0, none: 0 };
    lines.forEach(function (l) {
      l.id = ids[l.blueprint] || "";
      if (!(l.blueprint in ids)) {
        counts.unloaded++;
      } else if (!l.id) {
        counts.none++;
      }
    });
    return counts;
  };

  // loadIds asks the API for the expansions of the lines whose blueprints
  // are not kept, or of every line where all are, API_AT_ONCE at a time, and
  // keeps what it finds. step(done, of) hears each expansion asked; alive() says
  // the run still wants them. It answers with { asked, of, why }: the
  // expansions answered of those wanted, and "" or what stopped it.
  CTB.loadIds = function (lines, locale, step, alive) {
    var ids = kept();
    var missing = lines.filter(function (l) {
      return l.blueprint && l.expansion && !(l.blueprint in ids);
    });
    var wanted = Object.create(null);
    (missing.length ? missing : lines).forEach(function (l) {
      if (l.blueprint && l.expansion) {
        (wanted[l.expansion] = wanted[l.expansion] || []).push(String(l.blueprint));
      }
    });
    var expansions = Object.keys(wanted);
    var token = "";
    var fresh = null;
    var failed = null;
    var next = 0;
    var done = 0;
    var startAt = 0;

    // turn waits until API_GAP has passed since the last export started.
    function turn() {
      var now = Date.now();
      var at = Math.max(now, startAt);
      startAt = at + CTB.API_GAP;
      return CTB.after(at - now);
    }

    function store(expansion, blueprints) {
      var found = Object.create(null);
      blueprints.forEach(function (b) {
        found[b.id] = idOf(b);
      });
      wanted[expansion].forEach(function (id) {
        ids[id] = found[id] || "";
      });
      keep(CTB.IDS_KEY, ids);
    }

    // one asks for an expansion with the token now in use, reading the
    // token again, once for the whole load, where the API refuses it.
    function one(expansion) {
      return Promise.resolve(token).then(function (used) {
        return exported(expansion, used).then(function (blueprints) {
          store(expansion, blueprints);
        }, function (err) {
          if (err.message !== CTB.REFUSED) {
            throw err;
          }
          if (!fresh) {
            fresh = CTB.token(locale, true);
            token = fresh;
          }
          return fresh.then(function (t) {
            if (t === used) {
              throw err;
            }
            token = t;
            return one(expansion);
          });
        });
      });
    }

    // worker asks for the expansions left, one after another, while the
    // run wants them and no worker has failed; failed keeps the first error.
    function worker() {
      if (next === expansions.length || failed || !alive()) {
        return Promise.resolve();
      }
      var expansion = expansions[next++];
      return turn().then(function () {
        return one(expansion);
      }).then(function () {
        done++;
        step(done, expansions.length);
        return worker();
      }, function (err) {
        failed = failed || err;
      });
    }

    function ask() {
      var workers = [];
      for (var i = 0; i < Math.min(CTB.API_AT_ONCE, expansions.length); i++) {
        workers.push(worker());
      }
      // Every worker settles before the load answers, so what the others
      // were already asking for is kept with the rest.
      return Promise.all(workers).then(function () {
        if (failed) {
          throw failed;
        }
        return done;
      });
    }

    return CTB.token(locale, false)
      .then(function (t) {
        token = t;
        return ask();
      })
      .then(function (asked) {
        return { asked: asked, of: expansions.length, why: "" };
      }, function (err) {
        return { asked: done, of: expansions.length, why: err && err.message ? err.message : String(err) };
      });
  };
})(globalThis.CTB, globalThis.BAN);
