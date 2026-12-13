import { MENU } from '../data/menu.js';
import { inrOrder } from '../data/order.js';

/**
 * Order screen: the menu with quantity steppers and a running total.
 * The same panel is used inside the reservation sheet and on the kiosk, so the
 * guest builds one cart either way.
 */
export class OrderPanel {
  constructor({ cart, onClose, sections = null, title = 'Dishes & drinks', kicker = 'Order ahead', className = '' }) {
    this.cart = cart;
    this.onClose = onClose;
    this.sections = sections || MENU;
    this.title = title;
    this.kicker = kicker;
    this.el = document.createElement('div');
    this.el.className = 'order-backdrop' + (className ? ' ' + className : '');
    this.el.innerHTML = `
      <div class="order-panel" role="dialog" aria-label="Order food and drinks">
        <header class="order-head">
          <div>
            <p class="order-kicker"></p>
            <h2></h2>
          </div>
          <button class="order-close" aria-label="Close">×</button>
        </header>
        <div class="order-body"></div>
        <footer class="order-foot">
          <div class="order-totals">
            <span class="order-count">0 items</span>
            <span class="order-sub">Subtotal ₹0 · GST 5% ₹0</span>
            <strong class="order-total">₹0</strong>
          </div>
          <button type="button" class="order-done">Done</button>
        </footer>
      </div>
    `;
    document.body.appendChild(this.el);

    this.body = this.el.querySelector('.order-body');
    this.el.querySelector('.order-close').addEventListener('click', () => this.close());
    this.el.querySelector('.order-done').addEventListener('click', () => this.close());
    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) this.close();
    });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.isOpen()) this.close();
    });
    this.el.querySelector('.order-kicker').textContent = this.kicker;
    this.el.querySelector('.order-head h2').textContent = this.title;
    this.render();
  }

  isOpen() {
    return this.el.classList.contains('visible');
  }

  open(sections = null, title = null) {
    if (sections) this.sections = sections;
    if (title) this.title = title;
    this.el.querySelector('.order-kicker').textContent = this.kicker;
    this.el.querySelector('.order-head h2').textContent = this.title;
    this.el.classList.add('visible');
    this.render();
  }

  close() {
    this.el.classList.remove('visible');
    if (this.onClose) this.onClose(this.cart);
  }

  render() {
    this.body.innerHTML = this.sections.map((section) => {
      const rows = section.items
        .map((item) => {
          const qty = this.cart.qty(item.name);
          return (
            `<li class="order-row${qty ? ' has' : ''}" data-name="${item.name}">` +
            `<span class="veg-dot ${item.veg ? 'is-veg' : 'is-non'}"></span>` +
            `<span class="order-name">${item.name}<em>${item.desc}</em></span>` +
            `<span class="order-price">${inrOrder(item.price)}</span>` +
            '<span class="order-stepper">' +
            `<button type="button" class="order-minus" aria-label="Remove one ${item.name}"${qty ? '' : ' disabled'}>−</button>` +
            `<span class="order-qty">${qty}</span>` +
            `<button type="button" class="order-plus" aria-label="Add one ${item.name}">+</button>` +
            '</span></li>'
          );
        })
        .join('');
      return (
        `<section class="order-block"><h3>${section.title}<span>${section.note || ''}</span></h3>` +
        `<ul>${rows}</ul></section>`
      );
    }).join('');

    this.body.querySelectorAll('.order-row').forEach((row) => {
      const name = row.dataset.name;
      row.querySelector('.order-plus').addEventListener('click', () => {
        this.cart.add(name, 1);
        this.render();
      });
      const minus = row.querySelector('.order-minus');
      if (minus) {
        minus.addEventListener('click', () => {
          this.cart.add(name, -1);
          this.render();
        });
      }
    });

    this.el.querySelector('.order-count').textContent =
      this.cart.count === 1 ? '1 item' : this.cart.count + ' items';
    this.el.querySelector('.order-sub').textContent =
      'Subtotal ' + inrOrder(this.cart.subtotal) + ' · GST 5% ' + inrOrder(this.cart.tax);
    this.el.querySelector('.order-total').textContent = inrOrder(this.cart.total);
    this.el.querySelector('.order-done').textContent = this.cart.count ? 'Done' : 'Nothing added yet';
  }
}
