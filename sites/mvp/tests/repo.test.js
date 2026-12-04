import { test, expect, describe } from "bun:test";
import { readFileSync, readdirSync, existsSync, statSync } from "fs";
import { siteManifest } from "../../../tests/manifest.js";

const root = new URL("../", import.meta.url);
const read = (name) => readFileSync(new URL(name, root), "utf8");
const manifest = siteManifest("mvp");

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

  test("runs on MVP's order list and order pages alone", () => {
    expect(manifest.content_scripts.flatMap((cs) => cs.matches)).toEqual([
      "https://go.mvpsportsandgames.com/MyOrders*",
      "https://go.mvpsportsandgames.com/OrderDetails/*",
    ]);
  });
});

describe("the source", () => {
  test("names no site, asking only MVP's own paths", () => {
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
      if (/EmailAddress|Receiver|Tracking|Shipping Address|Billing|Payment|Card Number|Phone/i.test(body)) leaks.push(name + ": more of the account than is read");
      if (/\b(?:1Z[0-9A-Z]{16}|9\d{15,21})\b/.test(body)) leaks.push(name + ": a tracking number");
      for (const m of body.matchAll(/\bORD[A-Z]\d+\b/g)) {
        if (!/^ORD[A-Z]90000\d\d$/.test(m[0])) leaks.push(name + ": a real order's number, " + m[0]);
      }
    }
    expect(leaks).toEqual([]);
  });

  test("hold every order the list fixture names by place", () => {
    const ids = JSON.parse(read("tests/fixtures/list.json")).DataList.map((e) => e.Id);
    const orders = files("tests/fixtures").filter((n) => n.includes("/order-")).map((n) => /order-(\w+)\.html$/.exec(n)[1]);
    expect(orders.filter((id) => !ids.includes(id))).toEqual([]);
  });
});
