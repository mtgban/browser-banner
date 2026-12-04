// An order's line in the history, and the history CSV (SPECIFICATIONS.md,
// section 5), read off the order list alone.

globalThis.MVPB = globalThis.MVPB || {};

(function (MVPB, BAN) {
  "use strict";

  // orderRow reads a listed order into its line, or null where its number,
  // date, status or amounts do not read.
  MVPB.orderRow = function (entry) {
    var date = MVPB.listDate(entry.Date);
    var total = MVPB.listCents(entry.Total);
    var paid = MVPB.listCents(entry.TotalPaid);
    var due = MVPB.listCents(entry.TotalDue);
    var status = typeof entry.Status === "string" ? entry.Status.trim() : "";
    if (!/^[A-Z0-9]+$/.test(entry.Id) || !date || !status || total === null || paid === null || due === null) {
      return null;
    }
    return {
      number: entry.Id,
      date: date,
      status: status,
      item: typeof entry.MainItem === "string" ? entry.MainItem.trim() : "",
      total: total,
      paid: paid,
      due: due,
    };
  };

  // [header, field of a line]
  var COLUMNS = [
    ["Order Number", function (r) { return r.number; }],
    ["Order Date", function (r) { return BAN.ymd(r.date); }],
    ["Status", function (r) { return r.status; }],
    ["Main Item", function (r) { return BAN.csvText(r.item); }],
    ["Total", function (r) { return BAN.decimal(r.total); }],
    ["Paid", function (r) { return BAN.decimal(r.paid); }],
    ["Due", function (r) { return BAN.decimal(r.due); }],
  ];

  // historyCSV writes the lines in the order given.
  MVPB.historyCSV = function (rows) {
    var lines = [COLUMNS.map(function (c) { return c[0]; })];
    rows.forEach(function (r) {
      lines.push(COLUMNS.map(function (c) { return c[1](r); }));
    });
    return BAN.csv(lines, "\n");
  };
})(globalThis.MVPB, globalThis.BAN);
