import { OrderPanel } from './orderPanel.js';
import { Cart, itemsFrom, inrOrder } from '../data/order.js';
import { outletById, outletSections } from '../data/outletMenus.js';

/**
 * Ordering at an outlet counter. Same panel the restaurant uses, loaded with
 * that outlet's menu; placing the order gives a token and the order summary.
 */
export class OutletOrder {
  constructor() {
    this.outlet = null;
    this.cart = null;
    this.panel = new OrderPanel({
      className: 'outlet-order',
      cart: new Cart(),
      onClose: () => this.placeOrder(),
    });

    this.el = document.createElement('div');
    this.el.className = 'order-backdrop outlet-ticket-backdrop';
    this.el.innerHTML = `
      <div class="outlet-ticket" role="dialog" aria-label="Order placed">
        <p class="outlet-ticket-kicker"></p>
        <h2>Order placed</h2>
        <p class="outlet-ticket-token"></p>
        <ul class="outlet-ticket-lines"></ul>
        <p class="outlet-ticket-total"></p>
        <p class="outlet-ticket-note">Show this token at the counter. Card and UPI accepted.</p>
        <button type="button" class="outlet-ticket-done">Done</button>
      </div>
    `;
    document.body.appendChild(this.el);
    this.el.querySelector('.outlet-ticket-done').addEventListener('click', () => this.el.classList.remove('visible'));
    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) this.el.classList.remove('visible');
    });
  }

  open(outletId) {
    const outlet = outletById(outletId);
    if (!outlet) return;
    const sections = outletSections(outlet);
    this.outlet = outlet;
    this.cart = new Cart([], itemsFrom(sections));
    this.panel.cart = this.cart;
    this.panel.sections = sections;
    this.panel.title = outlet.name;
    this.panel.kicker = 'Self-order · ' + outlet.tagline;
    this.panel.open(sections, outlet.name);
  }

  placeOrder() {
    const outlet = this.outlet;
    const cart = this.cart;
    if (!outlet || !cart || cart.count === 0) return;
    const order = cart.toJSON();
    const token = outlet.name.slice(0, 2).toUpperCase() + '-' + String(Math.floor(Math.random() * 900) + 100);
    this.el.querySelector('.outlet-ticket-kicker').textContent = outlet.name + ' · self-order';
    this.el.querySelector('.outlet-ticket-token').textContent = 'Token ' + token;
    this.el.querySelector('.outlet-ticket-lines').innerHTML = order.lines
      .map((l) => `<li><span>${l.qty} × ${l.name}</span><span>${inrOrder(l.line)}</span></li>`)
      .join('');
    this.el.querySelector('.outlet-ticket-total').textContent =
      'Subtotal ' + inrOrder(order.subtotal) + ' · GST ' + inrOrder(order.tax) + ' · ' + inrOrder(order.total);
    this.el.classList.add('visible');
    this.cart.clear();
  }
}
