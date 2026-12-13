import puppeteer from 'puppeteer-core';
const URL = process.env.LIVE_URL || 'http://127.0.0.1:5173/';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars','--force-device-scale-factor=1'] });
const p = await b.newPage();
await p.setViewport({ width: 900, height: 560 });
const out = {};
const log = () => console.log(JSON.stringify(out));
await p.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
await p.waitForFunction('window.app && window.app.frames() > 6', { timeout: 90000 });
await p.evaluate(() => { localStorage.clear(); window.app.skip(); window.app.setPresetNow('day'); window.app.view(0, -2.0, Math.PI, -0.05); window.app.renderOnce(); });
out.camera = 'ok';
const target = await p.evaluate(() => {
  const app = window.app, cam = app.camera, m = cam.matrixWorldInverse.elements, pr = cam.projectionMatrix.elements;
  for (const mesh of app.world.hits) {
    const id = mesh.userData.tableId, seat = mesh.userData.seat;
    if (!id || !seat) continue;
    const info = app.seatInfo(id);
    if (!info.available || (info.takenSeats || []).includes(seat)) continue;
    const e = mesh.matrixWorld.elements;
    const [x, y, z] = [e[12], e[13], e[14]];
    const vx = m[0]*x + m[4]*y + m[8]*z + m[12], vy = m[1]*x + m[5]*y + m[9]*z + m[13], vz = m[2]*x + m[6]*y + m[10]*z + m[14];
    const cx = pr[0]*vx + pr[4]*vy + pr[8]*vz + pr[12], cy = pr[1]*vx + pr[5]*vy + pr[9]*vz + pr[13], cw = pr[3]*vx + pr[7]*vy + pr[11]*vz + pr[15];
    if (cw <= 0) continue;
    const sx = (cx/cw*0.5+0.5)*innerWidth, sy = (-cy/cw*0.5+0.5)*innerHeight;
    if (sx > 80 && sx < innerWidth-80 && sy > 140 && sy < innerHeight-200) return { x: sx, y: sy, table: id, seat, info };
  }
  return null;
});
out.target = target && { x: Math.round(target.x), y: Math.round(target.y), table: target.table, seat: target.seat, zone: target.info.zone, seats: target.info.seats, minimum: target.info.minimum };
log();
if (!target) { await b.close(); process.exit(1); }
await p.mouse.click(target.x, target.y);
await new Promise((r) => setTimeout(r, 500));
out.seatbar = await p.evaluate(() => ({ visible: document.querySelector('.seatbar')?.classList.contains('visible'),
  pills: document.querySelector('.seatbar-pills')?.textContent.replace(/\s+/g, ' ').trim(),
  reserve: document.querySelector('.seatbar-reserve')?.textContent.trim(),
  disabled: document.querySelector('.seatbar-reserve')?.disabled }));
log();
await p.evaluate(() => document.querySelector('.seatbar-reserve').click());
await new Promise((r) => setTimeout(r, 400));
out.sheet = await p.evaluate(() => {
  const f = document.querySelector('.sheet-form');
  if (!f) return { open: false };
  const set = (sel, v) => { const el = f.querySelector(sel); if (el) { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); } };
  set('input[name="date"]', '2026-12-20');
  const time = f.querySelector('select[name="time"]');
  if (time && time.options.length) { time.selectedIndex = 2; time.dispatchEvent(new Event('change', { bubbles: true })); }
  set('input[name="name"]', 'Prince Gupta');
  set('input[name="phone"]', '+91 94605 55743');
  f.querySelector('.chip')?.click();
  return { open: true, date: f.querySelector('input[name="date"]')?.value, time: time?.value, name: f.querySelector('input[name="name"]')?.value, phone: f.querySelector('input[name="phone"]')?.value };
});
log();
await p.evaluate(() => { const f = document.querySelector('.sheet-form'); f.querySelector('.submit').click(); });
await new Promise((r) => setTimeout(r, 700));
out.ticket = await p.evaluate(() => {
  const t = document.querySelector('.ticket');
  if (!t || t.hidden) return null;
  return { line: t.querySelector('.ticket-line')?.textContent.replace(/\s+/g, ' ').trim(), ref: t.querySelector('.ticket-ref')?.textContent.trim(), text: t.textContent.replace(/\s+/g, ' ').trim().slice(0, 300) };
});
out.stored = await p.evaluate(() => JSON.parse(localStorage.getItem('terrace.bookings.v1') || '[]').slice(-1)[0] || null);
log();
try { await p.screenshot({ path: '/downloads/shots/180-booking-confirmed.png' }); } catch (e) { out.shotError = String(e).slice(0, 80); }
log();
await b.close();
