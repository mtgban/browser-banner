// Every store's fixture cutter, run on the fixtures it cut, gives them back:
// a cutter that broke since its last saved page fails here, not on the day
// the next one comes. Each runs in a copy of the repository's layout, so it
// writes nothing here.

import { test, expect, afterAll } from "bun:test";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

const root = new URL("../", import.meta.url).pathname;
const sites = readdirSync(join(root, "sites"));
const copies = [];
afterAll(() => copies.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

// Each site's arguments, built from its own fixtures (f gives a path),
// as its scripts/cut-fixtures.mjs documents them. Each fixture named here
// is one the cut must write.
const CUTS = {
  abugames: (f) => ["buylist-1", "buylist-15", "orders-1", "orders-8"].map((n) => n + ":" + f(n + ".html")),
  cardtrader: (f, dir) => [f("list.json"), f("order.json"), f("inventory.json"), f("expansions.json"), cartPage(f("cart.json"), dir)],
  gamenerdz: (f) => ["list:" + f("list.html"), "0:" + f("order-1000001.html"), "1:" + f("order-1000002.html"), "invoice-1:" + f("invoice-1000002.html"), "catalogue:" + f("catalogue.json")],
  games401: (f) => ["list:" + f("orders-1.html"), "products:" + f("products.json"), "cart:" + f("cart.json")],
  hareruya: (f) => [f("list.html"), "0:" + f("order-1000001.html")],
  journeysend: (f) => [f("list.html"), ...[100001, 100002, 100003].map((id, n) => n + ":" + f("order-" + id + ".html") + ":" + f("order-" + id + ".json"))],
  mtgmintcard: (f) => ["list-first:0", "list-last:10", "order-coupon:1", "sale-graded:3", "cart:0"].map((arg) => arg + ":" + f(arg.split(":")[0] + ".html")),
  mvp: (f) => ["list:" + f("list.json"), "6:" + f("order-ORDW9000007.html"), "18:" + f("order-ORDW9000019.html")],
  starcitygames: (f) => [f("list.html"), f("order-1000001.html"), f("order-1000002.html")],
  scryfall: (f) => ["nonfoil-foil", "etched", "foil"].map((n) => n + ":" + f(n + ".html")),
  tcgplayer: (f) => [f("orders.html"), "message:" + f("message.html")],
};

// copy lays out a store's scripts beside the root's, as the repository
// does, with an empty tests/fixtures/ for the cut to write into.
function copy(site) {
  const dir = mkdtempSync(join(tmpdir(), "banner-cut-"));
  copies.push(dir);
  mkdirSync(join(dir, "scripts"));
  cpSync(join(root, "scripts/cut.mjs"), join(dir, "scripts/cut.mjs"));
  cpSync(join(root, "sites", site, "scripts"), join(dir, "sites", site, "scripts"), { recursive: true });
  mkdirSync(join(dir, "sites", site, "tests/fixtures"), { recursive: true });
  symlinkSync(join(root, "node_modules"), join(dir, "node_modules"));
  return dir;
}

// CardTrader's cart is cut from the page, whose app carries it as props.
function cartPage(path, dir) {
  const props = readFileSync(path, "utf8").trim().replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const page = join(dir, "cart.html");
  writeFileSync(page, '<div data-react-class="EditCartApp" data-react-props="' + props + '"></div>');
  return page;
}

for (const [site, args] of Object.entries(CUTS)) {
  test(site + "'s cutter, run on its fixtures, gives them back", () => {
    const dir = copy(site);
    const fixtures = join(root, "sites", site, "tests/fixtures");
    const named = new Set();
    const f = (name) => (named.add(name), join(fixtures, name));
    const run = Bun.spawnSync([process.execPath, join(dir, "sites", site, "scripts/cut-fixtures.mjs"), ...args(f, dir)], { cwd: dir });
    expect([run.exitCode, run.stderr.toString()]).toEqual([0, ""]);
    const out = join(dir, "sites", site, "tests/fixtures");
    const written = readdirSync(out).sort();
    expect(written).toEqual([...named].sort());
    for (const name of written) {
      const got = readFileSync(join(out, name), "utf8");
      const want = readFileSync(join(fixtures, name), "utf8");
      if (site === "cardtrader" && name === "order.json") {
        // Its total is made again from amounts already rounded: a cent away.
        const [g, w] = [JSON.parse(got), JSON.parse(want)];
        expect(Math.abs(g.total_cents - w.total_cents)).toBeLessThanOrEqual(1);
        expect({ ...g, total_cents: 0 }).toEqual({ ...w, total_cents: 0 });
        continue;
      }
      expect([name, got]).toEqual([name, want]);
    }
  }, 30000);
}

// Card Kingdom's cutter cannot take its own output (its fixtures' README
// says why), so it is held to less: it parses, and a history it is given
// runs through the whole cut to the check that refuses it.
test("Card Kingdom's cutter parses, and cuts a history as far as its check", () => {
  const dir = copy("cardkingdom");
  const script = join(dir, "sites/cardkingdom/scripts/cut-fixtures.py");
  const syntax = Bun.spawnSync(["python3", "-c", "import ast, sys; ast.parse(open(sys.argv[1]).read())", script]);
  expect([syntax.exitCode, syntax.stderr.toString()]).toEqual([0, ""]);
  const fixtures = join(root, "sites/cardkingdom/tests/fixtures");
  for (const [flag, name, ids] of [["--orders", "order-history.html", "1000001"], ["--sales", "selling-history.html", "2000001"]]) {
    const run = Bun.spawnSync(["python3", script, flag, join(fixtures, name)], { cwd: dir });
    expect(run.exitCode).toBe(1);
    expect(run.stderr.toString()).toContain("refusing to write, the cut still holds:");
    expect(run.stderr.toString()).toContain(ids);
  }
  expect(readdirSync(join(dir, "sites/cardkingdom/tests/fixtures"))).toEqual([]);
}, 30000);

test("every site with a cutter has it run here", () => {
  const cutters = sites.filter((site) => existsSync(join(root, "sites", site, "scripts")) && readdirSync(join(root, "sites", site, "scripts")).some((name) => name.startsWith("cut-fixtures.")));
  expect(cutters.sort()).toEqual([...Object.keys(CUTS), "cardkingdom"].sort());
});
