// The fixture cutter each store's scripts/cut-fixtures.mjs drives, locally
// only: a saved page made safe to parse, the store's scripts/cut.js run on
// it, and what it cuts written into the store's tests/fixtures/. A saved
// page never goes in the repository.

import { Window } from "happy-dom";
import { readFileSync, writeFileSync } from "fs";

const sites = new URL("../sites/", import.meta.url);

// safe is a saved page's text with nothing left that could reach out: no
// script, style, frame or stylesheet, no src or url(), and every picture
// what img(tag) keeps of it, or a bare <img>.
export function safe(html, img) {
  return html
    .replace(/<(script|svg|style|noscript|iframe)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<link\b[^>]*>/gi, "")
    .replace(/<img\b[^>]*>/gi, (tag) => (img ? img(tag) : "<img>"))
    .replace(/\ssrc="[^"]*"/gi, "")
    .replace(/url\([^)]*\)/gi, "");
}

// cutter answers, for sites/<site>:
//
//   cut                its scripts/cut.js, which sets globalThis.CUT; its
//                      img(tag), if any, says what a picture keeps
//   page(path)         a saved page, made safe and parsed
//   write(name, text)  text into its tests/fixtures/
//
// The window has no address and loads nothing.
export function cutter(site) {
  const window = new Window({
    settings: { disableJavaScriptFileLoading: true, disableCSSFileLoading: true, disableIframePageLoading: true },
  });
  window.eval(readFileSync(new URL(site + "/scripts/cut.js", sites), "utf8"));
  const cut = window.CUT;
  return {
    cut,
    page: (path) => new window.DOMParser().parseFromString(safe(readFileSync(path, "utf8"), cut.img), "text/html"),
    write: (name, text) => writeFileSync(new URL(site + "/tests/fixtures/" + name, sites), text),
  };
}
