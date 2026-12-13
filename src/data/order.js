import { MENU } from './menu.js';

/** Flat list of every dish and drink, with the section it came from. */
export const ALL_ITEMS = MENU.flatMap((section) =>
  section.items.map((item) => ({ ...item, section: section.id, sectionTitle: section.title }))
);

export const itemByName = (name) => ALL_ITEMS.find((i) => i.name === name) || null;

/** Flatten any menu-shaped array (sections of items) into cart items. */
export function itemsFrom(sections) {
  return sections.flatMap((section) =>
    section.items.map((item) => ({
      name: item.name,
      desc: item.desc,
      price: item.price,
      veg: item.veg,
      section: section.id,
      sectionTitle: section.title,
    }))
  );
}

export const GST_RATE = 0.05;

/**
 * A guest's order: dishes and drinks with quantities, a running subtotal,
 * GST and a total. Used by the reservation sheet and by the outside kiosk, so
 * both paths build exactly the same order object.
 */
export class Cart {
  constructor(lines = [], items = null) {
    this.items = items || ALL_ITEMS;
    this.lines = new Map(); // name -> { item, qty }
    for (const line of lines) this.set(line.name, line.qty);
  }

  set(name, qty) {
    const item = this.items.find((i) => i.name === name) || null;
    if (!item) return this;
    const n = Math.max(0, Math.min(20, Math.round(qty)));
    if (n === 0) this.lines.delete(name);
    else this.lines.set(name, { item, qty: n });
    return this;
  }

  add(name, n = 1) {
    const current = this.lines.get(name);
    return this.set(name, (current ? current.qty : 0) + n);
  }

  remove(name) {
    this.lines.delete(name);
    return this;
  }

  qty(name) {
    const line = this.lines.get(name);
    return line ? line.qty : 0;
  }

  clear() {
    this.lines.clear();
    return this;
  }

  get count() {
    let n = 0;
    for (const line of this.lines.values()) n += line.qty;
    return n;
  }

  get subtotal() {
    let sum = 0;
    for (const line of this.lines.values()) sum += line.item.price * line.qty;
    return sum;
  }

  get tax() {
    return Math.round(this.subtotal * GST_RATE);
  }

  get total() {
    return this.subtotal + this.tax;
  }

  list() {
    return [...this.lines.values()].map(({ item, qty }) => ({
      name: item.name,
      qty,
      price: item.price,
      line: item.price * qty,
    }));
  }

  toJSON() {
    if (this.count === 0) return null;
    return {
      lines: this.list(),
      count: this.count,
      subtotal: this.subtotal,
      tax: this.tax,
      taxRate: GST_RATE,
      total: this.total,
    };
  }

  static fromJSON(json) {
    const cart = new Cart();
    if (!json || !Array.isArray(json.lines)) return cart;
    for (const line of json.lines) cart.set(line.name, line.qty);
    return cart;
  }
}

/** Rupee formatting used on the order summary and the ticket. */
export const inrOrder = (n) => '₹' + n.toLocaleString('en-IN');
