// The content script in a window at a Scryfall card page's address, the
// scripts the manifest names evaluated in it as a tab runs them.

import { test, expect, describe } from "bun:test";
import { Window } from "happy-dom";
import { readFileSync } from "fs";
import { siteManifest } from "../../../tests/manifest.js";

const manifest = siteManifest("scryfall");
const read = (name) => readFileSync(new URL("../" + name, import.meta.url), "utf8");
const fixture = (name) => read("tests/fixtures/" + name + ".html");

// mount opens a card page at path, with the fixture's Buy This Card box.
function mount(path, body = fixture("nonfoil-foil")) {
  const window = new Window({
    url: "https://scryfall.com" + path,
    settings: { disableJavaScriptFileLoading: true, disableCSSFileLoading: true, disableIframePageLoading: true },
  });
  window.document.body.innerHTML = body;
  for (const entry of manifest.content_scripts) {
    for (const script of entry.js) window.eval(read(script));
  }
  const buttons = () => [...window.document.querySelectorAll("#stores a.ban-compare")];
  return {
    window,
    // Plain fields only: a failing expect on a node prints the whole window.
    buttons: () => buttons().map((a) => [a.querySelector("i").textContent, a.getAttribute("href")]),
    last: () => window.document.querySelector("#stores ul.toolbox-links > li:last-child"),
    count: () => buttons().length,
  };
}

describe("on a card page", () => {
  test("gives each finish TCGplayer is offered in a button to its printing on mtgban", () => {
    const p = mount("/card/m21/180/feline-sovereign");
    expect(p.buttons()).toEqual([
      ["Check on BAN", "https://mtgban.com/card/m21/180/nonfoil"],
      ["Check foil on BAN", "https://mtgban.com/card/m21/180/foil"],
    ]);
  });

  test("puts them last in Buy This Card, in one item, in Scryfall's own button style", () => {
    const p = mount("/card/m21/180/feline-sovereign");
    const last = p.last();
    expect([...last.children].map((a) => a.className)).toEqual(["button-n ban-compare", "button-n ban-compare"]);
    // Scryfall's own stores are all still there, before it.
    expect(p.window.document.querySelectorAll("#stores ul.toolbox-links > li").length).toBe(4);
  });

  test("draws the BAN mark as Scryfall draws a store's, a glyph of paths its CSS fills", () => {
    const svg = mount("/card/m21/180/feline-sovereign").last().querySelector("a > svg:first-child");
    expect([svg.namespaceURI, svg.getAttribute("viewBox"), svg.getAttribute("aria-hidden")]).toEqual(["http://www.w3.org/2000/svg", "0 0 14 14", "true"]);
    // No fill of its own: Scryfall's `.button-n path` colours it.
    expect([...svg.children].map((p) => [p.localName, p.getAttribute("fill-rule"), p.hasAttribute("fill")])).toEqual([
      ["path", "evenodd", false],
      ["path", null, false],
    ]);
  });

  test("an etched printing gets the etched button alone", () => {
    expect(mount("/card/cmr/514/najeela-the-blade-blossom", fixture("etched")).buttons()).toEqual([["Check etched on BAN", "https://mtgban.com/card/cmr/514/etched"]]);
  });

  test("a foil-only printing gets the foil button alone", () => {
    expect(mount("/card/sld/VS/viscera-seer", fixture("foil")).buttons()).toEqual([["Check foil on BAN", "https://mtgban.com/card/sld/VS/foil"]]);
  });

  test("a printing TCGplayer does not list gets one button, for every finish", () => {
    const body = fixture("nonfoil-foil").replace(/<li>\s*<a class="button-n tcgplayer"[\s\S]*?<\/li>/, "");
    expect(mount("/card/m21/180/feline-sovereign", body).buttons()).toEqual([["Check on BAN", "https://mtgban.com/card/m21/180"]]);
  });

  test("a number Scryfall writes with a star is sent as written", () => {
    const p = mount("/card/war/1%E2%98%85/karn-the-great-creator");
    expect(p.buttons()[0][1]).toBe("https://mtgban.com/card/war/1%E2%98%85/nonfoil");
  });

  test("a page at its short address, with no name, gets the buttons too", () => {
    expect(mount("/card/m21/180").count()).toBe(2);
  });
});

describe("elsewhere", () => {
  test("a printing in another language is left alone", () => {
    expect(mount("/card/war/1/ja/karn-the-great-creator").count()).toBe(0);
  });

  test("a printing in another language at its short address is left alone", () => {
    for (const path of ["/card/war/1/ja", "/card/war/1/ja/", "/card/war/1/zhs", "/card/m21/180/de", "/card/hoc/96/dw", "/card/trk/439/tlh"]) {
      expect([path, mount(path).count()]).toEqual([path, 0]);
    }
    expect(mount("/card/unh/36/ow").count()).toBe(2);
  });

  test("a page with no Buy This Card box is left alone", () => {
    expect(mount("/card/m21/180/feline-sovereign", "<div id=main></div>").count()).toBe(0);
  });

  test("a path it cannot decode is left alone", () => {
    expect(mount("/card/m21/%E2%98/feline-sovereign").count()).toBe(0);
  });
});
