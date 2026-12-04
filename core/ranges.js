// The range picker of a history read by range, and the name its file is
// saved under. Each store keeps its own ranges and their labels.

globalThis.BAN = globalThis.BAN || {};

(function (BAN) {
  "use strict";

  // ymd writes a calendar date, {year, month, day}, as 2026-02-25.
  BAN.ymd = function (date) {
    return date.year + "-" + String(date.month).padStart(2, "0") + "-" + String(date.day).padStart(2, "0");
  };

  // rangePicker builds the range select from [value, label] pairs, in the
  // order given, with value chosen.
  BAN.rangePicker = function (choices, value) {
    var select = document.createElement("select");
    select.className = "ban-year";
    select.setAttribute("aria-label", "Range");
    for (var i = 0; i < choices.length; i++) {
      var option = document.createElement("option");
      option.value = choices[i][0];
      option.textContent = choices[i][1];
      select.appendChild(option);
    }
    select.value = value;
    return select;
  };

  // rangeSelect builds a history's range picker: the last days of each of
  // recent, every year, then each year from this one back to firstYear,
  // this year chosen.
  BAN.rangeSelect = function (recent, firstYear) {
    var now = new Date().getFullYear();
    var choices = recent.map(function (days) {
      return ["days:" + days, days + " days"];
    });
    choices.push(["all", "All years"]);
    for (var y = now; y >= firstYear; y--) {
      choices.push([String(y), String(y)]);
    }
    return BAN.rangePicker(choices, String(now));
  };

  // rangeOf is a picker's choice, { year, days }: a year, or both null for
  // every year, or a number of recent days.
  BAN.rangeOf = function (picker) {
    var days = /^days:(\d+)$/.exec(picker.value);
    if (days) {
      return { year: null, days: Number(days[1]) };
    }
    return { year: picker.value === "all" ? null : Number(picker.value), days: null };
  };

  function day(date) {
    return date.year * 10000 + date.month * 100 + date.day;
  }

  // before says whether a date, { year, month, day }, is older than range:
  // before since, the first of its recent days, or before its year.
  BAN.before = function (date, range, since) {
    return range.days ? day(date) < day(since) : range.year !== null && date.year < range.year;
  };

  // inRange says whether a date is in range: since or after, for recent
  // days; in its year; or any, for every year.
  BAN.inRange = function (date, range, since) {
    if (range.days) {
      return day(date) >= day(since);
    }
    return range.year === null || date.year === range.year;
  };

  // rangeFile names the file of a range, {year, days}: stem-2026.csv for a
  // year, stem-all.csv for every year (year and days both null), and
  // stem-last-30-days-<today>.csv for recent days, dated since the same
  // range holds other orders tomorrow.
  BAN.rangeFile = function (stem, range, today) {
    if (range.days) {
      return stem + "-last-" + range.days + "-days-" + BAN.ymd(today) + ".csv";
    }
    return stem + "-" + (range.year === null ? "all" : range.year) + ".csv";
  };
})(globalThis.BAN);
