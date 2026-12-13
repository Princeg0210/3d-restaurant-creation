import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars'] });
const p = await b.newPage();
await p.setViewport({ width: 900, height: 560 });
const errors = [];
p.on('pageerror', (e) => errors.push(String(e.message)));
await p.goto(process.env.APP_URL || 'http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded', timeout: 90000 });
await p.waitForFunction('window.app && window.app.frames() > 3', { timeout: 90000 });
const clickTable = await p.evaluate(() => {
  const a = window.app;
  a.skip();
  a.setPresetNow('day');
  a.view(0, -2.0, Math.PI, -0.05);
  a.renderOnce();
  const cands = a.world.hits.filter((h) => h.userData.tableId);
  for (const mesh of cands) {
    const q = mesh.position.clone().set(0, 0, 0);
    mesh.localToWorld(q);
    q.project(a.camera);
    const x = (q.x * 0.5 + 0.5) * innerWidth;
    const y = (-q.y * 0.5 + 0.5) * innerHeight;
    if (q.z < 1 && x > 120 && x < innerWidth - 120 && y > 160 && y < innerHeight - 160) {
      return { ok: true, x, y, id: mesh.userData.tableId, cands: cands.length };
    }
  }
  return { ok: false, cands: cands.length };
});
await p.mouse.click(clickTable.x, clickTable.y);
await new Promise((r) => setTimeout(r, 400));
const bar = await p.evaluate(() => !!document.querySelector('.seatbar.visible'));
await p.screenshot({ path: '/downloads/shots/158-table-picked.png' });
await p.evaluate(() => document.querySelector('.seatbar-reserve').click());
await new Promise((r) => setTimeout(r, 500));
const sheet = await p.evaluate(() => {
  const f = document.querySelector('.sheet-form');
  if (!f) return { open: false };
  const set = (sel, v) => { const el = f.querySelector(sel); if (el) { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); } };
  set('input[name="date"]', '2026-12-20');
  const time = f.querySelector('select[name="time"]');
  if (time && time.options.length) { time.selectedIndex = 2; time.dispatchEvent(new Event('change', { bubbles: true })); }
  set('input[name="name"]', 'Prince Gupta');
  set('input[name="phone"]', '+91 94605 55743');
  f.querySelector('.chip')?.click();
  f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  return { open: true };
});
await new Promise((r) => setTimeout(r, 600));
const ticket = await p.evaluate(() => {
  const t = document.querySelector('.ticket');
  return t && !t.hidden ? { line: t.querySelector('.ticket-line')?.textContent, ref: t.querySelector('.ticket-ref')?.textContent } : null;
});
await p.screenshot({ path: '/downloads/shots/159-booking-ticket.png' });
console.log(JSON.stringify({ clickTable, bar, sheet, ticket, errors: errors.slice(0, 3) }));
await b.close();
