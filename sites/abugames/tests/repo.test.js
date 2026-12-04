import { test, expect, describe } from "bun:test";
import { readFileSync, readdirSync, existsSync, statSync } from "fs";
import { siteManifest } from "../../../tests/manifest.js";

const root = new URL("../", import.meta.url);
const read = (name) => readFileSync(new URL(name, root), "utf8");
const manifest = siteManifest("abugames");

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

  test("runs on ABU's own site alone", () => {
    expect(manifest.content_scripts.flatMap((cs) => cs.matches)).toEqual(["https://abugames.com/*"]);
  });
});

describe("the source", () => {
  test("names no site, and asks for nothing", () => {
    const urls = files("src").flatMap((name) => [...read(name).matchAll(/https?:\/\/[^"'\s)\\]+/g)].map((m) => name + ": " + m[0]));
    expect(urls).toEqual([]);
    expect(files("src").filter((name) => /\bfetch\(|XMLHttpRequest|localStorage|accessToken/.test(read(name)))).toEqual([]);
  });
});

describe("the fixtures", () => {
  test("carry no real account's data", () => {
    const leaks = [];
    for (const name of files("tests/fixtures")) {
      const body = read(name);
      if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(body)) leaks.push(name + ": an email address");
      if (/Welcome back|Hi, |\bAPT\b|\b[A-Z]{2} \d{5}\b|\d{5}-\d{4}/.test(body)) leaks.push(name + ": more of the account than is read");
      for (const m of body.matchAll(/<tr>.*?<\/tr>/g)) {
        const cells = [...m[0].matchAll(/<td>(.*?)<\/td>/g)].map((c) => c[1]);
        if (/^B?\d+$/.test(cells[0]) && !/^B?9000[0-2]\d\d$/.test(cells[0])) leaks.push(name + ": a real order number, " + cells[0]);
        if (/^\d+$/.test(cells[0]) && cells[4] !== "") leaks.push(name + ": a ship-to address");
      }
    }
    expect(leaks).toEqual([]);
  });
});
