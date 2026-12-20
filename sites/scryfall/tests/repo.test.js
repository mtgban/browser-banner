import { test, expect, describe } from "bun:test";
import { readFileSync, readdirSync } from "fs";
import { siteManifest } from "../../../tests/manifest.js";

const root = new URL("../", import.meta.url);
const read = (name) => readFileSync(new URL(name, root), "utf8");
const manifest = siteManifest("scryfall");

describe("the manifest", () => {
  test("runs on Scryfall's card pages alone", () => {
    expect(manifest.content_scripts.flatMap((cs) => cs.matches)).toEqual(["https://scryfall.com/card/*"]);
  });
});

describe("the source", () => {
  test("names no site but mtgban, and asks nothing of either", () => {
    // The SVG namespace is a name, not an address anything is asked of.
    const urls = readdirSync(new URL("src/", root)).flatMap((name) => [...read("src/" + name).matchAll(/https?:\/\/[^"'\s)\\]+/g)].map((m) => name + ": " + m[0]));
    expect(urls).toEqual(["page.js: https://mtgban.com", "page.js: http://www.w3.org/2000/svg"]);
    expect(read("src/page.js")).not.toMatch(/\bfetch\(|XMLHttpRequest/);
  });
});

describe("the fixtures", () => {
  test("keep the Buy This Card box and nothing of a visitor's", () => {
    for (const name of readdirSync(new URL("tests/fixtures/", root))) {
      const body = read("tests/fixtures/" + name);
      expect([name, body.split("\n")[1]]).toEqual([name, '<div class="toolbox-column" id="stores">']);
      expect([name, /Sign Out|\/account|[\w.+-]+@[\w-]+\.[\w.]+|csrf/i.test(body)]).toEqual([name, false]);
    }
  });
});
