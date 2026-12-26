// Uploads a packed zip to the Chrome Web Store and submits it for review, as
// the release does once the repository has the store's secrets:
//
//   bun scripts/webstore.mjs <zip>
//
// CWS_SERVICE_ACCOUNT is the JSON key of a service account the publisher has
// added in the Developer Dashboard; CWS_PUBLISHER_ID and CWS_ITEM_ID name the
// item. The API cannot make an item, so the first version is uploaded by hand
// in the dashboard, and the visibility set there (unlisted) is kept.

import { createSign } from "crypto";
import { readFileSync } from "fs";

const API = "https://chromewebstore.googleapis.com";
const SCOPE = "https://www.googleapis.com/auth/chromewebstore";

// The store checks a large upload after answering; it is asked again every
// PAUSE, at most CHECKS times.
const PAUSE = 10000;
const CHECKS = 30;

// The states of a submission that will not reach anyone.
const REFUSED = ["ITEM_STATE_UNSPECIFIED", "REJECTED", "CANCELLED"];

function base64url(text) {
  return Buffer.from(text).toString("base64url");
}

// assertion is the signed JWT a service account trades for a token, issued
// at now (ms) and good for an hour.
export function assertion(account, now) {
  const iat = Math.floor(now / 1000);
  const head = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64url(JSON.stringify({ iss: account.client_email, scope: SCOPE, aud: account.token_uri, iat, exp: iat + 3600 }));
  const signer = createSign("RSA-SHA256");
  signer.update(head + "." + claims);
  return head + "." + claims + "." + signer.sign(account.private_key, "base64url");
}

async function answer(response, what) {
  const text = await response.text();
  if (!response.ok) {
    throw new Error(what + " answered " + response.status + ": " + text);
  }
  return JSON.parse(text);
}

// publish uploads zip (its bytes) and submits it, and answers with the state
// the store gives the submission. deps holds fetch, now and wait, so a test
// can run it without the network or the clock.
export async function publish(zip, env, deps) {
  const account = JSON.parse(env.CWS_SERVICE_ACCOUNT);
  const granted = await answer(
    await deps.fetch(account.token_uri, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: assertion(account, deps.now()) }).toString(),
    }),
    "the token endpoint",
  );
  const auth = { authorization: "Bearer " + granted.access_token };
  const item = "publishers/" + env.CWS_PUBLISHER_ID + "/items/" + env.CWS_ITEM_ID;

  const uploaded = await answer(await deps.fetch(API + "/upload/v2/" + item + ":upload", { method: "POST", headers: auth, body: zip }), "the upload");
  let state = uploaded.uploadState;
  // The reference names the waiting state both ways.
  for (let checks = 0; state === "IN_PROGRESS" || state === "UPLOAD_IN_PROGRESS"; checks++) {
    if (checks === CHECKS) {
      throw new Error("the upload was still being checked after " + CHECKS + " tries");
    }
    await deps.wait(PAUSE);
    state = (await answer(await deps.fetch(API + "/v2/" + item + ":fetchStatus", { headers: auth }), "the status check")).lastAsyncUploadState;
  }
  if (state !== "SUCCEEDED") {
    throw new Error("the upload ended " + state);
  }

  const submitted = await answer(await deps.fetch(API + "/v2/" + item + ":publish", { method: "POST", headers: auth }), "the publish");
  if (!submitted.state || REFUSED.includes(submitted.state)) {
    throw new Error("the submission ended " + (submitted.state || "with no state"));
  }
  return submitted.state;
}

if (import.meta.main) {
  const zip = process.argv[2];
  if (!zip) {
    throw new Error("usage: bun scripts/webstore.mjs <zip>");
  }
  const state = await publish(readFileSync(zip), process.env, {
    fetch,
    now: Date.now,
    wait: (ms) => new Promise((done) => setTimeout(done, ms)),
  });
  console.log("Chrome Web Store: " + state);
}
