// A title taken apart into the upload's columns.

import { test, expect, describe } from "bun:test";
import { mount } from "./panel.js";

const { GNB } = mount();
const split = (t) => GNB.split(t);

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

  test("reads an etched foil", () => {
    expect(split("Sol Ring (CMR-472) - Commander Legends Etched Foil")).toMatchObject({ set: "Commander Legends", finish: "Etched" });
  });

  test("is no single's without a code and a set, or with a grade it does not know", () => {
    expect(split("Wonder Etched Foil")).toBe(null);
    expect(split("Lightning Bolt  - Beta")).toBe(null);
    expect(split("Peek (10E-094) - (Showcase)")).toBe(null);
    expect(split("Peek (10E-094) - Tenth Edition (PL)")).toBe(null);
    expect(split("Peek (x) y (10E-094) - Tenth Edition")).toBe(null);
  });
});
