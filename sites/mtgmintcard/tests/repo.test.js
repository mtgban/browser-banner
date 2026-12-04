import { test, expect, describe } from "bun:test";
import { readFileSync, readdirSync, existsSync, statSync } from "fs";
import { siteManifest } from "../../../tests/manifest.js";

const root = new URL("../", import.meta.url);
const read = (name) => readFileSync(new URL(name, root), "utf8");
const manifest = siteManifest("mtgmintcard");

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

  test("runs on the history, a purchase, a sale and the cart alone", () => {
    expect(manifest.content_scripts.flatMap((cs) => cs.matches)).toEqual([
      "https://www.mtgmintcard.com/account-order-history*",
      "https://www.mtgmintcard.com/account-history-info*",
      "https://www.mtgmintcard.com/buylist-account-history-info*",
      "https://www.mtgmintcard.com/shopping-cart*",
    ]);
  });
});

describe("the source", () => {
  test("names no site, asking only the store's own paths", () => {
    const urls = files("src").flatMap((name) => [...read(name).matchAll(/https?:\/\/[^"'\s)\\]+/g)].map((m) => name + ": " + m[0]));
    expect(urls).toEqual([]);
  });
});

describe("the fixtures", () => {
  test("carry no real account's data", () => {
    const leaks = [];
    for (const name of files("tests/fixtures")) {
      const body = read(name);
      if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(body)) leaks.push(name + ": an email address");
      if (/Customer|Email|Address|Ship To|Payment|Remarks|Rebate|Store Credits|Tracking|usps\.com|zenid|securityToken|onclick|onchange/i.test(body)) leaks.push(name + ": more of the account than is read");
      for (const m of body.matchAll(/order_id=(\d+)|<dd>(\d+)<\/dd>|<td>(\d{4,})<\/td>/g)) {
        const id = m[1] || m[2] || m[3];
        if (!/^7000[0-2]\d$/.test(id)) leaks.push(name + ": a real record's number, " + id);
      }
    }
    expect(leaks).toEqual([]);
  });
});
