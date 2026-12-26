// The panel a purchase, a sale and the cart share (SPECIFICATIONS.md,
// sections 3, 4 and 6): Send to BAN and CSV for a list of cards, read from
// the page on each click.

globalThis.MMCB = globalThis.MMCB || {};

(function (MMCB) {
  "use strict";

  var plural = MMCB.plural;
  var saying = MMCB.saying;

  function cards(r) {
    return r.lines.reduce(function (n, l) {
      return n + l.quantity;
    }, 0);
  }

  // left says what was left out, and what a kept line lacks, and why.
  MMCB.left = function (r) {
    var out = [];
    if (r.left.missing) {
      out.push(plural(r.left.missing, "copy", "copies") + " the store found missing");
    }
    if (r.left.refused) {
      out.push(plural(r.left.refused, "copy", "copies") + " the store did not take");
    }
    if (r.left.unreadable) {
      out.push(plural(r.left.unreadable, "unreadable line", "unreadable lines"));
    }
    return (out.length ? "; left out: " + out.join(", ") : "") +
      (r.pending ? "; " + plural(r.pending, "copy", "copies") + " not yet graded, at the offer with no condition" : "") +
      (r.unpriced ? "; " + plural(r.unpriced, "line", "lines") + " without a price, the coupon not known for each" : "") +
      (r.cut ? "; " + plural(r.cut, "line", "lines") + " whose name or set the page cut short" : "") +
      (r.why ? "; check the lines against the page: " + r.why : "");
  };

  // listPanel makes the panel, given o: read(), answering what
  // MMCB.orderLines does or throwing what stops it; file(r), the CSV's
  // name; what, "purchase", "sale" or "cart"; none, said where no line is
  // kept; and hint. It answers with the panel and what cancels its work.
  MMCB.listPanel = function (o) {
    var panel = MMCB.panel();
    var run = null;
    var waiting = false;

    // got reads the list, or answers null having said why there is nothing
    // to act on.
    function got() {
      var r;
      try {
        r = o.read();
      } catch (err) {
        panel.fail(saying(err));
        return null;
      }
      if (!r.lines.length) {
        panel.fail(o.none + MMCB.left(r));
        return null;
      }
      return r;
    }

    function save() {
      run = null;
      waiting = false;
      panel.clear();
      var r = got();
      if (!r) {
        return;
      }
      var name = o.file(r);
      MMCB.download(MMCB.cardsCSV(r.lines), name);
      panel.word(plural(cards(r), "card", "cards"));
      panel.mark("done");
      panel.recap("Saved " + name + MMCB.left(r));
    }

    // send opens mtgban's tab on the click and gives it the lines; another
    // send takes over from one still waiting. A list that does not read
    // opens no tab.
    function send() {
      panel.clear();
      run = null;
      waiting = false;
      var r = got();
      if (!r) {
        return;
      }
      var token = {};
      run = token;
      panel.recap("Waiting for mtgban's upload page to take the " + o.what);
      waiting = true;
      MMCB.handOff({ csv: MMCB.cardsCSV(r.lines), rows: r.lines.length }, function (said) {
        if (run !== token) {
          return;
        }
        run = null;
        waiting = false;
        if (said === MMCB.REPLACED || said === null) {
          return;
        }
        if (said) {
          panel.fail(said);
          return;
        }
        panel.word(plural(cards(r), "card", "cards"));
        panel.mark("done");
        panel.recap("Sent " + plural(cards(r), "card", "cards") + " to BAN" + MMCB.left(r));
      });
    }

    panel.actions.appendChild(MMCB.control("ban-go ban-send", "Send to BAN", send));
    panel.actions.appendChild(MMCB.control("ban-go ban-csv", "CSV", save));
    panel.hint(o.hint);

    return {
      panel: panel,
      cancel: function () {
        MMCB.cancelSend();
        run = null;
        if (waiting) {
          waiting = false;
          panel.clear();
        }
      },
    };
  };
})(globalThis.MMCB);
