// Reads Star City Games' Sell Your Cards (SPECIFICATIONS.md, section 6): the
// seller's requests and each request's own answer, from the JSON API its
// pages are drawn from.

globalThis.SCGB = globalThis.SCGB || {};

(function (SCGB, BAN) {
  "use strict";

  var net = BAN.net("Star City Games");
  SCGB.SIGNED_OUT = "Sign in to Star City Games to read your requests";
  SCGB.NO_REQUESTS = "Star City Games answered with no list of requests";
  SCGB.NO_REQUEST = "Star City Games answered with no request";

  // getJSON reads one answer of the API with the page's own session. A 401
  // is a visitor not signed in, said as what to do.
  function getJSON(path) {
    return fetch(path, {
      credentials: "same-origin",
      signal: net.deadline(),
      headers: { Accept: "application/json" },
    })
      .then(function (response) {
        if (response.status === 401) {
          throw new Error(SCGB.SIGNED_OUT);
        }
        return net.check(response);
      })
      .then(function (response) {
        return response.json();
      })
      .catch(net.timedOut);
  }

  // listRequests answers with every request the seller has placed, newest
  // first, as the API gives them in one answer.
  SCGB.listRequests = function () {
    return getJSON("/api/user/requests").then(function (body) {
      if (!Array.isArray(body)) {
        throw new Error(SCGB.NO_REQUESTS);
      }
      return body;
    });
  };

  // getRequest answers with one request, by its number.
  SCGB.getRequest = function (id) {
    return getJSON("/api/user/request/" + id).then(function (body) {
      var data = body && body.error === false ? body.data : null;
      if (!data || String(data.id) !== String(id)) {
        throw new Error(SCGB.NO_REQUEST);
      }
      return data;
    });
  };

  // "27.4500", "262.000" or "21.41": dollars and two to four decimals, those
  // past the cents zero.
  var AMOUNT = /^(\d+)\.(\d{2})(0{0,2})$/;

  // sellCents reads an amount as the API writes it, or null for any other
  // shape.
  SCGB.sellCents = function (text) {
    var m = typeof text === "string" ? AMOUNT.exec(text) : null;
    return m ? Number(m[1]) * 100 + Number(m[2]) : null;
  };

  // sellDate reads "11/15/2026", month first, as {year, month, day}, or null.
  SCGB.sellDate = function (text) {
    var m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(typeof text === "string" ? text : "");
    if (!m) {
      return null;
    }
    var date = { year: Number(m[3]), month: Number(m[1]), day: Number(m[2]) };
    return date.month >= 1 && date.month <= 12 && date.day >= 1 && date.day <= BAN.daysIn(date.year, date.month) ? date : null;
  };
})(globalThis.SCGB, globalThis.BAN);
