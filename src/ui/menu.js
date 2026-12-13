import { MENU, MENU_CARD, inrMenu } from '../data/menu.js';

/**
 * The menu, as a printed card the guest can read: a full sheet opened from the
 * top bar, and a small stand on every table that opens the same sheet.
 */
export class MenuSheet {
  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'menu-backdrop';
    this.el.innerHTML = `
      <div class="menu-sheet" role="dialog" aria-label="Menu">
        <button class="menu-close" aria-label="Close">×</button>
        <header class="menu-head">
          <p class="menu-kicker">Seaside bar &amp; kitchen</p>
          <h2>The Terrace</h2>
          <p class="menu-sub">All prices in rupees, exclusive of taxes. Dishes marked <span class="veg-dot"></span> are vegetarian.</p>
        </header>
        <div class="menu-cols"></div>
        <footer class="menu-foot">Minimum spend applies per table. Kitchen closes at 11:30 PM.</footer>
      </div>
    `;
    document.body.appendChild(this.el);

    const cols = this.el.querySelector('.menu-cols');
    for (const section of MENU) {
      const block = document.createElement('section');
      block.className = 'menu-block';
      block.innerHTML =
        `<h3>${section.title}<span>${section.note || ''}</span></h3>` +
        '<ul>' +
        section.items
          .map(
            (it) =>
              `<li><span class="menu-item"><span class="veg-dot ${it.veg ? 'is-veg' : 'is-non'}"></span>` +
              `<span class="menu-name">${it.name}<em>${it.desc}</em></span></span>` +
              `<span class="menu-price">${inrMenu(it.price)}</span></li>`
          )
          .join('') +
        '</ul>';
      cols.appendChild(block);
    }

    this.el.querySelector('.menu-close').addEventListener('click', () => this.close());
    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) this.close();
    });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.isOpen()) this.close();
    });
  }

  isOpen() {
    return this.el.classList.contains('visible');
  }

  open() {
    this.el.classList.add('visible');
  }

  close() {
    this.el.classList.remove('visible');
  }
}

/** Canvas texture for the small menu stand on each table. */
export function menuCardTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 340;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f6efe1';
  ctx.fillRect(0, 0, 256, 340);
  ctx.fillStyle = '#2f2419';
  ctx.fillRect(0, 0, 256, 6);
  ctx.fillRect(0, 334, 256, 6);
  ctx.fillStyle = '#8a6b3c';
  ctx.font = '500 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('SEASIDE BAR & KITCHEN', 128, 44);
  ctx.fillStyle = '#2a2118';
  ctx.font = '600 34px Georgia, serif';
  ctx.fillText(MENU_CARD.title, 128, 88);
  ctx.strokeStyle = 'rgba(60,45,30,0.35)';
  ctx.beginPath();
  ctx.moveTo(40, 104);
  ctx.lineTo(216, 104);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = '400 15px Georgia, serif';
  MENU_CARD.lines.forEach(([name, price], i) => {
    const y = 142 + i * 42;
    ctx.fillStyle = '#2a2118';
    ctx.fillText(name, 30, y);
    ctx.fillStyle = '#6b5b45';
    ctx.textAlign = 'right';
    ctx.fillText('₹' + price.toLocaleString('en-IN'), 226, y);
    ctx.textAlign = 'left';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8a6b3c';
  ctx.font = '500 13px Georgia, serif';
  ctx.fillText('FULL MENU — TAP THE CARD', 128, 306);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
