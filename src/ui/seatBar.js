import { TABLES, zoneById, inr, seatTaken } from '../data/tables.js';

const TIME_SLOTS = ['6:30 PM', '7:00 PM', '7:30 PM', '8:00 PM', '8:30 PM', '9:00 PM', '9:30 PM', '10:00 PM'];
export const DEFAULT_TIME = '8:00 PM';

/** Bottom bar shown when a table is picked. */
export class SeatBar {
  constructor({ onReserve, onSelect }) {
    this.onReserve = onReserve;
    this.onSelect = onSelect;
    this.table = null;
    this.seat = null;
    this.el = document.createElement('div');
    this.el.className = 'seatbar';
    this.el.innerHTML = `
      <button class="seatbar-nav" data-dir="-1" aria-label="Previous table">‹</button>
      <div class="seatbar-body">
        <div class="seatbar-zone"></div>
        <div class="seatbar-title"></div>
        <div class="seatbar-pills"></div>
      </div>
      <div class="seatbar-spend">
        <span class="label">Minimum spend</span>
        <span class="amount"></span>
      </div>
      <button class="seatbar-nav" data-dir="1" aria-label="Next table">›</button>
      <button class="seatbar-reserve">Reserve</button>
      <button class="seatbar-close" aria-label="Close">×</button>
    `;
    document.body.appendChild(this.el);
    this.el.querySelectorAll('.seatbar-nav').forEach((b) =>
      b.addEventListener('click', () => this.step(Number(b.dataset.dir)))
    );
    this.el.querySelector('.seatbar-close').addEventListener('click', () => this.hide());
    this.el.querySelector('.seatbar-reserve').addEventListener('click', () => {
      if (!this.table) return;
      const free = this.seat ? !seatTaken(this.table, this.seat) : this.table.available;
      if (free) this.onReserve(this.table, this.seat);
    });
  }

  step(dir) {
    if (!this.table) return;
    const i = TABLES.findIndex((t) => t.id === this.table.id);
    const next = TABLES[(i + dir + TABLES.length) % TABLES.length];
    this.onSelect(next);
  }

  show(table, seat = null) {
    this.table = table;
    this.seat = seat;
    const seatFree = seat ? !seatTaken(table, seat) : table.available;
    const zone = zoneById(table.zone);
    this.el.querySelector('.seatbar-zone').textContent = zone.name;
    this.el.querySelector('.seatbar-title').textContent = 'Table ' + table.id;
    const today = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    this.el.querySelector('.seatbar-pills').innerHTML =
      (seat ? `<span class="pill pill-seat">Seat ${seat}</span>` : '') +
      `<span class="pill">${table.seats} seats</span>` +
      `<span class="pill">${today}</span>` +
      `<span class="pill">${DEFAULT_TIME}</span>` +
      `<span class="pill ${seatFree ? 'pill-free' : 'pill-taken'}">${seat ? (seatFree ? 'Seat free' : 'Seat taken') : (table.available ? 'Free' : 'Occupied')}</span>`;
    this.el.querySelector('.amount').textContent = inr(table.minSpend);
    const reserve = this.el.querySelector('.seatbar-reserve');
    reserve.disabled = !seatFree;
    reserve.textContent = seatFree ? 'Reserve' : (seat ? 'Seat taken' : 'Occupied');
    this.el.classList.add('visible');
  }

  hide() {
    this.el.classList.remove('visible');
    this.table = null;
    this.seat = null;
  }
}

export { TIME_SLOTS };
