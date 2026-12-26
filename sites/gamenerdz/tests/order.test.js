// An order's page: its Magic singles, as CSV or sent to BAN.

import { test, expect, describe } from "bun:test";
import { mount, orderBody, line, text, CATALOGUE, STOREPASS, ORDER } from "./panel.js";

const HEADER = "TCGplayer Product ID,Name,Set,Variant,Finish,Condition,Quantity,Price,Title";

const it = mount({ path: "/account.php" });
const byId = (list = CATALOGUE) => Object.fromEntries(list.map((p) => [String(p.product_id), { sku: p.sku, name: p.product_data.name, tid: String(p.product_data.tcgplayer_productId || "") }]));
const order = (change) => it.GNB.orderIn(it.doc(orderBody("1000001", change)), "1000001");
const lines = (change, products = byId()) => it.GNB.orderLines(order(change), products);
const swap = (n, product, title) => (doc) => {
  line(doc, n).querySelector("img").setAttribute("src", "/products/" + product + "/1/card.png");
  if (title) line(doc, n).querySelector(".account-product-title").textContent = title;
};

describe("an order's cards", () => {
  test("are one line per Magic single, in the page's order, priced each as the page lists them", () => {
    const r = lines();
    expect(r.lines.length).toBe(71);
    expect(r.left).toEqual({ other: 0, unlisted: 0, unreadable: 0 });
    expect(r.unpriced).toBe(0);
    const ertai = r.lines.find((l) => l.name === "Ertai, the Corrupted");
    expect(r.lines[0]).toEqual({
      title: "Curse of Misfortunes (DKA-056) - Dark Ascension",
      id: "57808",
      name: "Curse of Misfortunes",
      set: "Dark Ascension",
      variant: "056",
      finish: "Nonfoil",
      condition: "NM",
      quantity: 3,
      price: 72,
    });
    expect([ertai.id, ertai.finish, ertai.condition]).toEqual(["77304", "Foil", "SP"]);
  });

  test("carry the catalogue's TCGplayer id only where it names the card the title names", () => {
    const r = lines(swap(0, "160262", "1 \u00d7 Clickslither (VMA-156) - Vintage Masters"));
    expect([r.lines[0].name, r.lines[0].id, r.unnamed]).toEqual(["Clickslither", "", 1]);
    const named = lines().lines;
    expect(named.find((l) => l.name === "Nazgûl").id).toBe("518001");
    expect(named.find((l) => l.name === "Swamp").id).toBe("279832");
    expect(named.find((l) => l.name.startsWith("The Monstrous Serpent")).id).toBe("662033");
    const none = byId();
    none["285863"] = { ...none["285863"], tid: "" };
    expect(it.GNB.orderLines(order(), none).lines[0].id).toBe("");
  });

  test("leave out another game's cards, what the store no longer lists, and a title that does not split, and count each", () => {
    const r = lines((doc) => {
      swap(0, "172626", "1 \u00d7 Lightning Bolt  - Beta")(doc);
      swap(1, "999999", "1 \u00d7 Wonder Foil")(doc);
      line(doc, 2).querySelector(".account-product-title").textContent = "1 × Wonder Etched Foil";
    });
    expect(r.left).toEqual({ other: 1, unlisted: 1, unreadable: 1 });
    expect([r.lines.length, r.untold]).toEqual([68, 0]);
  });

  test("read a product the store no longer lists from its title, where it splits, and count it", () => {
    const r = lines(swap(1, "999999"));
    expect([r.left.unlisted, r.untold, r.lines.length]).toEqual([0, 1, 71]);
    expect(r.lines[1].id).toBe("");
  });

  test("have no price where something in the totals came off the items, or the totals do not read", () => {
    const discounted = lines((doc) => {
      doc.querySelector("dl.account-orderTotal").insertAdjacentHTML("beforeend", "<dt>Coupon Code (EXAMPLE):</dt><dd>-$10.00</dd>");
    });
    expect([discounted.unpriced, discounted.why]).toEqual([71, "a discount the lines do not show"]);
    const unknown = lines((doc) => {
      doc.querySelector("dl.account-orderTotal").insertAdjacentHTML("beforeend", "<dt>Handling:</dt><dd>$1.00</dd>");
    });
    expect([unknown.unpriced, unknown.why]).toEqual([71, 'an order with a "Handling" total']);
  });

  test("write the upload's columns, a copy's price in dollars", () => {
    const csv = it.GNB.orderCSV(lines().lines).split("\n");
    expect(csv[0]).toBe(HEADER);
    expect(csv[1]).toBe("57808,Curse of Misfortunes,Dark Ascension,056,Nonfoil,NM,3,0.72,Curse of Misfortunes (DKA-056) - Dark Ascension");
    expect(csv.length).toBe(73);
  });
});

describe("the totals", () => {
  test("are the order's, with what came off as what it took", () => {
    expect(it.GNB.totals(order())).toEqual({ subtotal: 68008, discount: 0, shipping: 0, tax: 6030, credit: 74038, grand: null });
  });

  test("are refused with a label not known, an amount that does not read, or lines that do not come to the subtotal", () => {
    expect(it.GNB.totals(order((doc) => (doc.querySelector("dl.account-orderTotal dt").textContent = "Items:"))).why).toBe('a "Items" total');
    expect(it.GNB.totals(order((doc) => (doc.querySelector("dl.account-orderTotal dd").textContent = "free"))).why).toBe('a "Subtotal" total');
    expect(it.GNB.totals(order((doc) => line(doc, 0).remove())).why).toBe("lines that do not come to its subtotal");
  });
});

describe("an invoice", () => {
  const rows = () => it.GNB.invoiceIn(it.doc(text("invoice-1000002.html")));

  test("is each line's count, SKU and title", () => {
    expect(rows().length).toBe(20);
    expect(rows()[16]).toEqual({ quantity: "1", sku: "MTG-7ED-57\u2605-F(LP)", title: "Wrath of God - Seventh Edition Foil (LP)" });
  });

  test("is none on a page without one", () => {
    expect(it.GNB.invoiceIn(it.doc("<p>Sign in</p>"))).toBe(null);
  });

  test("gives a line its SKU by title and count, and none where two rows differ", () => {
    const wrath = { title: "Wrath of God - Seventh Edition Foil (LP)", quantity: 1 };
    expect(it.GNB.invoiceSKU(rows(), wrath)).toBe("MTG-7ED-57\u2605-F(LP)");
    expect(it.GNB.invoiceSKU(rows(), { ...wrath, quantity: 2 })).toBe("");
    const twice = [...rows(), { quantity: "1", sku: "MTG-7ED-57-LP", title: wrath.title }];
    expect(it.GNB.invoiceSKU(twice, wrath)).toBe("");
    expect(it.GNB.invoiceSKU([...rows(), rows()[16]], wrath)).toBe("MTG-7ED-57\u2605-F(LP)");
  });
});

describe("an order's panel", () => {
  test("saves the order's Magic singles as CSV on the click", async () => {
    const p = mount();
    expect(p.tip()).toBe("Send this order's Magic singles to BAN, or save them as CSV");
    p.csv();
    await p.done();
    const f = await p.file();
    expect(f.name).toBe("gamenerdz-order-1000001.csv");
    expect(f.text.split("\n")[0]).toBe(HEADER);
    expect(p.heading()).toBe("GN BANner - 122 cards✓");
    expect(p.tip()).toBe("Saved gamenerdz-order-1000001.csv");
  });

  test("asks the catalogue once for every fifty products, with no cookie, and the store for nothing", async () => {
    const p = mount();
    p.csv();
    await p.done();
    expect(p.asked.length).toBe(2);
    expect(p.asked.every((u) => u.startsWith(STOREPASS + "?store_id=OvpVz0pNlL&"))).toBe(true);
    expect(p.asked.map((u) => new URL(u).searchParams.get("product_ids").split(",").length)).toEqual([50, 21]);
  });

  test("takes the catalogue's TCGplayer id only as a whole number", async () => {
    const odd = (v) => CATALOGUE.map((c) => (c.product_id === 285863 ? { ...c, product_data: { ...c.product_data, tcgplayer_productId: v } } : c));
    for (const v of ["57808", 57808.5, 0]) {
      const p = mount({ catalogue: odd(v) });
      p.csv();
      await p.done();
      expect((await p.file()).text.split("\n")[1].split(",")[0]).toBe("");
    }
  });

  test("is refused, saving nothing, where the catalogue does not answer", async () => {
    const p = mount({ catalogueFails: true });
    p.csv();
    await p.done();
    expect([p.saved.length, p.failed(), p.tip()]).toEqual([0, true, "The store's catalogue did not answer; try again"]);
  });

  test("is refused where the lines do not come to the subtotal", async () => {
    const p = mount({ body: orderBody("1000001", (doc) => line(doc, 0).remove()) });
    p.csv();
    await p.done();
    expect([p.saved.length, p.failed(), p.tip(), p.asked.length]).toEqual([0, true, "The order's lines do not come to its subtotal; nothing read", 0]);
  });

  test("says what it left out", async () => {
    const p = mount({ body: orderBody("1000001", (doc) => swap(0, "172626", "3 × Lightning Bolt  - Beta")(doc)) });
    p.csv();
    await p.done();
    expect(p.tip()).toBe("Saved gamenerdz-order-1000001.csv; left out: 1 line of other games");
  });

  test("says so when the order holds no Magic single", async () => {
    const p = mount({ catalogue: CATALOGUE.map((c) => ({ ...c, sku: "SCR-" + c.sku.slice(4) })) });
    p.csv();
    await p.done();
    expect([p.failed(), p.tip()]).toEqual([true, "No Magic singles in this order; left out: 71 lines of other games"]);
  });

  test("opens mtgban's upload on the click and hands it the CSV once the order is read", async () => {
    const p = mount();
    p.send();
    expect(p.tabs.map((t) => t.url)).toEqual(["https://mtgban.com/upload/handoff"]);
    await p.done();
    p.ready();
    await p.settle();
    const posted = p.tabs[0].posted[0].data;
    expect([posted.type, posted.rows, posted.csv.split("\n")[0]]).toEqual(["mtgban-handoff-rows", 71, HEADER]);
    expect(p.tip()).toBe("Sent 122 cards to BAN");
  });

  test("closes the tab and says why where the order cannot be read", async () => {
    const p = mount({ catalogueFails: true });
    p.send();
    await p.done();
    await p.settle();
    expect([p.tabs[0].closed, p.failed()]).toEqual([true, true]);
  });

  test("Escape while a send waits closes its tab and hands over nothing", async () => {
    const it = mount();
    it.send();
    await it.settle(500);
    it.escape();
    expect(it.tabs[0].closed).toBe(true);
    it.tabs[0].closed = false;
    it.ready();
    await it.settle(500);
    expect(it.tabs[0].posted).toEqual([]);
  });

  test("saves the CSV while a send waits, which still goes", async () => {
    const it = mount();
    it.send();
    await it.settle(500);
    it.csv();
    await it.settle(500);
    expect(it.saved.length).toBe(1);
    it.ready();
    await it.settle();
    expect(it.tabs[0].posted.length).toBe(1);
  });

  test("takes no second send while the order is read", async () => {
    const it = mount({ answer: (u) => (u.startsWith(STOREPASS) ? new Promise(() => {}) : null) });
    it.send();
    it.send();
    await it.settle();
    expect(it.tabs.length).toBe(1);
  });

  test("says so when pop-ups are blocked", async () => {
    const p = mount({ blockPopups: true });
    p.send();
    await p.done();
    await p.settle();
    expect(p.tip()).toBe("The upload page was blocked; allow pop-ups here and try again");
  });

  test("takes the SKU of a line the catalogue no longer lists from the order's invoice", async () => {
    const p = mount({ path: ORDER + "1000002", body: orderBody("1000002", null, "1000002") });
    p.csv();
    await p.done();
    const rows = (await p.file()).text.split("\n");
    expect(rows.length).toBe(22);
    expect(rows[17]).toBe(",Wrath of God,Seventh Edition,57\u2605,Foil,SP,1,166.77,Wrath of God - Seventh Edition Foil (LP)");
    expect(p.tip()).toBe("Saved gamenerdz-order-1000002.csv; 2 lines without a TCGplayer id");
    expect(p.asked.slice(1)).toEqual(["/account.php?action=print_invoice&order_id=1000002"]);
  });

  test("reads a line the catalogue no longer lists from its title where the invoice gives no SKU, and says so", async () => {
    const wrong = text("invoice-1000002.html").replace("<td class=\"ProductQuantity\">1</td><td class=\"ProductSku\">MTG-7ED", "<td class=\"ProductQuantity\">2</td><td class=\"ProductSku\">MTG-7ED");
    for (const invoice of ["<p>Not here</p>", wrong]) {
      const p = mount({
        path: ORDER + "1000002",
        body: orderBody("1000002", null, "1000002"),
        answer: (u) => (u.includes("print_invoice") ? Promise.resolve({ ok: true, status: 200, headers: { get: () => null }, text: () => Promise.resolve(invoice) }) : null),
      });
      p.csv();
      await p.done();
      expect((await p.file()).text.split("\n")[17]).toBe(",Wrath of God,Seventh Edition,,Foil,SP,1,166.77,Wrath of God - Seventh Edition Foil (LP)");
      expect(p.tip()).toBe("Saved gamenerdz-order-1000002.csv; 2 lines without a TCGplayer id; 1 line read from the title alone (no longer listed)");
    }
  });

  test("leaves a line the catalogue no longer lists out where the invoice names another game, or its title does not split", async () => {
    const other = text("invoice-1000002.html").replace("MTG-7ED-57\u2605-F(LP)", "SCR-B-N-LQDC60L6JR");
    const cases = [
      [other, null, "of other games"],
      ["<p>Not here</p>", (doc) => (line(doc, 16).querySelector(".account-product-title").textContent = "1 \u00d7 Wonder Etched Foil"), "the store no longer lists"],
    ];
    for (const [invoice, change, said] of cases) {
      const p = mount({
        path: ORDER + "1000002",
        body: orderBody("1000002", change, "1000002"),
        answer: (u) => (u.includes("print_invoice") ? Promise.resolve({ ok: true, status: 200, headers: { get: () => null }, text: () => Promise.resolve(invoice) }) : null),
      });
      p.csv();
      await p.done();
      expect(p.tip()).toContain("; left out: 1 line " + said);
      expect(p.tip()).not.toContain("title alone");
    }
  });

  test("is up on an order alone", () => {
    expect(mount().shown()).toBe(true);
    expect(mount({ path: ORDER + "abc", body: "<p></p>" }).shown()).toBe(false);
    expect(mount({ path: "/account.php?action=address_book", body: "<p></p>" }).shown()).toBe(false);
  });

  test("stops a read on Escape, saving nothing", async () => {
    let release;
    const p = mount({ answer: (u) => (u.startsWith(STOREPASS) ? new Promise((done) => (release = done)) : null) });
    p.csv();
    await p.settle();
    expect(p.busy()).toBe(true);
    p.escape();
    expect([p.busy(), p.tip()]).toEqual([false, "Send this order's Magic singles to BAN, or save them as CSV"]);
    release({ ok: true, status: 200, json: () => Promise.resolve({ products: [] }) });
    await p.settle();
    expect(p.saved.length).toBe(0);
  });
});
