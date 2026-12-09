// The order list as the server sends it: each order, its lines and amounts.

import { test, expect, describe } from "bun:test";
import { mount, ORDERS, EMPTY } from "./panel.js";

const it = mount();
const G4B = it.G4B;
const card = (change) => {
  const doc = it.doc(ORDERS);
  if (change) change(doc);
  return doc;
};
const order = (change) => G4B.listIn(card(change)).orders[0];

describe("a page of the order list", () => {
  test("is each order's number, date, count, statuses, amounts in cents and lines", () => {
    expect(G4B.listIn(card())).toEqual({
      orders: [
        {
          number: "401-1000001",
          date: { year: 2026, month: 5, day: 27 },
          items: 12,
          payment: "Paid(Shopify payments)",
          fulfillment: "Fulfilled",
          subtotal: 42135,
          shipping: 322,
          grand: 42457,
          lines: [
            { variant: "1113436880911", handle: "tormods-crypt-timeshifted-foil-tsp", title: "Tormod's Crypt - Timeshifted (Foil) (TSP) - MP", quantity: 1, each: 9750 },
            { variant: "30060943802443", handle: "tireless-tribe-foil-ody", title: "Tireless Tribe (Foil) (ODY) - MP", quantity: 6, each: 3150 },
            { variant: "29411257221195", handle: "armadillo-cloak-foil-inv", title: "Armadillo Cloak (Foil) (INV) - MP", quantity: 1, each: 2325 },
            { variant: "29411257188427", handle: "armadillo-cloak-foil-inv", title: "Armadillo Cloak (Foil) (INV) - SP", quantity: 4, each: 2790 },
          ],
          unreadable: 0,
          named: true,
        },
      ],
      unreadable: 0,
    });
  });

  test("is no order past the last", () => {
    expect(G4B.listIn(it.doc(EMPTY))).toEqual({ orders: [], unreadable: 0 });
  });

  test("leaves out the placeholder the account page draws while it loads", () => {
    const got = G4B.listIn(card((doc) => doc.querySelector(".flits-order-card").classList.add("flits-skeleton-order-card")));
    expect(got).toEqual({ orders: [], unreadable: 0 });
  });

  test("counts an order whose number, date or count does not read", () => {
    const read = (change) => G4B.listIn(card(change)).unreadable;
    expect(read((doc) => (doc.querySelector(".flits-order-number").textContent = "1000001"))).toBe(1);
    expect(read((doc) => (doc.querySelector(".flits-order-date").textContent = "May 32 2026"))).toBe(1);
    expect(read((doc) => (doc.querySelector(".flits-order-date").textContent = "2026-05-27"))).toBe(1);
    expect(read((doc) => doc.querySelector('[data-flits-lang="order_page.total_items"]').parentNode.remove())).toBe(1);
  });

  test("is refused where it is not the list", () => {
    expect(() => G4B.listIn(it.doc("<form action=\"/account/login\"></form>"))).toThrow(G4B.NO_LIST);
  });
});

describe("an order", () => {
  test("counts a line whose variant, product, count or price does not read", () => {
    const item = (doc) => doc.querySelector(".flits-order-item");
    expect(order((doc) => item(doc).removeAttribute("data-flits-variant-id")).unreadable).toBe(1);
    expect(order((doc) => item(doc).querySelector("a").setAttribute("href", "/collections/x")).unreadable).toBe(1);
    expect(order((doc) => (item(doc).querySelector(".flits-product-quantity-badge").textContent = "0")).unreadable).toBe(1);
    expect(order((doc) => (item(doc).querySelector(".flits-product-price").textContent = "Free")).unreadable).toBe(1);
    expect(order((doc) => (item(doc).querySelector(".flits-product-name").textContent = "")).unreadable).toBe(1);
  });

  test("is not named where an amount carries a label it does not know, or one twice", () => {
    expect(order((doc) => doc.querySelector(".flits-price-row [data-flits-lang]").setAttribute("data-flits-lang", "order_page.discount")).named).toBe(false);
    expect(order((doc) => doc.querySelectorAll(".flits-price-row [data-flits-lang]")[1].setAttribute("data-flits-lang", "order_page.subtotal")).named).toBe(false);
  });

  test("reads whole where its lines come to its subtotal and count its items", () => {
    expect(G4B.whole(order())).toBe(true);
  });

  test("does not read whole with a line missing or unread, a count or subtotal off, or an amount not named", () => {
    expect(G4B.whole(order((doc) => doc.querySelector(".flits-order-item").remove()))).toBe(false);
    expect(G4B.whole(order((doc) => (doc.querySelector(".flits-product-price").textContent = "Free")))).toBe(false);
    expect(G4B.whole(order((doc) => (doc.querySelector('[data-flits-lang="order_page.total_items"]').nextElementSibling.textContent = "13")))).toBe(false);
    expect(G4B.whole(order((doc) => (doc.querySelector(".flits-price-row .flits-strong").textContent = "$421.36")))).toBe(false);
    expect(G4B.whole(order((doc) => doc.querySelector(".flits-price-row").remove()))).toBe(false);
    expect(G4B.whole(order((doc) => doc.querySelector(".flits-price-row [data-flits-lang]").setAttribute("data-flits-lang", "order_page.discount")))).toBe(false);
    const extra = (doc) => {
      const item = doc.querySelector(".flits-order-item").cloneNode(true);
      item.removeAttribute("data-flits-variant-id");
      doc.querySelector(".flits-line-items").appendChild(item);
    };
    expect(G4B.whole(order(extra))).toBe(false);
  });

  test("reads whole with a grand total past its subtotal and shipping, which can hold tax", () => {
    expect(G4B.whole(order((doc) => (doc.querySelector(".flits-grand-total .flits-strong").textContent = "$479.77")))).toBe(true);
  });
});

describe("a date", () => {
  test("reads as the list prints it", () => {
    expect(G4B.dateOf("May 27 2026")).toEqual({ year: 2026, month: 5, day: 27 });
    expect(G4B.dateOf("Feb 29 2028")).toEqual({ year: 2028, month: 2, day: 29 });
  });

  test("is refused past its month, or written another way", () => {
    expect([G4B.dateOf("Feb 29 2026"), G4B.dateOf("May 0 2026"), G4B.dateOf("27 May 2026"), G4B.dateOf("Mai 27 2026")]).toEqual([null, null, null, null]);
  });
});
