// Bundles one manifest entry of a site into a single script for pasting into
// the live page with Claude in Chrome's javascript_tool: its css as a <style>,
// then its js files in manifest order.
//
//   bun bundle.mjs <repo or worktree> <site> [entry index] > bundle.js
//
// With no index it lists the site's entries on stderr and bundles the first.

import { readFileSync } from "fs";

const [repo, site, at = "0"] = process.argv.slice(2);
if (!repo || !site) {
  console.error("usage: bun bundle.mjs <repo> <site> [entry index]");
  process.exit(2);
}
const read = (path) => readFileSync(repo + "/" + path, "utf8");
const manifest = JSON.parse(read("manifest.json"));
const entries = manifest.content_scripts.filter((cs) => cs.js.some((p) => p.startsWith("sites/" + site + "/")));
entries.forEach((cs, i) => console.error(i + ": " + cs.matches.join(" ")));
const entry = entries[Number(at)];
if (!entry) {
  console.error("no entry " + at + " for " + site);
  process.exit(1);
}
const css = (entry.css || []).map(read).join("\n");
let out = "(function(){var st=document.createElement('style');st.textContent=" + JSON.stringify(css) + ";document.head.appendChild(st);})();\n";
out += entry.js.map((p) => "// " + p + "\n" + read(p)).join("\n;\n");
process.stdout.write(out);
