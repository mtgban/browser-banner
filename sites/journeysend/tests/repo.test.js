import { test, expect, describe } from "bun:test";
import { readFileSync, readdirSync, existsSync, statSync } from "fs";
import { siteManifest } from "../../../tests/manifest.js";
import { STOREFRONT } from "./panel.js";

const root = new URL("../", import.meta.url);
const read = (name) => readFileSync(new URL(name, root), "utf8");
const manifest = siteManifest("journeysend");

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

  test("runs on the account pages and the storefront's cart alone", () => {
    expect(manifest.content_scripts.flatMap((cs) => cs.matches)).toEqual(["https://account.journeysendgames.com/*", "https://journeysendgames.com/cart*"]);
  });
});

describe("the source", () => {
  test("names no site but the shop's Storefront API", () => {
    const urls = files("src").flatMap((name) => [...read(name).matchAll(/https?:\/\/[^"'\s)\\]+/g)].map((m) => name + ": " + m[0]));
    expect(urls).toEqual(["src/read.js: " + STOREFRONT]);
  });

  test("sends the catalogue no cookie", () => {
    expect(read("src/read.js")).toMatch(/fetch\(JEB\.STOREFRONT, \{\n\s+method: "POST",\n\s+credentials: "omit",/);
  });
});

describe("the fixtures", () => {
  test("carry no real account's data", () => {
    const leaks = [];
    for (const name of files("tests/fixtures")) {
      const body = read(name);
      if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(body)) leaks.push(name + ": an email address");
      if (/Contact|Ship to|Payment|Billing|Method|Tracking|USPS|Buy again|\+1\d{10}|\bclass=|\bsrc=|variant=|sso=/i.test(body)) leaks.push(name + ": more of the account than is read");
      for (const m of body.matchAll(/#(\d{5,})/g)) {
        if (!/^10000\d$/.test(m[1])) leaks.push(name + ": a real order number, " + m[1]);
      }
      for (const m of body.matchAll(/\/orders\/(\d+)/g)) {
        if (!/^90000000000\d\d$/.test(m[1])) leaks.push(name + ": a real order's page, " + m[1]);
      }
      if (name.endsWith("cart.json")) {
        const cart = JSON.parse(body);
        if ("token" in cart) leaks.push(name + ": the cart's token");
        for (const item of cart.items) {
          if ("key" in item || "sku" in item || "url" in item) leaks.push(name + ": more of a cart line than is read");
        }
      } else if (name.endsWith(".json")) {
        for (const p of Object.values(JSON.parse(body).data)) {
          if (p && Object.keys(p).sort().join() !== "handle,productType,tags") leaks.push(name + ": more of a product than is read");
        }
      }
    }
    expect(leaks).toEqual([]);
  });
});
