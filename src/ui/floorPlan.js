import { TABLES, ZONES, freeCount } from '../data/tables.js';
import { HALL, TERRACE } from '../data/layout.js';

const ZONE_COLORS = {
  hall: '#d9c7a6',
  window: '#9fc6cf',
  lounge: '#c98a6b',
  terrace: '#b9c9a3',
  deck: '#e0b26a',
};

/** Top-down plan overlay: zones on the left, drawn plan on the right. */
export class FloorPlan {
  constructor({ onSelect }) {
    this.onSelect = onSelect;
    this.el = document.createElement('div');
    this.el.className = 'plan-backdrop';
    this.el.innerHTML = `
      <div class="plan" role="dialog" aria-modal="true">
        <button class="plan-close" aria-label="Close">×</button>
        <div class="plan-side">
          <h2>The Terrace</h2>
          <p class="plan-sub">Pick a zone, then a table.</p>
          <ul class="plan-zones"></ul>
          <p class="plan-legend"><span class="dot free"></span> free <span class="dot taken"></span> occupied</p>
        </div>
        <canvas class="plan-canvas" width="760" height="720"></canvas>
      </div>
    `;
    document.body.appendChild(this.el);
    this.canvas = this.el.querySelector('.plan-canvas');
    this.el.querySelector('.plan-close').addEventListener('click', () => this.close());
    this.el.addEventListener('click', (e) => { if (e.target === this.el) this.close(); });
    this.canvas.addEventListener('click', (e) => this.canvasClick(e));
    this.draw();
  }

  open() {
    this.el.classList.add('visible');
    this.draw();
  }
  close() { this.el.classList.remove('visible'); }

  toPx(x, z) {
    const pad = 40;
    const w = this.canvas.width - pad * 2;
    const h = this.canvas.height - pad * 2;
    const spanX = HALL.maxX - HALL.minX;
    const spanZ = TERRACE.maxZ - HALL.minZ;
    const scale = Math.min(w / spanX, h / spanZ);
    return {
      px: pad + (x - HALL.minX) * scale + (w - spanX * scale) / 2,
      py: pad + (z - HALL.minZ) * scale + (h - spanZ * scale) / 2,
      scale,
    };
  }

  draw() {
    const ctx = this.canvas.getContext('2d');
    const { width, height } = this.canvas;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#1b1712';
    ctx.fillRect(0, 0, width, height);

    // hall
    const a = this.toPx(HALL.minX, HALL.minZ);
    const b = this.toPx(HALL.maxX, HALL.maxZ);
    ctx.fillStyle = '#2a241d';
    ctx.fillRect(a.px, a.py, b.px - a.px, b.py - a.py);
    ctx.strokeStyle = '#6b5b45';
    ctx.lineWidth = 2;
    ctx.strokeRect(a.px, a.py, b.px - a.px, b.py - a.py);

    // terrace
    const t0 = this.toPx(TERRACE.minX, TERRACE.minZ);
    const t1 = this.toPx(TERRACE.maxX, TERRACE.maxZ);
    ctx.fillStyle = '#232a2c';
    ctx.fillRect(t0.px, t0.py, t1.px - t0.px, t1.py - t0.py);
    ctx.strokeStyle = '#4d666d';
    ctx.strokeRect(t0.px, t0.py, t1.px - t0.px, t1.py - t0.py);

    // labels
    ctx.fillStyle = '#8b7d68';
    ctx.font = '600 13px Georgia, serif';
    ctx.fillText('DINING HALL', a.px + 10, a.py + 20);
    ctx.fillText('TERRACE', t0.px + 10, t0.py + 20);
    ctx.fillStyle = '#4d666d';
    ctx.fillText('SEA', (t0.px + t1.px) / 2 - 14, t1.py + 22);

    // tables
    for (const t of TABLES) {
      const p = this.toPx(t.x, t.z);
      const r = Math.max(11, t.seats * 3.2);
      ctx.beginPath();
      ctx.arc(p.px, p.py, r, 0, Math.PI * 2);
      ctx.fillStyle = ZONE_COLORS[t.zone];
      ctx.globalAlpha = t.available ? 0.95 : 0.3;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = t.available ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#1b1712';
      ctx.font = '700 10px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(t.id, p.px, p.py + 0.5);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
    }

    const list = this.el.querySelector('.plan-zones');
    list.innerHTML = ZONES.map((z) => {
      const free = freeCount(z.id);
      const total = TABLES.filter((t) => t.zone === z.id).length;
      return `<li><span class="zone-swatch" style="background:${ZONE_COLORS[z.id]}"></span>
        <span class="zone-name">${z.name}</span>
        <span class="zone-count">${free}/${total} free</span></li>`;
    }).join('');
  }

  canvasClick(e) {
    const rect = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * this.canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * this.canvas.height;
    let best = null;
    let bestD = 22;
    for (const t of TABLES) {
      const p = this.toPx(t.x, t.z);
      const d = Math.hypot(p.px - x, p.py - y);
      if (d < bestD) { bestD = d; best = t; }
    }
    if (best) {
      this.close();
      this.onSelect(best);
    }
  }
}
