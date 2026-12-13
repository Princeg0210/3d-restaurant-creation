import { TABLES, ZONES, inr, freeCount, seatTaken } from '../data/tables.js';

/**
 * The kiosk screen, as a real touch flow: pick a zone, pick a free table, and
 * it hands off to the same reservation sheet the tables use.
 */
export class KioskUI {
  constructor({ onPick, onMenu, onOrder, cart }) {
    this.onPick = onPick;
    this.onMenu = onMenu;
    this.onOrder = onOrder;
    this.cart = cart || null;
    this.zone = 'hall';
    this.el = document.createElement('div');
    this.el.className = 'kiosk-backdrop';
    this.el.innerHTML = `
      <div class="kiosk-panel" role="dialog" aria-label="Self-order kiosk">
        <header class="kiosk-head">
          <div>
            <p class="kiosk-kicker">Self-order kiosk</p>
            <h2>Book a table</h2>
          </div>
          <button class="kiosk-close" aria-label="Close">×</button>
        </header>
        <div class="kiosk-zones" role="tablist"></div>
        <div class="kiosk-grid"></div>
        <footer class="kiosk-foot">
          <button type="button" class="kiosk-order">Order food</button>
          <button type="button" class="kiosk-menu">View menu</button>
          <span class="kiosk-note">Tables shown are free right now. Minimum spend applies per table.</span>
        </footer>
      </div>
    `;
    document.body.appendChild(this.el);

    this.zonesEl = this.el.querySelector('.kiosk-zones');
    this.gridEl = this.el.querySelector('.kiosk-grid');
    this.el.querySelector('.kiosk-close').addEventListener('click', () => this.close());
    this.el.querySelector('.kiosk-menu').addEventListener('click', () => {
      this.close();
      if (this.onMenu) this.onMenu();
    });
    this.el.querySelector('.kiosk-order').addEventListener('click', () => {
      this.close();
      if (this.onOrder) this.onOrder();
    });
    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) this.close();
    });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.isOpen()) this.close();
    });
    this.render();
  }

  isOpen() {
    return this.el.classList.contains('visible');
  }

  open() {
    this.el.classList.add('visible');
    this.render();
  }

  close() {
    this.el.classList.remove('visible');
  }

  render() {
    const orderBtn = this.el.querySelector('.kiosk-order');
    if (orderBtn && this.cart) {
      orderBtn.textContent = this.cart.count
        ? 'Order · ' + this.cart.count + ' items · ₹' + this.cart.total.toLocaleString('en-IN')
        : 'Order food';
    }
    this.zonesEl.innerHTML = ZONES.map(
      (z) =>
        `<button type="button" role="tab" class="kiosk-zone${z.id === this.zone ? ' on' : ''}" data-zone="${z.id}">` +
        `${z.name}<em>${freeCount(z.id)} free</em></button>`
    ).join('');
    this.zonesEl.querySelectorAll('.kiosk-zone').forEach((b) =>
      b.addEventListener('click', () => {
        this.zone = b.dataset.zone;
        this.render();
      })
    );

    const tables = TABLES.filter((t) => t.zone === this.zone);
    this.gridEl.innerHTML = tables
      .map((t) => {
        const free = t.available && t.seats > 0;
        const openSeats = free
          ? Array.from({ length: t.seats }, (_, i) => i + 1).filter((s) => !seatTaken(t, s)).length
          : 0;
        return (
          `<button type="button" class="kiosk-table${free ? '' : ' taken'}" data-table="${t.id}" ${free ? '' : 'disabled'}>` +
          `<span class="kiosk-table-id">Table ${t.id}</span>` +
          `<span class="kiosk-table-meta">${t.seats} seats · ${inr(t.minSpend)} min spend</span>` +
          `<span class="kiosk-table-state">${free ? openSeats + ' seats free' : 'Occupied'}</span>` +
          '</button>'
        );
      })
      .join('');
    this.gridEl.querySelectorAll('.kiosk-table').forEach((b) =>
      b.addEventListener('click', () => {
        const table = TABLES.find((t) => t.id === b.dataset.table);
        if (!table) return;
        this.close();
        if (this.onPick) this.onPick(table);
      })
    );
  }
}
