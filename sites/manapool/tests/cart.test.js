// The cart: Remove seller and Only this seller at the right of each
// seller's row, Remove above each item's Save for later, a reminder in each
// Tracked shipping option, and Put back on the panel.

import { test, expect, describe } from "bun:test";
import { mountCart } from "./cart.js";

const ALL = ["Grim Guardian", "Pinnacle Monk // Mystic Peak", "Alloy Myr", "Pyrrhic Revival"];

describe("the cart", () => {
  const grim = (quantitySelected) => ({ entry: { inventoryId: "inv-1", quantitySelected }, seller: { slug: "seller-a", name: "Seller A" }, item: { name: "Grim Guardian" } });

  test("puts Remove seller and Only this seller at the right of each seller's row, and back after a redraw", async () => {
    const it = mountCart();
    expect(it.rows()).toBe(3);
    expect([...it.doc.querySelector(".ban-seller").querySelectorAll("button")].map((b) => b.textContent)).toEqual(["Remove seller", "Only this seller"]);
    for (const row of it.doc.querySelectorAll(".ban-seller")) {
      expect(row.parentElement.className).toContain("justify-between");
      expect(row.parentElement.lastElementChild === row).toBe(true);
    }
    expect([...it.doc.querySelector(".ban-seller").children].map((b) => b.className)).toEqual(["ban-remove", "ban-only"]);
    it.doc.querySelector(".ban-seller").remove();
    await it.settle(600);
    expect(it.rows()).toBe(3);
    expect(it.back().disabled).toBe(true);
    expect(it.tip()).toBe("Beside each seller: Remove seller, or Only this seller to set the others aside; on each item: Remove");
  });

  test("puts Remove on a line of its own above each item's Save for later, and back after a redraw", async () => {
    const it = mountCart();
    const lines = () => [...it.doc.querySelectorAll(".ban-item")];
    expect(lines().length).toBe(4);
    for (const line of lines()) {
      expect([...line.children].map((b) => b.textContent)).toEqual(["Remove"]);
      expect([...line.nextElementSibling.querySelectorAll("button")].pop().textContent).toBe("Save for later");
    }
    lines()[0].remove();
    await it.settle(600);
    expect(lines().length).toBe(4);
    expect(it.doc.querySelector("li").querySelectorAll(".ban-item").length).toBe(1);
  });

  test("reminds that Tracked is picked for 15 or more cards, after its note or, where it is the only option, its price", async () => {
    const it = mountCart();
    const notes = () => [...it.doc.querySelectorAll(".ban-ship")];
    expect(notes().map((n) => n.textContent)).toEqual(["picked for 15 or more cards", "picked for 15 or more cards"]);
    const [choice, only] = notes();
    expect(choice.parentElement.firstChild.textContent).toBe("usually faster");
    expect(choice.parentElement === choice.closest("label").lastElementChild).toBe(true);
    expect(only.previousElementSibling.textContent).toBe("$6.49");
    expect(only.closest("label").textContent).toContain("Tracked");
    const letter = [...it.doc.querySelectorAll("label")].find((l) => l.textContent.includes("Letter"));
    expect(letter.querySelector(".ban-ship")).toBe(null);
    notes()[0].remove();
    await it.settle(600);
    expect(notes().length).toBe(2);
    expect(it.doc.querySelector("label + label").querySelectorAll(".ban-ship").length).toBe(1);
  });

  test("an item's Remove takes out that item alone, through ManaPool's own list, and sets nothing aside", async () => {
    const it = mountCart();
    it.removeItem("Pinnacle Monk // Mystic Peak");
    await it.settle(400);
    expect(it.names()).toEqual(["Grim Guardian", "Alloy Myr", "Pyrrhic Revival"]);
    expect(it.stored()).toEqual(["inv-1", "inv-3", "inv-4"]);
    expect(it.stash()).toBe(null);
    expect(it.tip()).toBe("Removed Pinnacle Monk // Mystic Peak from Seller A");
  });

  test("an item's Remove answers ManaPool's list unseen, until the list is gone, and a list opened after shows", async () => {
    const it = mountCart({ listLinger: 300 });
    it.removeItem("Alloy Myr");
    await it.settle(2);
    expect(it.list()).toBe(null);
    await it.settle(8);
    expect(it.list()).toEqual({ seen: false, reached: false });
    await it.settle(190);
    expect(it.names()).toEqual(["Grim Guardian", "Pinnacle Monk // Mystic Peak", "Pyrrhic Revival"]);
    expect(it.done()).toBe(true);
    expect(it.list()).toEqual({ seen: false, reached: false });
    await it.settle(200);
    expect(it.list()).toBe(null);
    it.open("Grim Guardian");
    await it.settle(10);
    expect(it.list()).toEqual({ seen: true, reached: true });
  });

  test("an item's Remove works on an item ManaPool redrew by copying it, and names its own seller", async () => {
    const it = mountCart();
    it.redraw("Seller B");
    it.removeItem("Alloy Myr");
    await it.settle(400);
    expect(it.names()).toEqual(["Grim Guardian", "Pinnacle Monk // Mystic Peak", "Pyrrhic Revival"]);
    expect(it.tip()).toBe("Removed Alloy Myr from Seller B");
  });

  test("coming back to the cart, an item's Remove takes it out once", async () => {
    const it = mountCart();
    it.visit("/cards");
    await it.settle(600);
    it.visit("/cart");
    await it.settle(600);
    it.removeItem("Pyrrhic Revival");
    await it.settle(400);
    expect(it.names()).toEqual(["Grim Guardian", "Pinnacle Monk // Mystic Peak", "Alloy Myr"]);
    expect(it.failed()).toBe(false);
    expect(it.tip()).toBe("Removed Pyrrhic Revival from Seller C");
  });

  test("an item's Remove does nothing while a run is going", async () => {
    const it = mountCart();
    it.press("Seller A", "Remove seller");
    it.removeItem("Alloy Myr");
    await it.settle(400);
    expect(it.names()).toEqual(["Alloy Myr", "Pyrrhic Revival"]);
    expect(it.tip()).toBe("Removed 2 items from Seller A");
  });

  test("goes in the name's box where the page draws no row across", () => {
    const it = mountCart();
    const row = it.doc.querySelector(".justify-between");
    row.className = "";
    it.doc.querySelector("main").className = "justify-between";
    it.doc.querySelectorAll(".ban-seller").forEach((r) => r.remove());
    expect(it.window.MPB.sellers(it.doc)[0].header === it.doc.querySelector("h3").parentElement).toBe(true);
  });

  test("Remove seller takes out that seller's items alone, through ManaPool's own list, and sets nothing aside", async () => {
    const it = mountCart();
    it.press("Seller A", "Remove seller");
    await it.settle(400);
    expect(it.names()).toEqual(["Alloy Myr", "Pyrrhic Revival"]);
    expect(it.stored()).toEqual(["inv-3", "inv-4"]);
    expect(it.stash()).toBe(null);
    expect(it.tip()).toBe("Removed 2 items from Seller A");
  });

  test("Remove seller takes the items ManaPool shows now, after a redraw of them", async () => {
    const it = mountCart();
    it.redraw("Seller A");
    it.press("Seller A", "Remove seller");
    await it.settle(400);
    expect(it.names()).toEqual(["Alloy Myr", "Pyrrhic Revival"]);
    expect(it.tip()).toBe("Removed 2 items from Seller A");
  });

  test("Put back waits for ManaPool to sync, and keeps what was set aside until it does", async () => {
    const it = mountCart({ noSync: true });
    it.press("Seller B", "Only this seller");
    await it.settle(500);
    it.back().click();
    await it.settle(500);
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("ManaPool has not synced the cart yet; keep its tab in front, then Put back again");
    expect(it.stash().items.length).toBe(3);
    expect(it.back().disabled).toBe(false);
  });

  test("a second Put back, once ManaPool has synced, reports what came back", async () => {
    const it = mountCart({ noSync: true });
    it.press("Seller B", "Only this seller");
    await it.settle(500);
    it.back().click();
    await it.settle(500);
    it.focused();
    it.back().click();
    await it.settle(200);
    expect(it.tip()).toBe("Put back 3 items");
    expect(it.names().sort()).toEqual(["Alloy Myr", "Grim Guardian", "Pinnacle Monk // Mystic Peak", "Pyrrhic Revival"]);
    expect(it.stash()).toBe(null);
  });

  test("Only this seller sets every other seller's items aside, each with its listing and seller", async () => {
    const it = mountCart();
    it.press("Seller B", "Only this seller");
    await it.settle(500);
    expect(it.names()).toEqual(["Alloy Myr"]);
    expect(it.stored()).toEqual(["inv-3"]);
    const stash = it.stash();
    expect(stash.items.map((s) => [s.entry.inventoryId, s.entry.quantitySelected, s.seller.name, s.item.name, s.item.set, s.item.tags])).toEqual([
      ["inv-1", 1, "Seller A", "Grim Guardian", "Journey into Nyx", "Foil LP"],
      ["inv-2", 1, "Seller A", "Pinnacle Monk // Mystic Peak", "Modern Horizons 3", "NM"],
      ["inv-4", 1, "Seller C", "Pyrrhic Revival", "Eventide", "Foil LP"],
    ]);
    expect(it.tip()).toBe("Set aside 3 items from 2 other sellers; only Seller B is left to check out");
    expect(it.word()).toBe("3 in stash");
    expect(it.back().disabled).toBe(false);
  });

  test("Put back returns the set-aside listings to the cart, from their own sellers", async () => {
    const it = mountCart();
    it.press("Seller B", "Only this seller");
    await it.settle(500);
    it.back().click();
    await it.settle(400);
    expect(it.names().sort()).toEqual([...ALL].sort());
    expect(it.stored().sort()).toEqual(["inv-1", "inv-2", "inv-3", "inv-4"]);
    expect(it.stash()).toBe(null);
    expect(it.tip()).toBe("Put back 3 items");
    expect(it.back().disabled).toBe(true);
    // As ManaPool's own add queues them: listing, quantity, source, touched.
    expect(it.announced.at(-1)).toEqual([["inv-1", 1, null, true], ["inv-2", 1, null, true], ["inv-4", 1, null, true]]);
  });

  test("Put back leaves out a listing the cart already holds", async () => {
    const it = mountCart({ stash: { items: [{ entry: { inventoryId: "inv-1", quantitySelected: 1 }, seller: { slug: "seller-a", name: "Seller A" }, item: { name: "Grim Guardian" } }] } });
    it.back().click();
    await it.settle(400);
    // In the cart once, and counted as back: it is there to check out.
    expect(it.stored()).toEqual(["inv-1", "inv-2", "inv-3", "inv-4"]);
    expect(it.announced.at(-1)).toEqual([]);
    expect(it.tip()).toBe("Put back 1 item");
  });

  test("a listing set aside again is in stash once, with the larger quantity", async () => {
    const it = mountCart({ stash: { items: [grim(3)] } });
    it.press("Seller B", "Only this seller");
    await it.settle(500);
    expect(it.stash().items.map((s) => [s.entry.inventoryId, s.entry.quantitySelected])).toEqual([["inv-1", 3], ["inv-2", 1], ["inv-4", 1]]);
    expect(it.word()).toBe("3 in stash");
    it.back().click();
    await it.settle(400);
    expect(it.announced.at(-1).map((c) => c.slice(0, 2))).toEqual([["inv-1", 3], ["inv-2", 1], ["inv-4", 1]]);
    expect(it.stored().sort()).toEqual(["inv-1", "inv-2", "inv-3", "inv-4"]);
    expect(it.tip()).toBe("Put back 3 items");
  });

  test("a stash that holds a listing twice puts it back once", async () => {
    const it = mountCart({ stash: { items: [grim(1), grim(2)] } });
    expect(it.word()).toBe("1 in stash");
    it.removeItem("Grim Guardian");
    await it.settle(500);
    it.back().click();
    await it.settle(400);
    expect(it.announced.at(-1).map((c) => c.slice(0, 2))).toEqual([["inv-1", 2]]);
    expect(it.stored().filter((id) => id === "inv-1").length).toBe(1);
  });

  test("Put back names a listing that sold out meanwhile, and its seller", async () => {
    const it = mountCart({ soldOut: ["Pyrrhic Revival"] });
    it.press("Seller B", "Only this seller");
    await it.settle(500);
    it.back().click();
    await it.settle(400);
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("Put back 2 items; no longer listed: Pyrrhic Revival from Seller C");
  });

  test("what was set aside is still there on coming back to the cart", () => {
    const it = mountCart({ stash: { items: [{ entry: { inventoryId: "inv-9", quantitySelected: 2 }, seller: { slug: "s", name: "Seller Z" }, item: { name: "X" } }] } });
    expect(it.word()).toBe("1 in stash");
    expect(it.back().disabled).toBe(false);
  });

  test("Clear forgets what is in stash once asked, and leaves the cart alone", async () => {
    const it = mountCart();
    it.press("Seller B", "Only this seller");
    await it.settle(500);
    const asks = [];
    it.window.confirm = (text) => (asks.push(text), true);
    expect(it.tip()).toBe("Set aside 3 items from 2 other sellers; only Seller B is left to check out");
    expect(it.clear().disabled).toBe(false);
    it.clear().click();
    expect(asks).toEqual(["Forget the 3 items in stash? The cart is left as it is."]);
    expect(it.stash()).toBe(null);
    expect(it.names()).toEqual(["Alloy Myr"]);
    expect(it.stored()).toEqual(["inv-3"]);
    expect(it.word()).toBe("");
    expect(it.tip()).toBe("Cleared 3 items from stash");
    expect(it.done()).toBe(true);
    expect(it.back().disabled).toBe(true);
    expect(it.clear().disabled).toBe(true);
  });

  test("Clear after a Put back still waiting on the sync leaves what it wrote in the cart", async () => {
    const it = mountCart({ noSync: true });
    it.press("Seller B", "Only this seller");
    await it.settle(500);
    it.back().click();
    await it.settle(500);
    const asks = [];
    it.window.confirm = (text) => (asks.push(text), true);
    it.clear().click();
    expect(asks).toEqual(["Forget the 3 items in stash? The cart is left as it is."]);
    expect(it.stash()).toBe(null);
    expect(it.stored().sort()).toEqual(["inv-1", "inv-2", "inv-3", "inv-4"]);
  });

  test("Clear keeps the stash when the question is turned down", () => {
    const stash = { items: [{ entry: { inventoryId: "inv-9", quantitySelected: 2 }, seller: { slug: "s", name: "Seller Z" }, item: { name: "X" } }] };
    const it = mountCart({ stash });
    it.window.confirm = () => false;
    it.clear().click();
    expect(it.stash()).toEqual(stash);
    expect(it.word()).toBe("1 in stash");
    expect(it.clear().disabled).toBe(false);
  });

  test("Clear is off with nothing in stash, and while a run goes", async () => {
    expect(mountCart().clear().disabled).toBe(true);
    const it = mountCart({ noSync: true });
    it.press("Seller B", "Only this seller");
    await it.settle(500);
    it.back().click();
    expect(it.clear().disabled).toBe(true);
    await it.settle(500);
    expect(it.clear().disabled).toBe(false);
  });

  test("an item ManaPool does not take out stops the run and says which", async () => {
    const it = mountCart({ refuse: ["Pinnacle Monk // Mystic Peak"] });
    it.press("Seller A", "Remove seller");
    await it.settle(600);
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("ManaPool did not take out Pinnacle Monk // Mystic Peak; 1 item taken out before it");
    expect(it.names()).toEqual(["Pinnacle Monk // Mystic Peak", "Alloy Myr", "Pyrrhic Revival"]);
  });

  test("Only this seller takes nothing out when an item's seller cannot be read", async () => {
    const it = mountCart();
    const link = [...it.doc.querySelectorAll("h3 a")].find((a) => a.textContent === "Seller C");
    link.replaceWith("Seller C");
    it.press("Seller B", "Only this seller");
    await it.settle(500);
    expect(it.names()).toEqual(ALL);
    expect(it.stash()).toBe(null);
    expect(it.failed()).toBe(true);
    expect(it.tip()).toBe("The seller of 1 item could not be read, so nothing was set aside; reload the page");
  });

  test("Only this seller takes nothing out when that seller is not on the page", async () => {
    const it = mountCart();
    const only = it.doc.querySelector(".ban-seller .ban-only");
    [...it.doc.querySelectorAll('a[href$="/seller-a"]')].forEach((a) => a.setAttribute("href", "https://manapool.com/shop/seller-z"));
    only.click();
    await it.settle(500);
    expect(it.names()).toEqual(ALL);
    expect(it.tip()).toBe("The cart shows nothing from Seller A now; reload the page");
  });

  test("an item is read before ManaPool empties it", async () => {
    const it = mountCart({ empties: true });
    it.press("Seller B", "Only this seller");
    await it.settle(500);
    expect(it.stash().items.map((s) => s.item.name)).toEqual(["Grim Guardian", "Pinnacle Monk // Mystic Peak", "Pyrrhic Revival"]);
  });

  test("an item that leaves after its time still goes in stash", async () => {
    const it = mountCart({ answer: 100 });
    it.window.MPB.WAIT = 20;
    it.press("Seller B", "Only this seller");
    await it.settle(50);
    expect(it.tip()).toBe("ManaPool did not take out Grim Guardian; 0 items taken out before it");
    expect(it.stash()).toBe(null);
    await it.settle(200);
    expect(it.stash().items.map((s) => [s.entry.inventoryId, s.item.name])).toEqual([["inv-1", "Grim Guardian"]]);
    expect(it.tip()).toBe("ManaPool did not take out Grim Guardian in time, but has since; 0 items taken out before it");
    expect(it.word()).toBe("1 in stash");
    expect(it.back().disabled).toBe(false);
  });

  test("a listing that leaves with its item still on the page is not taken for it", async () => {
    const it = mountCart({ refuse: ["Grim Guardian"] });
    it.press("Seller B", "Only this seller");
    await it.settle(300);
    expect(it.failed()).toBe(true);
    const cart = JSON.parse(it.window.localStorage.getItem("manapool-cart"));
    cart.cart.entries = cart.cart.entries.filter((e) => e.inventoryId !== "inv-4");
    it.window.localStorage.setItem("manapool-cart", JSON.stringify(cart));
    await it.settle(300);
    expect(it.stash()).toBe(null);
  });

  test("an item that leaves late during a Put back is in stash after it", async () => {
    const it = mountCart({ answer: 100, noSync: true, stash: { items: [{ ...grim(1), entry: { inventoryId: "inv-9", quantitySelected: 1 } }] } });
    it.window.MPB.WAIT = 20;
    it.press("Seller B", "Only this seller");
    await it.settle(50);
    it.back().click();
    await it.settle(150);
    it.focused();
    await it.settle(300);
    expect(it.stash().items.map((s) => s.entry.inventoryId)).toEqual(["inv-1"]);
  });

  test("an item removed after it did not leave in time is not put in stash", async () => {
    const it = mountCart({ answer: 100 });
    it.window.MPB.WAIT = 20;
    it.press("Seller B", "Only this seller");
    await it.settle(50);
    expect(it.failed()).toBe(true);
    it.window.MPB.WAIT = 1000;
    const item = [...it.doc.querySelectorAll("li")].find((li) => li.textContent.includes("Grim Guardian"));
    item.querySelector(".ban-item button").click();
    await it.settle(1000);
    expect(it.names()).not.toContain("Grim Guardian");
    expect(it.stash()).toBe(null);
    expect(it.tip()).toBe("Removed Grim Guardian from Seller A");
  });

  test("a cart that lost two listings at once stops the run and says so", async () => {
    const it = mountCart({ takes: ["Pyrrhic Revival"] });
    it.press("Seller B", "Only this seller");
    await it.settle(400);
    expect(it.stash()).toBe(null);
    expect(it.tip()).toBe("ManaPool's cart lost more than Grim Guardian at once; check what is left in it; 0 items taken out before it");
  });

  test("a list with no remove is closed again, and the run stops", async () => {
    const it = mountCart({ noRemove: ["Grim Guardian"] });
    // The Escape that closes the list is the extension's own, not a stop.
    const words = [];
    it.doc.addEventListener("keydown", (event) => event.key === "Escape" && words.push(it.word()));
    it.press("Seller A", "Remove seller");
    await it.settle(400);
    expect(words).toEqual(["removing"]);
    expect(it.tip()).toBe("ManaPool offered no remove for Grim Guardian; 0 items taken out before it");
    expect(it.doc.querySelector('[role="listbox"]') === null).toBe(true);
    expect(it.names()).toEqual(ALL);
  });

  test("Only this seller takes items out through a quantity list that is a select, and Put back returns them", async () => {
    const it = mountCart({ select: true });
    it.press("Seller B", "Only this seller");
    await it.settle(500);
    expect(it.picks).toEqual([["Grim Guardian", "remove"], ["Pinnacle Monk // Mystic Peak", "remove"], ["Pyrrhic Revival", "remove"]]);
    expect(it.stored()).toEqual(["inv-3"]);
    expect(it.stash().items.map((s) => s.entry.inventoryId)).toEqual(["inv-1", "inv-2", "inv-4"]);
    expect(it.done()).toBe(true);
    it.back().click();
    await it.settle(500);
    expect(it.stored().sort()).toEqual(["inv-1", "inv-2", "inv-3", "inv-4"]);
    expect(it.stash()).toBe(null);
  });

  test("a select with no remove is left as it is, and the run stops", async () => {
    const it = mountCart({ select: true, noRemove: ["Grim Guardian"] });
    it.press("Seller A", "Remove seller");
    await it.settle(400);
    expect(it.tip()).toBe("ManaPool offered no remove for Grim Guardian; 0 items taken out before it");
    expect(it.picks).toEqual([]);
    expect(it.names()).toEqual(ALL);
  });

  test("takes the next item as soon as the last is out of the stored cart, its list still on the page", async () => {
    const it = mountCart({ linger: 400 });
    const before = it.doc.querySelectorAll("li").length;
    it.press("Seller A", "Remove seller");
    await it.until(() => it.stored().length <= 2);
    expect(it.stored()).toEqual(["inv-3", "inv-4"]);
    // Neither item has left the page yet, so nothing waited for that.
    expect(it.doc.querySelectorAll("li").length).toBe(before);
    // Nor does the run end before they have.
    await it.settle(100);
    expect(it.tip()).not.toBe("Removed 2 items from Seller A");
    await it.settle(600);
    expect(it.tip()).toBe("Removed 2 items from Seller A");
  });

  test("Escape stops between items", async () => {
    const it = mountCart({ answer: 100 });
    it.press("Seller A", "Remove seller");
    await it.settle(50);
    it.escape();
    await it.settle(500);
    expect(it.names()).toEqual(["Pinnacle Monk // Mystic Peak", "Alloy Myr", "Pyrrhic Revival"]);
  });

  test("Escape while an item is being set aside leaves the panel ready, with that item in stash", async () => {
    const it = mountCart({ answer: 100, linger: 300 });
    it.press("Seller B", "Only this seller");
    await it.settle(50);
    it.escape();
    expect(it.word()).toBe("stopping");
    expect(it.back().disabled).toBe(true);
    await it.settle(100);
    expect(it.stored()).toEqual(["inv-2", "inv-3", "inv-4"]);
    expect(it.word()).toBe("stopping");
    await it.settle(500);
    expect(it.stash().items.map((s) => s.entry.inventoryId)).toEqual(["inv-1"]);
    expect(it.word()).toBe("1 in stash");
    expect(it.back().disabled).toBe(false);
    expect(it.clear().disabled).toBe(false);
    it.back().click();
    await it.settle(400);
    expect(it.stored().sort()).toEqual(["inv-1", "inv-2", "inv-3", "inv-4"]);
  });

  test("no other run starts before the removal Escape stopped is answered", async () => {
    const it = mountCart({ answer: 100 });
    it.press("Seller B", "Only this seller");
    await it.settle(50);
    it.escape();
    it.removeItem("Pyrrhic Revival");
    await it.settle(500);
    expect(it.stored()).toEqual(["inv-2", "inv-3", "inv-4"]);
  });

  test("leaving the cart takes the panel and the seller buttons away", async () => {
    const it = mountCart();
    it.visit("/cards");
    await it.settle(600);
    expect(it.shown()).toBe(false);
    expect(it.rows()).toBe(0);
    expect(it.doc.querySelectorAll(".ban-item").length).toBe(0);
    expect(it.doc.querySelectorAll(".ban-ship").length).toBe(0);
  });
});
