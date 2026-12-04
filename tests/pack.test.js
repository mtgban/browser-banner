// scripts/pack.mjs: a release holds what the manifest loads, and nothing else.

import { test, expect } from "bun:test";
import { existsSync, readFileSync } from "fs";
import { files, pack } from "../scripts/pack.mjs";

const root = new URL("../", import.meta.url);
const manifest = JSON.parse(readFileSync(new URL("manifest.json", root), "utf8"));

test("a release holds the manifest, its icons and every script and style it loads", () => {
  const packed = files(manifest);
  const named = ["manifest.json", ...Object.values(manifest.icons), ...manifest.content_scripts.flatMap((e) => [...(e.js || []), ...(e.css || [])])];
  expect(packed).toEqual([...new Set(named)].sort());
  expect(packed.filter((file) => !existsSync(new URL(file, root)))).toEqual([]);
});

test("a release holds no test, script, fixture or doc", () => {
  expect(files(manifest).filter((file) => /(^|\/)(tests|scripts|fixtures)\/|\.md$/.test(file))).toEqual([]);
});

test("a tag that is not the manifest's version is refused", () => {
  expect(() => pack("v0.0.0-not")).toThrow("tag v0.0.0-not is not the manifest's version, v" + manifest.version);
});
