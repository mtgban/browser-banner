// A title taken apart into the upload's columns.

import { test, expect, describe } from "bun:test";
import { mount } from "./panel.js";

const { GNB } = mount();
const split = (t, sku) => GNB.split(t, sku);

describe("a title", () => {
  test("is name, set, number and finish, Near Mint where it names no grade", () => {
    expect(split("Curse of Misfortunes (DKA-056) - Dark Ascension")).toEqual({
      name: "Curse of Misfortunes",
      set: "Dark Ascension",
      number: "056",
      variant: "056",
      finish: "Nonfoil",
      condition: "NM",
    });
    expect(split("Spelltithe Enforcer (GPT-018) - Guildpact Foil")).toMatchObject({ set: "Guildpact", finish: "Foil" });
  });

  test("keeps the words before the code and after the set in Variant, with the number", () => {
    expect(split("Felothar the Steadfast (Borderless) (TDC-004) - Commander: Tarkir: Dragonstorm")).toMatchObject({
      name: "Felothar the Steadfast",
      set: "Commander: Tarkir: Dragonstorm",
      variant: "004 Borderless",
    });
    expect(split("Robe of the Archmagi (CLB-566) - Commander Legends: Battle for Baldur's Gate: (Extended Art) Foil")).toMatchObject({
      set: "Commander Legends: Battle for Baldur's Gate",
      variant: "566 Extended Art",
      finish: "Foil",
    });
    expect(split("Greater Auramancy (WOT-004) - Wilds of Eldraine: Enchanting Tales: (Showcase) (Borderless)")).toMatchObject({
      set: "Wilds of Eldraine: Enchanting Tales",
      variant: "004 Showcase Borderless",
    });
    expect(split("Sol Ring (PIP-887) - Fallout (Borderless) Foil")).toMatchObject({ set: "Fallout", variant: "887 Borderless", finish: "Foil" });
  });

  test("takes the number whole, letters and all, and the name with what it joins", () => {
    expect(split("Baleful Strix (LIST-PCA-82) - The List")).toMatchObject({ name: "Baleful Strix", set: "The List", number: "PCA-82" });
    expect(split("Welcoming Vampire (MEDIA-46★) - Innistrad: Crimson Vow Promos Foil")).toMatchObject({ number: "46★", set: "Innistrad: Crimson Vow Promos" });
    expect(split("Unholy Annex // Ritual Chamber (PPDSK-118P) - Duskmourn: House of Horror Promos Foil")).toMatchObject({ name: "Unholy Annex // Ritual Chamber", number: "118P" });
    expect(split("The Monstrous Serpent - Koma, Cosmos Serpent (Borderless) (TLE-051) - Avatar: The Last Airbender: Eternal-Legal Foil")).toMatchObject({
      name: "The Monstrous Serpent - Koma, Cosmos Serpent",
      set: "Avatar: The Last Airbender: Eternal-Legal",
    });
  });

  test("takes each grade to the upload's word", () => {
    expect(split("Ertai, the Corrupted (PLS-107★) - Planeshift Foil (LP)")).toMatchObject({ set: "Planeshift", finish: "Foil", condition: "SP" });
    expect(split("Peek (10E-094) - Tenth Edition (MP)").condition).toBe("MP");
    expect(split("Peek (10E-094) - Tenth Edition (HP)").condition).toBe("HP");
    expect(split("Peek (10E-094) - Tenth Edition (NM)").condition).toBe("NM");
  });

  test("reads an etched foil, and says so in the variant", () => {
    expect(split("Sol Ring (CMR-472) - Commander Legends Etched Foil")).toMatchObject({ set: "Commander Legends", finish: "Etched", number: "472", variant: "472 Etched" });
    expect(split("Sol Ring (CMR-472) - Commander Legends: (Etched) Etched Foil").variant).toBe("472 Etched");
  });

  test("takes a title with no code's number from its SKU, where that is a single's", () => {
    expect(split("Wrath of God - Seventh Edition Foil (LP)", "MTG-7ED-57\u2605-F(LP)")).toEqual({
      name: "Wrath of God",
      set: "Seventh Edition",
      number: "57\u2605",
      variant: "57\u2605",
      finish: "Foil",
      condition: "SP",
    });
    expect(split("Ertai, the Corrupted - Planeshift Foil", "MTG-PLS-107\u2605-F-LP")).toMatchObject({ number: "107\u2605" });
    expect(split("Peek - Tenth Edition (Showcase)", "MTG-10E-094-AB12CD34EF")).toMatchObject({ set: "Tenth Edition", variant: "094 Showcase", finish: "Nonfoil" });
  });

  test("reads a title with no code and no SKU known, with no number", () => {
    expect(split("Wrath of God - Seventh Edition Foil (LP)", null)).toEqual({
      name: "Wrath of God",
      set: "Seventh Edition",
      number: "",
      variant: "",
      finish: "Foil",
      condition: "SP",
    });
    expect(split("Peek - Tenth Edition (Showcase)", null)).toMatchObject({ number: "", variant: "Showcase" });
    expect(split("Peek (10E-094) - Tenth Edition", null)).toMatchObject({ number: "094" });
    expect(split("Wonder Etched Foil", null)).toBe(null);
  });

  test("is no single's with no code and a SKU that names no single's number", () => {
    expect(split("Wrath of God - Seventh Edition Foil")).toBe(null);
    expect(split("Baleful Strix - The List", "MTG-PLST-PCA-82-CHEXTLKQSB")).toBe(null);
    expect(split("Lightning Bolt - Beta", "SCR-B-N-LQDC60L6JR")).toBe(null);
    expect(split("Bloomburrow - Play Booster Box", "MTG-BLB-PBB")).toBe(null);
    expect(split("Wrath of God (Foil) - Seventh Edition", "MTG-7ED-57\u2605-F(LP)")).toBe(null);
    expect(split("Wrath of God - Seventh Edition", "MTG-7ED-57\u2605-F(LP")).toBe(null);
  });

  test("is no single's without a code and a set, or with a grade it does not know", () => {
    expect(split("Wonder Etched Foil")).toBe(null);
    expect(split("Lightning Bolt  - Beta")).toBe(null);
    expect(split("Peek (10E-094) - (Showcase)")).toBe(null);
    expect(split("Peek (10E-094) - Tenth Edition (PL)")).toBe(null);
    expect(split("Peek (x) y (10E-094) - Tenth Edition")).toBe(null);
  });
});
