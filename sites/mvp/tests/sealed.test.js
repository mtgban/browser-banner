// src/sealed.js: an order's Magic sealed products, their names and CSV.

import { test, expect, describe } from "bun:test";
import { mount, text } from "./panel.js";

const { MVPB, doc } = mount();
const order = (id) => MVPB.orderIn(doc(text("order-" + id + ".html")), id);
const HEADER = "Name,Set,Condition,Quantity,Price,MVP Title,MVP Item";

describe("sealedName", () => {
  test("takes the store's flags, brand and pack count off a title", () => {
    const names = {
      "* FIRST FLASH * MTG The Hobbit Collector Booster Box - 12 packs": "The Hobbit Collector Booster Box",
      "* FIRST FLASH * MTG Magic Duskmourn: House of Horror Nightmare Bundle - 9 packs": "Duskmourn: House of Horror Nightmare Bundle",
      "* FIRST FLASH * Magic Bloomburrow Prerelease Pack Kit - 6 Booster Packs": "Bloomburrow Prerelease Pack Kit",
      "* ALLOCATED UNIT * MTG Magic Commander Legends Draft Booster Box - 24 packs": "Commander Legends Draft Booster Box",
      "* ALLOCATED * FIRST FLASH * MTG Magic Modern Horizons 2 Set Booster Box - 30 packs": "Modern Horizons 2 Set Booster Box",
      "* FIRST FLASH * MTG Magic The Gathering Commander Legends - Both Commander Decks": "Commander Legends - Both Commander Decks",
      "* FIRST FLASH * MTG Magic   Adventures in the Forgotten Realms Collector Booster Box - 12 packs": "Adventures in the Forgotten Realms Collector Booster Box",
      "MTG Magic the Gathering ALLIANCES Booster Box - 45 packs / 12 cards": "ALLIANCES Booster Box",
      "MTG Magic Mystery Booster Box *LIMITED FIRST_FLASH PRICE*": "Mystery Booster Box",
      "* FIRST FLASH * MTG Magic Bloomburrow Starter Kit : 2 decks of 60 cards": "Bloomburrow Starter Kit : 2 decks of 60 cards",
    };
    for (const [title, name] of Object.entries(names)) {
      expect(MVPB.sealedName(title)).toBe(name);
    }
  });

  test("keeps Magic where it is part of the set's name", () => {
    expect(MVPB.sealedName("* FIRST FLASH * MTG Magic Origins Booster Box - 36 packs")).toBe("Magic Origins Booster Box");
    expect(MVPB.sealedName("MTG Magic 2015 Core Set Booster Box - 36 packs")).toBe("Magic 2015 Core Set Booster Box");
    expect(MVPB.sealedName("MTG Magic the Gathering Magic 2010 Booster Box")).toBe("Magic 2010 Booster Box");
    expect(MVPB.sealedName("MTG Magic 2019 Holiday Box")).toBe("2019 Holiday Box");
  });

  test("leaves a name that starts with The alone", () => {
    expect(MVPB.sealedName("MTG The Hobbit Bundle")).toBe("The Hobbit Bundle");
  });
});

describe("orderLines", () => {
  test("gives each Magic sealed product at the price each the order lists", () => {
    const got = MVPB.orderLines(order("ORDW9000007"));
    expect(got.lines.map((l) => [l.name, l.quantity, l.price])).toEqual([
      ["Bloomburrow Play Booster Box & Bundle", 1, 14796],
      ["Bloomburrow Collector Booster Box", 2, 18596],
      ["Bloomburrow Commander Decks - 4 unit Case", 1, 11681],
      ["Bloomburrow Prerelease Pack Kit", 1, 2394],
      ["Bloomburrow Starter Kit : 2 decks of 60 cards", 1, 1381],
    ]);
    expect(got.left).toEqual({ singles: 0, other: 0, unreadable: 0 });
    // The order's lines come to less than it does, as the store gives them.
    expect(got.short).toEqual({ lines: 67444, total: 68118 });
  });

  test("counts what was ordered, shipped or not", () => {
    expect(MVPB.orderLines(order("ORDW9000018")).lines.map((l) => l.quantity)).toEqual([2, 2, 3, 1]);
  });

  test("passes over a shipment's line", () => {
    const got = MVPB.orderLines(order("ORDW9000019"));
    expect(got.lines.map((l) => l.sku)).toEqual(["CGM20ZNRSETX"]);
    expect(got.left).toEqual({ singles: 0, other: 0, unreadable: 0 });
    expect(got.short).toBe(null);
  });

  test("leaves out singles, which name no set", () => {
    const got = MVPB.orderLines(order("ORDT9000008"));
    expect(got.lines).toEqual([]);
    expect(got.left.singles).toBe(1);
  });

  test("leaves out the products of other games, and a priced shipment", () => {
    const o = order("ORDW9000001");
    o.lines.push({ sku: "CGPKMN25BBX", title: "Pokemon Booster Box", ordered: 2, price: 100, total: 200 });
    o.lines.push({ sku: "GENERALADDSHIP", title: "SHIPMENT", ordered: 1, price: 500, total: 500 });
    expect(MVPB.orderLines(o).left).toEqual({ singles: 0, other: 3, unreadable: 0 });
  });

  test("counts a line that does not read, or names nothing, as unreadable", () => {
    const o = order("ORDW9000001");
    o.lines.push(null, { sku: "CGM26HOBBND", title: "* FIRST FLASH * MTG Magic ", ordered: 1, price: 100, total: 100 });
    const got = MVPB.orderLines(o);
    expect(got.left.unreadable).toBe(2);
    expect(got.lines.length).toBe(1);
  });

  test("says where the lines do not come to the order's total", () => {
    expect(MVPB.orderLines(order("ORDW9000006")).short).toEqual({ lines: 11752, total: 11870 });
  });

  test("says where the lines that read do not come to the order's items or total", () => {
    const unread = order("ORDW9000006");
    unread.lines[0] = null;
    expect(MVPB.orderLines(unread)).toMatchObject({ short: { lines: 0, total: 11870 }, miscounted: { lines: 0, total: 2 } });
    const missing = order("ORDW9000018");
    missing.lines.shift();
    expect(MVPB.orderLines(missing)).toMatchObject({ short: { lines: 68069, total: 74013 }, miscounted: { lines: 6, total: 8 } });
    const unsaid = order("ORDW9000006");
    unsaid.total = null;
    unsaid.count = null;
    expect(MVPB.orderLines(unsaid)).toMatchObject({ short: { lines: 11752, total: null }, miscounted: { lines: 2, total: null } });
    const whole = MVPB.orderLines(order("ORDW9000018"));
    expect([whole.short, whole.miscounted]).toEqual([null, null]);
  });
});

describe("orderCSV", () => {
  test("names each product with no set, sealed, with the store's own title and SKU", () => {
    const csv = MVPB.orderCSV(MVPB.orderLines(order("ORDW9000006")).lines).split("\n");
    expect(csv[0]).toBe(HEADER);
    expect(csv[1]).toBe("Duskmourn: House of Horror Nightmare Bundle,,Sealed,2,58.76,* FIRST FLASH * MTG Magic Duskmourn: House of Horror Nightmare Bundle - 9 packs,CGM24DSKNBNDL");
    expect(csv.length).toBe(3);
  });

  test("quotes what needs quoting", () => {
    const csv = MVPB.orderCSV([{ name: 'Box, "A"', title: "-x", sku: "CGM20X", quantity: 1, price: 5 }]).split("\n");
    expect(csv[1]).toBe('"Box, ""A""",,Sealed,1,0.05,\'-x,CGM20X');
  });
});
