// Asks ManaPool's buyer API for the visitor's own orders (SPECIFICATIONS.md,
// section 2): the requests a token would make, made with the session the
// page already has, one at a time and slowly.

globalThis.MPB = globalThis.MPB || {};

(function (MPB, BAN) {
  "use strict";

  // PACE is the pause before each request after the first.
  MPB.PACE = 1200;
  // LIMIT is the most orders the API answers with at once.
  MPB.LIMIT = 100;

  var net = BAN.net("ManaPool");
  MPB.SIGNED_OUT = "Sign in to ManaPool to read your orders";
  MPB.after = net.after;

  var ORDERS = "/api/v1/buyer/orders";

  // getJSON reads one answer of the API. A 401 is a visitor ManaPool has
  // not signed in, said as what to do.
  MPB.getJSON = function (path) {
    return fetch(path, {
      credentials: "same-origin",
      signal: net.deadline(),
      headers: { Accept: "application/json" },
    })
      .then(function (response) {
        if (response.status === 401) {
          throw new Error(MPB.SIGNED_OUT);
        }
        return net.check(response);
      })
      .then(function (response) {
        return response.json();
      })
      .catch(net.timedOut);
  };

  // getPage reads the data the page at path loads, by read(text), which
  // answers "signed out" for a body that sends the visitor to sign in.
  MPB.getPage = function (path, read) {
    return fetch(path + "/__data.json", {
      credentials: "same-origin",
      signal: net.deadline(),
    })
      .then(function (response) {
        if (response.status === 401) {
          throw new Error(MPB.SIGNED_OUT);
        }
        return net.check(response);
      })
      .then(function (response) {
        return response.text();
      })
      .then(function (text) {
        var got = read(text);
        if (got === "signed out") {
          throw new Error(MPB.SIGNED_OUT);
        }
        return got;
      })
      .catch(net.timedOut);
  };

  // getCharges reads one order's fees and refunds from the data its page
  // loads (MPB.chargesOf), by the order's id: null when that data does not
  // read whole.
  MPB.getCharges = function (id) {
    return MPB.getPage("/settings/orders/" + id, MPB.chargesOf);
  };

  // listOrders answers with every order placed at or after since, an ISO
  // time or "" for all of them, oldest first as the API gives them: one
  // request per LIMIT orders, PACE apart, until one comes back empty, since
  // the API states no count and may answer with fewer than it was asked for.
  // An order listed twice is a list that moved, or an offset not followed,
  // and refuses the walk. going(n) is told before request n and answers
  // false to stop, which ends the walk with null.
  MPB.listOrders = function (since, going) {
    var orders = [];
    var seen = {};

    function page(n) {
      if (!going(n)) {
        return Promise.resolve(null);
      }
      var query = "?limit=" + MPB.LIMIT + "&offset=" + orders.length + (since ? "&since=" + encodeURIComponent(since) : "");
      return MPB.getJSON(ORDERS + query).then(function (body) {
        var got = body && Array.isArray(body.orders) ? body.orders : null;
        if (!got) {
          throw new Error("ManaPool answered with no orders list");
        }
        if (!got.length) {
          return orders;
        }
        got.forEach(function (o) {
          var id = o && o.id;
          if (id && seen[id]) {
            throw new Error("ManaPool's list of orders moved while it was read; try again");
          }
          seen[id] = true;
        });
        orders = orders.concat(got);
        return net.after(MPB.PACE).then(function () {
          return page(n + 1);
        });
      });
    }

    return page(1);
  };
})(globalThis.MPB, globalThis.BAN);
