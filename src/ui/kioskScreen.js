/**
 * The live face of an outlet's self-order kiosk: a portrait canvas drawn
 * straight onto the touchscreen mesh in the scene. Home -> menu -> token, with
 * the cart, quantities and running total on the screen itself, so the guest
 * works the machine where it stands instead of in a full-screen overlay.
 *
 * Taps arrive as normalised texture coordinates from the picker and are matched
 * against the regions recorded during the last draw.
 */

const W = 640;
const H = 1024;

const C = {
  paper: '#f1efe9',
  ink: '#1d1a16',
  dim: '#6f6659',
  line: '#e6e0d4',
  card: '#faf8f4',
  veg: '#1c8a3c',
  nonveg: '#b3202a',
};

const inr = (n) => '₹' + n.toLocaleString('en-IN');

import { loadBrandLogo, drawLogoContained } from '../data/brandLogos.js';

export class KioskScreen {
  constructor(outlet) {
    this.outlet = outlet;
    this.state = 'home';
    this.cart = new Map(); // item id -> qty
    this.token = null;
    this.order = null;
    this.regions = [];

    this.canvas = document.createElement('canvas');
    this.canvas.width = W;
    this.canvas.height = H;
    this.ctx = this.canvas.getContext('2d');
    this.logo = null;
    this.draw();
    loadBrandLogo(outlet.id, (img) => {
      this.logo = img;
      this.draw();
    });
  }

  // ---- cart maths -------------------------------------------------------
  get items() {
    return this.outlet.menu;
  }

  get count() {
    let n = 0;
    for (const q of this.cart.values()) n += q;
    return n;
  }

  get subtotal() {
    let s = 0;
    for (const [id, q] of this.cart) {
      const item = this.items.find((m) => m.id === id);
      if (item) s += item.price * q;
    }
    return s;
  }

  get lines() {
    const out = [];
    for (const [id, q] of this.cart) {
      const item = this.items.find((m) => m.id === id);
      if (item) out.push({ name: item.title, qty: q, price: item.price, amount: item.price * q });
    }
    return out;
  }

  // ---- tap handling -----------------------------------------------------
  /** u, v are texture coordinates (0..1, v up). Returns true if handled. */
  tap(u, v) {
    const x = u * W;
    const y = (1 - v) * H;
    // topmost region wins, so later buttons can sit over earlier rows
    for (let i = this.regions.length - 1; i >= 0; i--) {
      const r = this.regions[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        r.action();
        return true;
      }
    }
    return false;
  }

  start() {
    this.state = 'menu';
    this.draw();
  }

  add(id, delta = 1) {
    const next = Math.max(0, (this.cart.get(id) || 0) + delta);
    if (next === 0) this.cart.delete(id);
    else this.cart.set(id, next);
    this.draw();
  }

  place() {
    if (this.count === 0) return;
    const subtotal = this.subtotal;
    const gst = Math.round(subtotal * 0.05);
    this.order = { lines: this.lines, subtotal, gst, total: subtotal + gst };
    this.token = this.outlet.name.slice(0, 2).toUpperCase() + '-' + String(Math.floor(Math.random() * 900) + 100);
    this.state = 'token';
    this.draw();
  }

  reset() {
    this.cart.clear();
    this.order = null;
    this.token = null;
    this.state = 'home';
    this.draw();
  }

  // ---- drawing ----------------------------------------------------------
  region(x, y, w, h, action) {
    this.regions.push({ x, y, w, h, action });
  }

  draw() {
    const ctx = this.ctx;
    this.regions = [];
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 0, W, H);

    // brand header
    ctx.fillStyle = this.outlet.accent;
    ctx.fillRect(0, 0, W, 118);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    if (this.logo) {
      drawLogoContained(ctx, this.logo, 24, 14, 250, 90);
      ctx.fillStyle = '#ffffff';
      ctx.font = '500 24px Inter, system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('Self-order', W - 28, 60);
      ctx.textAlign = 'left';
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 38px Inter, system-ui, sans-serif';
      ctx.fillText(this.outlet.name, 32, 50);
      ctx.font = '500 22px Inter, system-ui, sans-serif';
      ctx.fillText('Self-order', 32, 90);
    }

    if (this.state === 'home') this.drawHome();
    else if (this.state === 'menu') this.drawMenu();
    else this.drawToken();

    if (this.texture) this.texture.needsUpdate = true;
  }

  drawHome() {
    const ctx = this.ctx;
    ctx.fillStyle = C.ink;
    ctx.font = '700 42px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Order here', 32, 190);
    ctx.fillStyle = C.dim;
    ctx.font = '500 24px Inter, system-ui, sans-serif';
    ctx.fillText('Touch the button to start', 32, 236);

    // three featured items
    const featured = this.items.slice(0, 3);
    featured.forEach((item, i) => {
      const y = 290 + i * 128;
      ctx.fillStyle = C.card;
      ctx.fillRect(28, y, W - 56, 112);
      ctx.strokeStyle = C.line;
      ctx.lineWidth = 2;
      ctx.strokeRect(28, y, W - 56, 112);
      ctx.fillStyle = item.veg ? C.veg : C.nonveg;
      ctx.fillRect(52, y + 26, 18, 18);
      ctx.fillRect(56, y + 30, 10, 10);
      ctx.fillStyle = C.ink;
      ctx.font = '600 27px Inter, system-ui, sans-serif';
      ctx.fillText(item.title.slice(0, 24), 88, y + 40);
      ctx.fillStyle = C.dim;
      ctx.font = '500 20px Inter, system-ui, sans-serif';
      ctx.fillText(item.note.slice(0, 30), 88, y + 74);
      ctx.fillStyle = C.ink;
      ctx.font = '700 28px Inter, system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(inr(item.price), W - 52, y + 56);
      ctx.textAlign = 'left';
    });

    // start button
    const bx = 48;
    const by = 760;
    const bw = W - 96;
    const bh = 110;
    ctx.fillStyle = this.outlet.accent2 || this.outlet.accent;
    this.roundRect(bx, by, bw, bh, 55);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 42px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Start order', W / 2, by + bh / 2 + 2);
    ctx.textAlign = 'left';
    this.region(bx, by, bw, bh, () => this.start());

    ctx.fillStyle = C.dim;
    ctx.font = '500 20px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Card and UPI accepted at the counter', W / 2, 930);
    ctx.textAlign = 'left';
  }

  drawMenu() {
    const ctx = this.ctx;
    const top = 140;
    const rowH = 72;
    const items = this.items;

    items.forEach((item, i) => {
      const y = top + i * rowH;
      const qty = this.cart.get(item.id) || 0;
      ctx.fillStyle = i % 2 ? '#f6f3ec' : C.card;
      ctx.fillRect(0, y, W, rowH);
      ctx.fillStyle = item.veg ? C.veg : C.nonveg;
      ctx.fillRect(28, y + 24, 16, 16);
      ctx.fillRect(31, y + 27, 10, 10);
      ctx.fillStyle = C.ink;
      ctx.font = '600 24px Inter, system-ui, sans-serif';
      ctx.fillText(item.title.slice(0, 22), 60, y + 34);
      ctx.fillStyle = C.dim;
      ctx.font = '500 18px Inter, system-ui, sans-serif';
      ctx.fillText(inr(item.price), 60, y + 58);

      // stepper: minus, qty, plus
      const my = y + 8;
      if (qty > 0) {
        ctx.fillStyle = '#efeade';
        this.roundRect(392, my, 58, 56, 10);
        ctx.fill();
        ctx.fillStyle = C.ink;
        ctx.font = '700 34px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('−', 421, my + 30);
        ctx.fillText(String(qty), 490, my + 30);
        ctx.textAlign = 'left';
        this.region(392, my, 58, 56, () => this.add(item.id, -1));
      }
      ctx.fillStyle = this.outlet.accent;
      this.roundRect(518, my, 94, 56, 10);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 34px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('+', 565, my + 30);
      ctx.textAlign = 'left';
      this.region(518, my, 94, 56, () => this.add(item.id, 1));
    });

    // bottom bar with the running total
    const by = H - 150;
    ctx.fillStyle = '#241f1a';
    ctx.fillRect(0, by, W, 150);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 24px Inter, system-ui, sans-serif';
    ctx.fillText(this.count + (this.count === 1 ? ' item' : ' items'), 32, by + 44);
    ctx.font = '700 36px Inter, system-ui, sans-serif';
    ctx.fillText(inr(this.subtotal), 32, by + 96);
    ctx.fillStyle = C.dim;
    ctx.font = '500 17px Inter, system-ui, sans-serif';
    ctx.fillText('+ GST at the counter', 32, by + 126);

    const px = 330;
    const py = by + 34;
    const pw = W - px - 28;
    const ph = 82;
    ctx.fillStyle = this.count ? (this.outlet.accent2 || this.outlet.accent) : '#4a443c';
    this.roundRect(px, py, pw, ph, 18);
    ctx.fill();
    ctx.fillStyle = this.count ? '#1d1a16' : '#9b948a';
    ctx.font = '700 30px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Place order', px + pw / 2, py + ph / 2 + 2);
    ctx.textAlign = 'left';
    if (this.count) this.region(px, py, pw, ph, () => this.place());

    // back to the home screen
    ctx.fillStyle = C.dim;
    ctx.font = '500 19px Inter, system-ui, sans-serif';
    ctx.fillText('Start over', 32, by - 16);
    this.region(24, by - 34, 140, 36, () => this.reset());
  }

  drawToken() {
    const ctx = this.ctx;
    const o = this.order || { lines: [], subtotal: 0, gst: 0, total: 0 };

    ctx.fillStyle = C.dim;
    ctx.font = '600 22px Inter, system-ui, sans-serif';
    ctx.fillText('Order placed', 32, 180);
    ctx.fillStyle = C.ink;
    ctx.font = '700 64px Inter, system-ui, sans-serif';
    ctx.fillText(this.token || '', 32, 250);
    ctx.fillStyle = C.dim;
    ctx.font = '500 22px Inter, system-ui, sans-serif';
    ctx.fillText('Show this at the counter', 32, 296);

    let y = 360;
    for (const line of o.lines.slice(0, 6)) {
      ctx.fillStyle = C.ink;
      ctx.font = '600 24px Inter, system-ui, sans-serif';
      ctx.fillText(line.qty + ' × ' + line.name.slice(0, 20), 32, y);
      ctx.textAlign = 'right';
      ctx.fillText(inr(line.amount), W - 32, y);
      ctx.textAlign = 'left';
      y += 44;
    }
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(32, y + 8);
    ctx.lineTo(W - 32, y + 8);
    ctx.stroke();
    y += 52;
    ctx.fillStyle = C.dim;
    ctx.font = '500 22px Inter, system-ui, sans-serif';
    ctx.fillText('Subtotal', 32, y);
    ctx.textAlign = 'right';
    ctx.fillText(inr(o.subtotal), W - 32, y);
    ctx.textAlign = 'left';
    y += 40;
    ctx.fillText('GST 5%', 32, y);
    ctx.textAlign = 'right';
    ctx.fillText(inr(o.gst), W - 32, y);
    ctx.textAlign = 'left';
    y += 56;
    ctx.fillStyle = C.ink;
    ctx.font = '700 34px Inter, system-ui, sans-serif';
    ctx.fillText('Total', 32, y);
    ctx.textAlign = 'right';
    ctx.fillText(inr(o.total), W - 32, y);
    ctx.textAlign = 'left';

    const bx = 48;
    const by = H - 190;
    const bw = W - 96;
    const bh = 96;
    ctx.fillStyle = this.outlet.accent;
    this.roundRect(bx, by, bw, bh, 48);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 34px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Done', W / 2, by + bh / 2 + 2);
    ctx.textAlign = 'left';
    this.region(bx, by, bw, bh, () => this.reset());
  }

  roundRect(x, y, w, h, r) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}
