// Packs the extension as a browser loads it, locally or in CI:
//
//   bun scripts/pack.mjs [<tag>]
//
// It copies manifest.json and every file the manifest names into
// dist/banner-<version>/, and zips that folder's contents into
// dist/banner-<version>.zip. Given a tag, it refuses one that is not
// v<version>, the manifest's own. The extension has no background script and
// no web-accessible files, so the manifest names every file it loads.

import { spawnSync } from "child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const root = fileURLToPath(new URL("../", import.meta.url));

// files is manifest.json and every file the manifest names, once each,
// sorted.
export function files(manifest) {
  const named = new Set(["manifest.json"]);
  for (const icon of Object.values(manifest.icons || {})) named.add(icon);
  for (const entry of manifest.content_scripts || []) {
    for (const file of [...(entry.js || []), ...(entry.css || [])]) named.add(file);
  }
  return [...named].sort();
}

// pack writes the folder and the zip, and answers with their paths.
export function pack(tag) {
  const manifest = JSON.parse(readFileSync(join(root, "manifest.json"), "utf8"));
  if (tag && tag !== "v" + manifest.version) {
    throw new Error("tag " + tag + " is not the manifest's version, v" + manifest.version);
  }
  const name = "banner-" + manifest.version;
  const dist = join(root, "dist");
  const dir = join(dist, name);
  const zip = join(dist, name + ".zip");
  rmSync(dir, { recursive: true, force: true });
  rmSync(zip, { force: true });
  for (const file of files(manifest)) {
    if (!existsSync(join(root, file))) {
      throw new Error("the manifest names " + file + ", which is not there");
    }
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    cpSync(join(root, file), join(dir, file));
  }
  // -X leaves out the file system's extra attributes, so the zip holds only
  // what the extension is.
  const zipped = spawnSync("zip", ["-q", "-r", "-X", zip, "."], { cwd: dir, encoding: "utf8" });
  if (zipped.error || zipped.status !== 0) {
    throw new Error("zip failed: " + (zipped.error ? zipped.error.message : zipped.stderr));
  }
  return { dir, zip };
}

if (import.meta.main) {
  const { dir, zip } = pack(process.argv[2]);
  console.log(dir);
  console.log(zip);
}
