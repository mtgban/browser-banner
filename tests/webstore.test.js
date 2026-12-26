// scripts/webstore.mjs: a release reaches the Chrome Web Store only once the
// store has taken the upload, and says why when it has not.

import { test, expect } from "bun:test";
import { createVerify, generateKeyPairSync } from "crypto";
import { assertion, publish } from "../scripts/webstore.mjs";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const account = { client_email: "release@banner.iam.gserviceaccount.com", private_key: privateKey.export({ type: "pkcs8", format: "pem" }), token_uri: "https://oauth2.googleapis.com/token" };
const env = { CWS_SERVICE_ACCOUNT: JSON.stringify(account), CWS_PUBLISHER_ID: "pub", CWS_ITEM_ID: "item" };
const ITEM = "https://chromewebstore.googleapis.com/v2/publishers/pub/items/item";
const UPLOAD = "https://chromewebstore.googleapis.com/upload/v2/publishers/pub/items/item:upload";

// store answers each request with the next of answers, [status, body], and
// keeps what was asked.
function store(answers) {
  const asked = [];
  const waits = [];
  return {
    asked,
    waits,
    deps: {
      now: () => 1700000000000,
      wait: async (ms) => {
        waits.push(ms);
      },
      fetch: async (url, init = {}) => {
        asked.push({ url, method: init.method || "GET", auth: (init.headers || {}).authorization || "", body: init.body });
        const [status, body] = answers.shift();
        return new Response(JSON.stringify(body), { status });
      },
    },
  };
}

test("the service account's assertion is signed with its key, for the store's scope", () => {
  const [head, claims, signature] = assertion(account, 1700000000000).split(".");
  const verify = createVerify("RSA-SHA256");
  verify.update(head + "." + claims);
  expect(verify.verify(publicKey, signature, "base64url")).toBe(true);
  expect(JSON.parse(Buffer.from(claims, "base64url").toString())).toEqual({
    iss: account.client_email,
    scope: "https://www.googleapis.com/auth/chromewebstore",
    aud: account.token_uri,
    iat: 1700000000,
    exp: 1700003600,
  });
});

test("an upload still being checked is asked after until it succeeds, then submitted", async () => {
  const zip = Buffer.from("zip bytes");
  const s = store([
    [200, { access_token: "tok" }],
    [200, { uploadState: "IN_PROGRESS" }],
    [200, { lastAsyncUploadState: "IN_PROGRESS" }],
    [200, { lastAsyncUploadState: "SUCCEEDED" }],
    [200, { state: "PENDING_REVIEW" }],
  ]);
  expect(await publish(zip, env, s.deps)).toBe("PENDING_REVIEW");
  expect(s.asked.map((a) => a.method + " " + a.url)).toEqual([
    "POST https://oauth2.googleapis.com/token",
    "POST " + UPLOAD,
    "GET " + ITEM + ":fetchStatus",
    "GET " + ITEM + ":fetchStatus",
    "POST " + ITEM + ":publish",
  ]);
  expect(s.asked.slice(1).every((a) => a.auth === "Bearer tok")).toBe(true);
  expect(s.asked[1].body === zip).toBe(true);
  expect(new URLSearchParams(s.asked[0].body).get("grant_type")).toBe("urn:ietf:params:oauth:grant-type:jwt-bearer");
  expect(s.waits).toEqual([10000, 10000]);
});

test("an upload that fails is not submitted", async () => {
  const s = store([
    [200, { access_token: "tok" }],
    [200, { uploadState: "FAILED" }],
  ]);
  await expect(publish(Buffer.from("zip"), env, s.deps)).rejects.toThrow("the upload ended FAILED");
  expect(s.asked.length).toBe(2);
});

test("an upload never done being checked gives up rather than waiting on", async () => {
  const s = store([[200, { access_token: "tok" }], [200, { uploadState: "UPLOAD_IN_PROGRESS" }], ...Array.from({ length: 30 }, () => [200, { lastAsyncUploadState: "IN_PROGRESS" }])]);
  await expect(publish(Buffer.from("zip"), env, s.deps)).rejects.toThrow("the upload was still being checked after 30 tries");
  expect(s.asked.filter((a) => a.url.endsWith(":publish")).length).toBe(0);
});

test("a submission the store refuses, or says nothing of, fails", async () => {
  for (const [body, why] of [[{ state: "REJECTED" }, "the submission ended REJECTED"], [{}, "the submission ended with no state"]]) {
    const s = store([[200, { access_token: "tok" }], [200, { uploadState: "SUCCEEDED" }], [200, body]]);
    await expect(publish(Buffer.from("zip"), env, s.deps)).rejects.toThrow(why);
  }
});

test("a refusal says who refused and what they said", async () => {
  const s = store([
    [200, { access_token: "tok" }],
    [400, { error: { message: "version must be greater" } }],
  ]);
  await expect(publish(Buffer.from("zip"), env, s.deps)).rejects.toThrow('the upload answered 400: {"error":{"message":"version must be greater"}}');
});
