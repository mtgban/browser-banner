// A single's product and variant into the upload's columns.

import { test, expect, describe } from "bun:test";
import { mount, PRODUCTS } from "./panel.js";

const it = mount();
const G4B = it.G4B;
const record = (handle, change) => {
  const p = JSON.parse(JSON.stringify(PRODUCTS[handle]));
  if (change) change(p);
  return G4B.recordOf(p);
};
const variant = (handle, grade) => String(PRODUCTS[handle].variants.find((v) => v.title === grade).id);
const split = (handle, grade, change) => G4B.split(record(handle, change), variant(handle, grade));

describe("a single", () => {
  test("is its tag's TCGplayer id, the title's name and set, and its SKU's number and finish", () => {
    expect(split("armadillo-cloak-foil-inv", "SP")).toEqual({
      card: { id: "7421", name: "Armadillo Cloak", set: "INV", number: "229", finish: "Foil", condition: "SP", language: "" },
    });
  });

  test("takes each grade from its variant, near mint's SKU with no suffix", () => {
    const grades = PRODUCTS["deadapult-foil-pls"].variants.map((v) => [v.title, G4B.split(record("deadapult-foil-pls"), String(v.id)).card.condition]);
    expect(grades).toEqual([["NM", "NM"], ["SP", "SP"], ["MP", "MP"], ["HP", "HP"], ["DMG", "DMG"]]);
  });

  test("is nonfoil by the SKU's N, and its set the title's promo code", () => {
    expect(split("yarok-the-desecrated-promo-pack-pm20", "NM").card).toEqual({ id: "193478", name: "Yarok, the Desecrated", set: "PM20", number: "220", finish: "", condition: "NM", language: "" });
    expect(split("ajani-unyielding-prerelease-promo-foil-paer", "NM").card.set).toBe("PAER");
  });

  test("keeps a number's letter and drops what follows an underscore", () => {
    expect(split("giant-tortoise-light-arn", "SP").card.number).toBe("015L");
    expect(split("davriel-rogue-shadowmage-japanese-alternate-art-foil-war", "SP").card).toEqual({
      id: "189006", name: "Davriel, Rogue Shadowmage", set: "WAR", number: "083", finish: "Foil", condition: "SP", language: "Japanese",
    });
  });

  test("is etched by the SKU's E", () => {
    expect(split("deadapult-foil-pls", "NM", (p) => p.variants.forEach((v) => (v.sku = v.sku.replace(/^MTGF/, "MTGE")))).card.finish).toBe("Etched Foil");
  });

  test("takes its set from the SKU where the title closes on none", () => {
    expect(split("deadapult-foil-pls", "NM", (p) => (p.title = "Deadapult (Foil)")).card.set).toBe("PLS");
  });

  test("takes its language from a tag where the title names none", () => {
    expect(split("deadapult-foil-pls", "NM", (p) => p.tags.push("Language_German")).card.language).toBe("German");
    expect(split("deadapult-foil-pls", "NM", (p) => p.tags.push("Language_English")).card.language).toBe("");
  });

  test("has no TCGplayer id without one tag, or with two", () => {
    expect(split("deadapult-foil-pls", "NM", (p) => (p.tags = [])).card.id).toBe("");
    expect(split("deadapult-foil-pls", "NM", (p) => p.tags.push("TCG_1")).card.id).toBe("");
  });
});

describe("a line left out", () => {
  test("is another game's product", () => {
    expect(split("deadapult-foil-pls", "NM", (p) => (p.type = "Pokemon Singles"))).toEqual({ left: "other" });
  });

  test("is a one-off listing, its SKU naming no printing", () => {
    expect(split("deadapult-foil-pls", "NM", (p) => p.variants.forEach((v) => (v.sku = "MTG-999-123")))).toEqual({ left: "oneoff" });
  });

  test("is a variant the product does not hold, a grade not known, or a SKU whose suffix is not its grade", () => {
    expect(G4B.split(record("deadapult-foil-pls"), "1")).toEqual({ left: "unreadable" });
    expect(split("deadapult-foil-pls", "SP", (p) => p.variants.forEach((v) => (v.title = v.title === "SP" ? "SP+" : v.title)))).toEqual({ left: "unreadable" });
    expect(split("deadapult-foil-pls", "SP", (p) => p.variants.forEach((v) => (v.sku = v.sku.replace(/SP$/, ""))))).toEqual({ left: "unreadable" });
    expect(split("deadapult-foil-pls", "NM", (p) => p.variants.forEach((v) => (v.sku = v.sku.replace(/059/, "059 ")))).left).toBe("unreadable");
  });
});

describe("a product", () => {
  test("is refused without a title, variants or tags", () => {
    expect([G4B.recordOf(null), G4B.recordOf({ title: "x", variants: [] }), G4B.recordOf({ variants: [], tags: [] })]).toEqual([null, null, null]);
  });

  test("of every fixture splits", () => {
    const left = Object.entries(PRODUCTS).flatMap(([h, p]) => p.variants.filter((v) => G4B.split(G4B.recordOf(p), String(v.id)).left).map((v) => h + " " + v.title));
    expect(left).toEqual([]);
  });
});
