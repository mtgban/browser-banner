// A product line split into the upload's columns, on lines read off real
// orders: the order page's, with its Japanese, and the list's English.

import { test, expect, describe } from "bun:test";
import { mount } from "./panel.js";

const { HAB } = mount();
const cols = (title) => {
  const r = HAB.split(title);
  return [r.name, r.set, r.variant, r.finish, r.condition, r.language];
};

describe("a product line", () => {
  test("gives the English name, the set, the number, the grade and the language", () => {
    expect(cols("【EN/NM】(121)《アエリド・コンストラリ/Aerid Konstrari》[FRA] 金R")).toEqual(["Aerid Konstrari", "FRA", "121", "Nonfoil", "NM", "EN"]);
    expect(cols("【JP/NM】【Foil】《アダルト・ゴールド・ドラゴン/Adult Gold Dragon》[PWCS] 金")).toEqual(["Adult Gold Dragon", "PWCS", "", "Foil", "NM", "JP"]);
    expect(cols("【EN/SP】《Clambassadors》[UGL] 青C")).toEqual(["Clambassadors", "UGL", "", "Nonfoil", "SP", "EN"]);
  });

  test("leaves out the colour and rarity, with or without a space before them", () => {
    expect(cols("【EN/NM】《竜使いののけ者/Dragonmaster Outcast》[C19]赤R")[2]).toBe("");
    expect(cols("【EN/NM】(267)《平地/Plains》[ONE] 土地")[2]).toBe("267");
  });

  test("reads the number after the name where the page puts it there", () => {
    expect(cols("【EN/NM】【Foil】■拡張アート■《鏡細工/Mirrormade》347 [ELD-BF] 青R")).toEqual(["Mirrormade", "ELD", "347 Extended Art", "Foil", "NM", "EN"]);
  });

  test("writes each Japanese treatment as the list's English does", () => {
    const variant = (title) => cols(title)[2];
    expect(variant("【EN/NM】(350)■ショーケース■《恐れを知らぬ者、カタラ/Katara, the Fearless》[TLA-BF] 金R")).toBe("350 Showcase");
    expect(variant("【EN/NM】(310)■ボーダーレス■《冥府の掌握/Infernal Grasp》[INR] 黒U")).toBe("310 Borderless");
    expect(variant("【EN/NM】(458)■旧枠■《荒野の再生/Wilderness Reclamation》[RVR] 緑U")).toBe("458 Retro Frame");
    expect(variant("【EN/NM】【Foil】(393)■フルアート■《平地/Plains》[SLD] 土地")).toBe("393 Full-Art");
    expect(variant("【EN/NM】(267)■ファイレクシア語■《平地/Plains》[ONE] 土地")).toBe("267 Phyrexian");
    expect(variant("【EN/NM】【金枠】《紅蓮地獄/Pyroclasm》[WC01] 赤 Antoine Ruel(209)(SB)")).toBe("209 Gold Frame SB Antoine Ruel");
  });

  test("reads a stamped promo as a promo pack's, in either language", () => {
    expect(cols("【EN/NM】【Foil】(116)■プロモスタンプ付■《タルモゴイフ/Tarmogoyf》[FRA] 緑R")).toEqual(["Tarmogoyf", "FRA", "116 Promo Pack", "Foil", "NM", "EN"]);
    expect(cols("【EN/NM】(241)■プロモスタンプ付■《孤立した礼拝堂/Isolated Chapel》[Pスタンプ_DOM] 土地R").slice(1, 3)).toEqual(["DOM", "241 Promo Pack"]);
    expect(cols("【EN/NM】(280)■Promo Stamped■《Restless Anchorage》[P Stamped_LCI]").slice(1, 3)).toEqual(["LCI", "280 Promo Pack"]);
  });

  test("files a reprint with the planeswalker symbol under The List, by its own set and number", () => {
    expect(cols("【EN/NM】(MOM-334)《ラバブリンクの英雄、オーシオン/Orthion, Hero of Lavabrink》[PWシンボル付き再版] 赤R").slice(0, 3)).toEqual(["Orthion, Hero of Lavabrink", "The List", "MOM-334"]);
    expect(cols("【EN/NM】(JMP-41)《平地/Plains》(SLD構築済み)[PWシンボル付き再版] 土地").slice(1, 3)).toEqual(["The List", "JMP-41"]);
  });

  test("takes a promo's set from its parentheses where the brackets hold only the promo mark", () => {
    expect(cols("【EN/NM】【Foil】《真紅の混沌、カーネイジ/Carnage, Crimson Chaos》(スタンダード・ショーダウン)[流星マーク] 金").slice(1, 3)).toEqual(["Showdown Promo", ""]);
    expect(cols("【EN/SP】【Foil】《渋面の溶岩使い/Grim Lavamancer》(ジャッジ褒賞)[DCIマーク] 赤")[1]).toBe("Judge Foil");
    expect(cols("【EN/NM】■フルアート■《荒地/Wastes》(WPNプロモ)[流星マーク] 土地").slice(1, 3)).toEqual(["WPN Promo", "Full-Art"]);
  });

  test("reads a promo set's suffix as its promo set, and any other as the set's own", () => {
    expect(cols("【EN/SP】【Foil】《深根の勇者/Deeproot Champion》(Convention)[XLN-P] 緑").slice(1, 3)).toEqual(["PXLN", "Convention"]);
    expect(cols("【EN/SP】【Foil】(ギリシャ語)《探索するフェルダグリフ/Questing Phelddagrif》(プレリリース)[PLS-P] 金").slice(1, 3)).toEqual(["PPLS", "Prerelease"]);
    expect(cols("【EN/NM】【銀幕・Foil】(409)《祖先の怒り/Ancestral Anger》[DBL-VOW] 赤C").slice(1, 4)).toEqual(["DBL", "409 Silver Screen", "Foil"]);
    expect(cols("【EN/NM】(657)■拡張アート■《犠牲/Victimize》[CMR-BF] 黒U")[1]).toBe("CMR");
  });

  test("tells a special foil, and an etched one, from a plain foil", () => {
    expect(cols("【EN/NM】【サージ・Foil】(257)■ボーダーレス■《この上なくよぼよぼな年より鳥/Most Decrepit Old Bird》[HOB-BF] 青R").slice(2, 4)).toEqual(["257 Surge Borderless", "Foil"]);
    expect(cols("【EN/NM】【エッチング・Foil】(611)《恭しき霊能者、サリズ/Thalisse, Reverent Medium》[CMR-BF] 金U").slice(2, 4)).toEqual(["611 Etched", "Etched"]);
    expect(cols("【EN/NM】【Foil Etched】(135)《Kiora, Sovereign of the Deep》[MAT-BF]").slice(2, 4)).toEqual(["135 Etched", "Etched"]);
    expect(cols("【EN/NM】【SurgeFoil】(913)《Terramorphic Expanse》[WHO]").slice(2, 4)).toEqual(["913 SurgeFoil", "Foil"]);
  });

  test("names a card by its first face, or by the first of two names", () => {
    expect(cols("【EN/NM】【Foil】(174)《絡み爪の人狼/Tangleclaw Werewolf》/《繊維質の絡み屋/Fibrous Entangler》[EMN] 緑U").slice(0, 3)).toEqual(["Tangleclaw Werewolf", "EMN", "174"]);
    expect(cols("【EN/NM】(024)■ボーダーレス■《Rashel, Fist of Torm》//《Xenk, Paladin Unbroken》[SLX] 白").slice(0, 3)).toEqual(["Rashel, Fist of Torm", "SLX", "024 Borderless"]);
  });

  test("keeps a word it does not know, and says so", () => {
    const r = HAB.split("【EN/NM】■謎の印■《Opt》[INV] 青C");
    expect([r.variant, r.unread]).toEqual(["謎の印", true]);
    expect(HAB.split("【EN/NM】(121)《アエリド・コンストラリ/Aerid Konstrari》[FRA] 金R").unread).toBe(false);
  });

  test("gives no name to a line without one", () => {
    expect(HAB.split("【EN/NM】[FRA]").name).toBe("");
  });
});
