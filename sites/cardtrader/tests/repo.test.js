import { test, expect, describe } from "bun:test";
import { readFileSync, readdirSync, existsSync, statSync } from "fs";
import { siteManifest } from "../../../tests/manifest.js";

const root = new URL("../", import.meta.url);
const read = (name) => readFileSync(new URL(name, root), "utf8");
const manifest = siteManifest("cardtrader");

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

  test("runs on CardTrader's orders, profiles and cart alone", () => {
    expect(manifest.content_scripts.flatMap((cs) => cs.matches)).toEqual([
      "https://www.cardtrader.com/*/orders*",
      "https://www.cardtrader.com/orders*",
      "https://www.cardtrader.com/*/users/*",
      "https://www.cardtrader.com/users/*",
      "https://www.cardtrader.com/*/cart/edit*",
      "https://www.cardtrader.com/cart/edit*",
    ]);
  });
});

describe("the source", () => {
  test("names no site but CardTrader's API, asking only CardTrader's own paths", () => {
    const urls = files("src").flatMap((name) => [...read(name).matchAll(/https?:\/\/[^"'\s)\\]+/g)].map((m) => name + ": " + m[0]));
    expect(urls).toEqual(["src/ids.js: https://api.cardtrader.com/api/v2"]);
  });
});

describe("the fixtures", () => {
  test("carry no real account's data", () => {
    const leaks = [];
    for (const name of files("tests/fixtures")) {
      const body = read(name);
      if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(body)) leaks.push(name + ": an email address");
      if (/address|tracking|phone|conversation|feedback|shared_secret|transaction_code|"buyer_id"|"seller_id"|"user_id"|"description"|"tag"|"user_data_field"|eyJ/i.test(body)) leaks.push(name + ": more of the account than is read");
      for (const m of body.matchAll(/\/users\/([^"/]+)/g)) {
        if (!/^(tester|sign_out)$/.test(m[1])) leaks.push(name + ": a real account, " + m[1]);
      }
      for (const m of body.matchAll(/"username":\s*"([^"]*)"/g)) {
        if (!/^Seller [A-Z]$/.test(m[1])) leaks.push(name + ": a real seller, " + m[1]);
      }
      for (const m of body.matchAll(/"code":\s*"(\d{8}\w{6})"/g)) {
        if (!/test\d\d$/.test(m[1])) leaks.push(name + ": a real order code, " + m[1]);
      }
      for (const m of body.matchAll(/order-(\d+)|orders\/(\d+)/g)) {
        if (!/^10000\d\d$/.test(m[1] || m[2])) leaks.push(name + ": a real order, " + (m[1] || m[2]));
      }
    }
    expect(leaks).toEqual([]);
  });
});
