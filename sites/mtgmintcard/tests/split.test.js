// A product name split into the columns mtgban's upload reads.

import { test, expect, describe } from "bun:test";
import { mount } from "./panel.js";

const { MMCB } = mount({ here: "" });
const split = (title) => MMCB.split(title);

describe("split", () => {
  test("takes a plain name whole", () => {
    expect(split("Duskmantle Guildmage")).toEqual({ name: "Duskmantle Guildmage", variant: "", grade: "", cut: false });
  });

  test("puts each parentheses' words in the variant, in order", () => {
    expect(split("Lightning Axe (Retro Frame)").variant).toBe("Retro Frame");
    expect(split("Island (441) (Retro Frame)")).toEqual({ name: "Island", variant: "441 Retro Frame", grade: "", cut: false });
  });

  test("reads the grade in the last parentheses, and nowhere else", () => {
    expect(split("Aladdin (SP)")).toEqual({ name: "Aladdin", variant: "", grade: "SP", cut: false });
    expect(split("Thragtusk (Retro Frame) (Played)")).toEqual({ name: "Thragtusk", variant: "Retro Frame", grade: "Played", cut: false });
    expect(split("Thragtusk (SP) (Retro Frame)")).toEqual({ name: "Thragtusk", variant: "SP Retro Frame", grade: "", cut: false });
  });

  test("joins a card's faces, their words each once", () => {
    expect(split("Human Soldier Token (020) // Emblem Tamiyo (020)")).toEqual({ name: "Human Soldier Token // Emblem Tamiyo", variant: "020", grade: "", cut: false });
  });

  test("reads a Japanese name by the English one in its first parentheses", () => {
    expect(split("憎悪に歪む者、オブ・ニクシリス (Ob Nixilis, the Hate-Twisted (Alternate Art))")).toEqual({
      name: "Ob Nixilis, the Hate-Twisted",
      variant: "Alternate Art",
      grade: "",
      cut: false,
    });
  });

  test("spaces parentheses written against the name", () => {
    expect(split("Boneyard Lurker(Showcase)").variant).toBe("Showcase");
  });

  test("says where the page cut the name short", () => {
    expect(split("Human Soldier Token (020) // Emblem Tamiyo, Field Researcher (02").cut).toBe(true);
    expect(split("Wrenn and Seven (Borderless) (Extended Art) (Showcase) (Foil Etched Ex").cut).toBe(true);
    expect(split("A Name Sixty Three Characters Long That Ends Without Parenthesis").cut).toBe(true);
    expect(split("Jace, the Mind Sculptor (Borderless) (Extended Art) (Showcase)").cut).toBe(false);
  });

  test("counts a name cut right after a closing parenthesis, but not after its grade", () => {
    const of = (length, end) => "A".repeat(length - end.length) + end;
    expect(split(of(63, " (Borderless)")).cut).toBe(true);
    expect(split(of(64, " (Borderless)")).cut).toBe(true);
    expect(split(of(62, " (Borderless)")).cut).toBe(false);
    expect(split(of(65, " (Borderless)")).cut).toBe(false);
    expect(split(of(64, " (Borderless) (SP)"))).toMatchObject({ grade: "SP", cut: false });
    expect(split(of(62, "(Borderless)")).cut).toBe(false);
  });

  test("reads no name with words after its parentheses", () => {
    expect(split("Island (441) Retro").name).toBe("");
  });
});
