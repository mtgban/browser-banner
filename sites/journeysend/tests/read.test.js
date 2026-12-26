// An order's page as the account app draws it.

import { test, expect, describe } from "bun:test";
import { mount, orderBody } from "./panel.js";

const read = (n, change) => {
  const it = mount();
  return it.JEB.orderIn(it.doc(orderBody(n, change)));
};

// headed is change(doc) adding the row of column headers the app shows above
// the lines, as read from a page of 2026-12-22.
const headed = (d) => {
  const row = d.createElement("div");
  row.setAttribute("role", "row");
  for (const words of ["Product image", "Description", "Price"]) {
    const cell = d.createElement("div");
    cell.setAttribute("role", "columnheader");
    cell.textContent = words;
    row.appendChild(cell);
  }
  d.querySelector('[role="table"]').prepend(row);
};

// unlinked is change(doc) removing a line's product link but not its cell,
// as the app shows a product the shop has no page for.
const unlinked = (d) => {
  const link = d.querySelector('a[href*="/products/"]');
  link.replaceWith(...link.childNodes);
};

describe("an order's page", () => {
  test("is its number and its lines: title, product, copies, price each, before and after discounts", () => {
    const order = read("100001");
    expect(order.number).toBe("100001");
    expect(order.unreadable).toBe(0);
    expect(order.lines).toEqual([
      {
        title: "Torgal, Clive's Companion - Yoshimaru, Ever Faithful (MagicCon: Las Vegas 2025) (Promos: Unique and Miscellaneous) Near Mint Foil",
        handle: "torgal-clives-companion-yoshimaru-ever-faithful-magiccon-las-vegas-2025-promos-unique-and-miscellaneous-near-mint-foil",
        quantity: 2,
        each: 6799,
        total: 13598,
        paid: 12240,
      },
      {
        title: "Fatal Push (Secret Lair Showdown) Near Mint Foil",
        handle: "fatal-push-secret-lair-showdown-near-mint-foil",
        quantity: 1,
        each: 12400,
        total: 12400,
        paid: 11160,
      },
    ]);
  });

  test("reads every saved order's lines to its subtotal", () => {
    expect(read("100002").lines.length).toBe(37);
    expect(read("100003").lines.length).toBe(54);
    const curse = read("100002").lines.find((l) => l.title.startsWith("Curse of Misfortunes"));
    expect([curse.quantity, curse.each, curse.total]).toEqual([10, 50, 500]);
  });

  test("with no tables yet, or no subtotal, is no order", () => {
    const it = mount();
    expect(() => it.JEB.orderIn(it.doc("<h2>Order #1</h2>"))).toThrow(it.JEB.NO_ORDER);
    const bare = (d) => [...d.querySelectorAll('[role="rowheader"]')].find((h) => h.textContent.includes("Subtotal")).parentNode.remove();
    expect(() => read("100003", bare)).toThrow(it.JEB.NO_ORDER);
  });

  test("is refused where the lines drawn are fewer than the subtotal's items", () => {
    const it = mount();
    expect(() => read("100003", (d) => d.querySelector('[role="row"]').remove())).toThrow(it.JEB.SHORT(53, 54));
  });

  test("is refused where the lines do not come to the subtotal", () => {
    const it = mount();
    const change = (d) => {
      const cell = [...d.querySelectorAll('[role="rowheader"]')].find((h) => h.textContent.includes("Subtotal")).parentNode.querySelector('[role="cell"]');
      cell.textContent = "$128.86";
    };
    expect(() => read("100003", change)).toThrow(it.JEB.UNEVEN);
  });

  test("counts a row whose count or price does not read, and does not hold it to the subtotal", () => {
    const order = read("100003", (d) => {
      d.querySelector('[role="row"] [role="cell"]').querySelector("a div div div").lastChild.textContent = "many";
    });
    expect(order.unreadable).toBe(1);
    expect(order.lines.length).toBe(53);
  });

  test("does not count the column headers as a line, and still checks the lines against the subtotal", () => {
    const it = mount();
    const order = read("100003", headed);
    expect([order.unreadable, order.lines.length]).toEqual([0, 54]);
    const short = (d) => {
      d.querySelector('[role="row"]').remove();
      headed(d);
    };
    expect(() => read("100003", short)).toThrow(it.JEB.SHORT(53, 54));
  });

  test("reads a line with no product link, and still checks the lines against the subtotal", () => {
    const it = mount();
    const order = read("100003", unlinked);
    expect([order.unreadable, order.lines.length, order.lines[0].handle]).toEqual([0, 54, ""]);
    const short = (d) => {
      const rows = d.querySelector('[role="table"]').querySelectorAll('[role="row"]');
      rows[rows.length - 1].remove();
      unlinked(d);
    };
    expect(() => read("100003", short)).toThrow(it.JEB.SHORT(53, 54));
  });

  test("holds a row priced Free to the subtotal's items, not its amount", () => {
    const it = mount();
    const free = (d) => {
      [...d.querySelectorAll('[role="row"]')][0].querySelectorAll('[role="cell"]')[2].textContent = "Free";
    };
    const order = read("100003", free);
    expect([order.unreadable, order.lines.length]).toEqual([1, 53]);
    const short = (d) => {
      free(d);
      const rows = d.querySelector('[role="table"]').querySelectorAll('[role="row"]');
      rows[rows.length - 1].remove();
    };
    expect(() => read("100003", short)).toThrow(it.JEB.SHORT(53, 54));
  });

  test("holds the lines that read to the subtotal where one does not", () => {
    const it = mount();
    const priced = (words) => (d) => {
      d.querySelector('[role="row"]').querySelectorAll('[role="cell"]')[2].textContent = words;
    };
    expect(read("100003").short).toBe(null);
    expect(read("100001", priced("soon")).short).toEqual({ lines: 11160, subtotal: 23400 });
    // A free line leaves the others to come to the whole of it.
    const free = (d) => {
      const row = d.querySelector('[role="row"]');
      const gift = row.cloneNode(true);
      gift.querySelectorAll('[role="cell"]')[2].textContent = "Free";
      row.before(gift);
      const head = [...d.querySelectorAll('[role="rowheader"]')].find((h) => h.textContent.includes("Subtotal"));
      head.textContent = "Subtotal · 5 items";
    };
    expect(read("100001", free)).toMatchObject({ unreadable: 1, short: null });
    const over = (d) => {
      priced("soon")(d);
      [...d.querySelectorAll('[role="rowheader"]')].find((h) => h.textContent.includes("Subtotal")).parentNode.querySelector('[role="cell"]').textContent = "$100.00";
    };
    expect(() => read("100001", over)).toThrow(it.JEB.UNEVEN);
  });

  test("is drawn whole by pressing Show more until it goes", async () => {
    const it = mount({ page: 10 });
    expect(it.lines()).toBe(10);
    const done = it.JEB.expand(it.window.document, () => true);
    await it.settle(5000);
    expect(await done).toBe(true);
    expect(it.lines()).toBe(54);
  });

  test("is refused where Show more draws nothing", async () => {
    const it = mount({ grow: false });
    it.JEB.MORE_WAIT = 2000;
    it.csv();
    await it.done();
    expect(it.tip()).toBe("The order's other lines did not load; reload the page and try again");
  });
});
