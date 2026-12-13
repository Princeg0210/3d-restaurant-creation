import { zoneById, inr } from '../data/tables.js';
import { TIME_SLOTS, DEFAULT_TIME } from './seatBar.js';

const STORE_KEY = 'terrace.bookings.v1';

function loadBookings() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY) || '[]'); } catch { return []; }
}
function saveBooking(b) {
  const all = loadBookings();
  all.push(b);
  try { localStorage.setItem(STORE_KEY, JSON.stringify(all)); } catch { /* private mode */ }
}

function reference() {
  const n = Math.floor(1000 + Math.random() * 9000);
  return 'TR-' + new Date().getFullYear().toString().slice(2) + n;
}

function fmtICS(d) {
  return (
    d.getFullYear().toString() +
    String(d.getMonth() + 1).padStart(2, '0') +
    String(d.getDate()).padStart(2, '0') + 'T' +
    String(d.getHours()).padStart(2, '0') +
    String(d.getMinutes()).padStart(2, '0') + '00'
  );
}

function buildICS(booking) {
  const [h, m] = booking.time24.split(':').map(Number);
  const start = new Date(booking.date + 'T00:00:00');
  start.setHours(h, m, 0, 0);
  const end = new Date(start.getTime() + 2 * 3600 * 1000);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//The Terrace//Booking//EN',
    'BEGIN:VEVENT',
    'UID:' + booking.reference + '@theterrace.local',
    'DTSTAMP:' + fmtICS(new Date()),
    'DTSTART:' + fmtICS(start),
    'DTEND:' + fmtICS(end),
    'SUMMARY:Table ' + booking.tableId + ' at The Terrace',
    'DESCRIPTION:Reference ' + booking.reference + ' - ' + booking.guests + ' guests - Table ' + booking.tableId + (booking.seat ? ' seat ' + booking.seat : '') + ' - minimum spend ' + booking.minSpend,
    'LOCATION:The Terrace, Seaside Promenade',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(lines.join('\r\n'));
}

function to24h(label) {
  const m = /(\d+):(\d+)\s*(AM|PM)/i.exec(label || '');
  if (!m) return '20:00';
  let h = Number(m[1]) % 12;
  if (/PM/i.test(m[3])) h += 12;
  return String(h).padStart(2, '0') + ':' + m[2];
}

/** Reservation sheet + confirmation ticket. */
export class BookingSheet {
  constructor({ onClose, cart, onOrder }) {
    this.onClose = onClose;
    this.cart = cart || null;
    this.onOrder = onOrder || null;
    this.table = null;
    this.el = document.createElement('div');
    this.el.className = 'sheet-backdrop';
    this.el.innerHTML = `
      <div class="sheet" role="dialog" aria-modal="true">
        <button class="sheet-close" aria-label="Close">×</button>
        <div class="sheet-stub">
          <div class="stub-zone"></div>
          <h2 class="stub-title"></h2>
          <p class="stub-blurb"></p>
          <dl class="stub-meta">
            <div><dt>Table</dt><dd class="stub-table"></dd></div>
            <div><dt>Seats</dt><dd class="stub-seats"></dd></div>
            <div><dt>Minimum spend</dt><dd class="stub-spend"></dd></div>
          </dl>
          <div class="stub-perf"></div>
        </div>
        <form class="sheet-form">
          <h3>Reserve this table</h3>
          <div class="field-row">
            <label>Date<input type="date" name="date" required></label>
            <label>Time<select name="time"></select></label>
          </div>
          <div class="field-row">
            <label>Guests
              <span class="stepper">
                <button type="button" data-step="-1">−</button>
                <input type="number" name="guests" value="2" min="1" max="6" readonly>
                <button type="button" data-step="1">+</button>
              </span>
            </label>
            <label>Name<input type="text" name="name" placeholder="Your name" required></label>
          </div>
          <label>Phone<input type="tel" name="phone" placeholder="+91 98765 43210" value="+91 " required></label>
          <div class="chips">
            <span class="chips-label">Occasion</span>
            <button type="button" class="chip" data-occasion="Birthday">Birthday</button>
            <button type="button" class="chip" data-occasion="Anniversary">Anniversary</button>
            <button type="button" class="chip" data-occasion="Date night">Date night</button>
            <button type="button" class="chip" data-occasion="Business">Business</button>
          </div>
          <label>Note<input type="text" name="note" placeholder="One line, optional"></label>
          <div class="order-inline">
            <button type="button" class="order-open">Add dishes &amp; drinks</button>
            <p class="order-inline-summary">No items yet</p>
          </div>
          <p class="form-error" hidden></p>
          <button type="submit" class="submit">Confirm reservation</button>
        </form>
        <div class="ticket" hidden>
          <svg class="tick" viewBox="0 0 52 52" aria-hidden="true">
            <circle cx="26" cy="26" r="24" fill="none" stroke="currentColor" stroke-width="2"/>
            <path d="M15 27 l8 8 l15 -17" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <h3>Table reserved</h3>
          <p class="ticket-line"></p>
          <p class="ticket-ref"></p>
          <div class="ticket-order" hidden></div>
          <a class="ticket-ics" download="the-terrace.ics">Add to calendar</a>
          <button class="ticket-done">Done</button>
        </div>
      </div>
    `;
    document.body.appendChild(this.el);

    this.form = this.el.querySelector('.sheet-form');
    this.ticket = this.el.querySelector('.ticket');
    const timeSelect = this.form.querySelector('select[name=time]');
    timeSelect.innerHTML = TIME_SLOTS.map((t) => `<option${t === DEFAULT_TIME ? ' selected' : ''}>${t}</option>`).join('');
    const dateInput = this.form.querySelector('input[name=date]');
    const today = new Date();
    dateInput.value = today.toISOString().slice(0, 10);
    dateInput.min = today.toISOString().slice(0, 10);

    this.el.querySelector('.sheet-close').addEventListener('click', () => this.close());
    this.el.addEventListener('click', (e) => { if (e.target === this.el) this.close(); });
    this.el.querySelector('.ticket-done').addEventListener('click', () => this.close());
    this.el.querySelector('.order-open').addEventListener('click', () => {
      if (this.onOrder) this.onOrder();
    });

    this.form.querySelectorAll('[data-step]').forEach((b) =>
      b.addEventListener('click', () => {
        const input = this.form.querySelector('input[name=guests]');
        const next = Number(input.value) + Number(b.dataset.step);
        const max = this.table ? this.table.seats : 6;
        input.value = Math.max(1, Math.min(max, next));
      })
    );
    this.form.querySelectorAll('.chip').forEach((chip) =>
      chip.addEventListener('click', () => {
        const on = chip.classList.contains('on');
        this.form.querySelectorAll('.chip').forEach((c) => c.classList.remove('on'));
        if (!on) chip.classList.add('on');
      })
    );
    this.form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.submit();
    });
  }

  open(table, seat = null) {
    this.seat = seat;
    this.refreshOrder();
    this.table = table;
    const zone = zoneById(table.zone);
    this.el.querySelector('.stub-zone').textContent = zone.name;
    this.el.querySelector('.stub-title').textContent = 'Table ' + table.id + (seat ? ' · Seat ' + seat : '');
    this.el.querySelector('.stub-blurb').textContent = zone.blurb;
    this.el.querySelector('.stub-table').textContent = table.id;
    this.el.querySelector('.stub-seats').textContent = table.seats;
    this.el.querySelector('.stub-spend').textContent = inr(table.minSpend);
    const guests = this.form.querySelector('input[name=guests]');
    guests.value = Math.min(2, table.seats);
    guests.max = table.seats;
    this.form.querySelector('.form-error').hidden = true;
    this.ticket.hidden = true;
    this.form.hidden = false;
    this.el.classList.add('visible');
  }

  submit() {
    const data = new FormData(this.form);
    const name = String(data.get('name') || '').trim();
    const phone = String(data.get('phone') || '').trim();
    const digits = phone.replace(/\D/g, '');
    const err = this.form.querySelector('.form-error');
    if (name.length < 2) { err.textContent = 'Please add a name.'; err.hidden = false; return; }
    if (digits.length < 10) { err.textContent = 'Please add a phone number with at least 10 digits.'; err.hidden = false; return; }
    err.hidden = true;

    const timeLabel = data.get('time');
    const chosenChip = this.form.querySelector('.chip.on');
    const booking = {
      reference: reference(),
      tableId: this.table.id,
      seat: this.seat || null,
      order: this.cart ? this.cart.toJSON() : null,
      zone: this.table.zone,
      date: data.get('date'),
      time: timeLabel,
      time24: to24h(timeLabel),
      guests: Number(data.get('guests')),
      name,
      phone,
      occasion: chosenChip ? chosenChip.dataset.occasion : '',
      note: String(data.get('note') || '').trim(),
      minSpend: inr(this.table.minSpend),
      createdAt: new Date().toISOString(),
    };
    saveBooking(booking);

    this.form.hidden = true;
    this.ticket.hidden = false;
    const pretty = new Date(booking.date + 'T00:00:00').toLocaleDateString('en-IN', {
      weekday: 'short', day: 'numeric', month: 'long',
    });
    this.ticket.querySelector('.ticket-line').textContent =
      booking.guests + ' guests · ' + pretty + ' · ' + booking.time + ' · Table ' + booking.tableId +
      (booking.seat ? ' · Seat ' + booking.seat : '');
    this.ticket.querySelector('.ticket-ref').textContent = 'Reference ' + booking.reference;
    const orderEl = this.ticket.querySelector('.ticket-order');
    if (booking.order) {
      orderEl.hidden = false;
      orderEl.innerHTML =
        '<p class="ticket-order-head">Your order</p><ul>' +
        booking.order.lines
          .map((l) => `<li><span>${l.qty} × ${l.name}</span><span>₹${l.line.toLocaleString('en-IN')}</span></li>`)
          .join('') +
        '</ul><p class="ticket-order-total"><span>Subtotal ₹' + booking.order.subtotal.toLocaleString('en-IN') +
        ' · GST ₹' + booking.order.tax.toLocaleString('en-IN') + '</span><strong>₹' +
        booking.order.total.toLocaleString('en-IN') + '</strong></p>';
    } else {
      orderEl.hidden = true;
      orderEl.innerHTML = '';
    }
    this.ticket.querySelector('.ticket-ics').href = buildICS(booking);
    this.lastBooking = booking;
  }

  refreshOrder() {
    if (!this.cart) return;
    const el = this.el.querySelector('.order-inline-summary');
    if (!el) return;
    const n = this.cart.count;
    el.textContent = n
      ? n + (n === 1 ? ' item · ' : ' items · ') + '₹' + this.cart.total.toLocaleString('en-IN') + ' with GST'
      : 'No items yet';
  }

  close() {
    this.el.classList.remove('visible');
    this.table = null;
    if (this.onClose) this.onClose();
  }
}
