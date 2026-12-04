// scripts/cut.mjs: a saved page reaches nothing once it is made safe.

import { test, expect } from "bun:test";
import { safe } from "../scripts/cut.mjs";

const saved = [
  '<html><head><script src="https://store.example/app.js"></script><script>boot({})</script>',
  '<link rel="stylesheet" href="https://store.example/site.css"><style>body { background: url(https://store.example/bg.png) }</style></head>',
  '<body><iframe src="https://store.example/frame"></iframe><noscript><img src="https://store.example/px.gif"></noscript>',
  '<svg><use href="#icon"></use></svg><div style="background: url(https://store.example/a.png)">Order</div>',
  '<img class="card" src="https://store.example/products/12/1/card.png"><video src="https://store.example/v.mp4"></video></body></html>',
].join("\n");

test("a saved page keeps no script, style, frame, stylesheet, src or url()", () => {
  const out = safe(saved);
  for (const gone of ["<script", "<style", "<iframe", "<noscript", "<svg", "<link", "src=", "url(", "store.example"]) {
    expect(out.includes(gone) ? gone : "").toBe("");
  }
  expect(out.includes('<div style="background: ">Order</div>')).toBe(true);
});

test("a picture is a bare <img> unless the store says what it keeps", () => {
  expect(safe('<img class="card" src="https://store.example/products/12/1/card.png">')).toBe("<img>");
  const keep = (tag) => '<img data-src="' + /\/products\/(\d+)\//.exec(tag)[1] + '">';
  expect(safe('<img src="https://store.example/products/12/1/card.png">', keep)).toBe('<img data-src="12">');
});
