// A single's title into the upload's columns.

import { test, expect, describe } from "bun:test";
import { mount } from "./panel.js";

const { JEB } = mount();
const split = (title) => JEB.split(title);

describe("a title", () => {
  test("is the name, the last group's set, the other groups' variant, the grade and finish", () => {
    expect(split("Shadow of the Second Sun (Retro Frame) (Modern Horizons 3) Near Mint")).toEqual({
      name: "Shadow of the Second Sun",
      set: "Modern Horizons 3",
      variant: "Retro Frame",
      finish: "Nonfoil",
      condition: "NM",
      language: "",
    });
    expect(split("Green Slime (The List) Light Play")).toMatchObject({ name: "Green Slime", set: "The List", variant: "", condition: "SP" });
    expect(split("Torgal, Clive's Companion - Yoshimaru, Ever Faithful (MagicCon: Las Vegas 2025) (Promos: Unique and Miscellaneous) Near Mint Foil")).toMatchObject({
      name: "Torgal, Clive's Companion - Yoshimaru, Ever Faithful",
      set: "Promos: Unique and Miscellaneous",
      variant: "MagicCon: Las Vegas 2025",
      finish: "Foil",
    });
  });

  test("takes each grade to the upload's word", () => {
    const grade = (word) => split("Duress (7th Edition) " + word).condition;
    expect(["Near Mint", "Light Play", "Medium Play", "Heavy Play", "Damaged / Poor"].map(grade)).toEqual(["NM", "SP", "MP", "HP", "PO"]);
  });

  test("reads an etched foil, by its finish or its variant, and says so in both", () => {
    expect(split("Sol Ring (Etched) (Commander Legends) Near Mint Foil")).toMatchObject({ finish: "Etched", variant: "Etched" });
    expect(split("Sol Ring (Commander Legends) Near Mint Etched Foil")).toMatchObject({ finish: "Etched", variant: "Etched" });
    expect(split("Sol Ring (Borderless) (Commander Legends) Near Mint Etched Foil").variant).toBe("Borderless Etched");
    expect(split("Sol Ring (Foil Etched) (Commander Legends) Near Mint Etched Foil").variant).toBe("Foil Etched");
  });

  test("reads a language after the finish", () => {
    expect(split("Counterspell (Ice Age) Near Mint Foil Japanese")).toMatchObject({ finish: "Foil", language: "Japanese", condition: "NM" });
  });

  test("keeps a group nested in another whole", () => {
    expect(split("Swinging Ship (4-6) (Unfinity) Near Mint Foil")).toMatchObject({ name: "Swinging Ship", variant: "4-6", set: "Unfinity" });
    expect(split("Erase (Not the Urza's Legacy One) (Unhinged) Near Mint")).toMatchObject({ name: "Erase", set: "Unhinged" });
    expect(split("Card (Note (inner)) (Set) Near Mint")).toMatchObject({ name: "Card", variant: "Note (inner)", set: "Set" });
  });

  test("takes a World Championship Decks card's year and player apart from its name", () => {
    expect(split("Ball Lightning - 1998 Ben Rubin (5ED) (World Championship Decks) Medium Play")).toMatchObject({
      name: "Ball Lightning",
      set: "World Championship Decks 1998",
      variant: "Ben Rubin 5ED",
      condition: "MP",
    });
  });

  test("drops the joiner a gift's title starts with", () => {
    expect(split("\u200dLightning Bolt (Magic 2010) Near Mint").name).toBe("Lightning Bolt");
  });

  test("is no single's without a set, or with a grade it does not know", () => {
    for (const bad of ["Marvel Super Heroes Bundle (50% off)", "Lightning Bolt Near Mint", "(Magic 2010) Near Mint", "Bolt (Magic 2010) New", "Bolt (Magic 2010) Medium Play Minus", "Bolt Magic 2010) Near Mint", "Bolt) (Magic 2010) Near Mint"]) {
      expect([bad, split(bad)]).toEqual([bad, null]);
    }
  });
});
