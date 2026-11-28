import { test, expect, describe } from "bun:test";
import { readFileSync, readdirSync, existsSync, statSync } from "fs";
import { siteManifest } from "../../../tests/manifest.js";
import { FEED } from "./panel.js";

const root = new URL("../", import.meta.url);
const read = (name) => readFileSync(new URL(name, root), "utf8");
const manifest = siteManifest("hareruya");

function files(dir) {
  const at = new URL(dir + "/", root);
  if (!existsSync(at)) {
    return [];
  }
  return readdirSync(at).flatMap((name) => {
    const path = dir + "/" + name;
    return statSync(new URL(path, root)).isDirectory() ? files(path) : [path];
  });
}

describe("the manifest", () => {
  test("names only files that exist", () => {
    const named = manifest.content_scripts.flatMap((cs) => [...(cs.js || []), ...(cs.css || [])]);
    expect(named.filter((name) => !existsSync(new URL(name, root)))).toEqual([]);
  });

  test("runs on Hareruya's English order pages alone", () => {
    expect(manifest.content_scripts.flatMap((cs) => cs.matches)).toEqual(["https://www.hareruyamtg.com/en/mypage/shopping_history*"]);
  });
});

describe("the source", () => {
  test("names no site but the rate's feed, asking only Hareruya's own paths", () => {
    const urls = files("src").flatMap((name) => [...read(name).matchAll(/https?:\/\/[^"'\s)\\]+/g)].map((m) => name + ": " + m[0]));
    expect(urls).toEqual(["src/rates.js: " + FEED]);
  });
});

describe("the fixtures", () => {
  test("carry no real account's data", () => {
    const leaks = [];
    for (const name of files("tests/fixtures")) {
      const body = read(name);
      if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(body)) leaks.push(name + ": an email address");
      if (/loginname|Sender|Shipping Address|TEL|Delivery method|destgoodslist_/i.test(body)) leaks.push(name + ": more of the account than is read");
      for (const m of body.matchAll(/detail\/(\d+)/g)) {
        if (!/^10000\d\d$/.test(m[1])) leaks.push(name + ": a real order's page, " + m[1]);
      }
      for (const m of body.matchAll(/>\s*(\d{8})\s*</g)) {
        if (!/^0900000\d|^09000010$/.test(m[1])) leaks.push(name + ": a real order number, " + m[1]);
      }
    }
    expect(leaks).toEqual([]);
  });
});
