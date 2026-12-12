import puppeteer from 'puppeteer-core';
/** Seat-level picking: hover and click a chair, see the seat number, book a seat. */
const URL = process.env.LIVE_URL || process.env.APP_URL || 'http://127.0.0.1:5173/';
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--hide-scrollbars', '--force-device-scale-factor=1'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1200, height: 700, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 90000 });
await page.waitForFunction('window.app && window.app.frames() > 6', { timeout: 90000 });
await page.evaluate(() => { window.app.skip(); window.app.setPresetNow('sunset'); window.app.view(4.5, -2.2, Math.PI, -0.04); window.app.renderOnce(); });
const res = [];
const check = (name, pass, detail) => res.push({ name, pass: !!pass, detail });

const project = (tableId, seat) => page.evaluate((tid, s) => {
  const app = window.app;
  const mesh = app.world.hits.find((h) => (tid ? h.userData.tableId === tid : true) && (s ? h.userData.seat === s : !!h.userData.seat));
  if (!mesh) return null;
  const e = mesh.matrixWorld.elements;
  const cam = app.camera, m = cam.matrixWorldInverse.elements, p = cam.projectionMatrix.elements;
  const x = e[12], y = e[13], z = e[14];
  const vx = m[0] * x + m[4] * y + m[8] * z + m[12];
  const vy = m[1] * x + m[5] * y + m[9] * z + m[13];
  const vz = m[2] * x + m[6] * y + m[10] * z + m[14];
  const cx = p[0] * vx + p[4] * vy + p[8] * vz + p[12];
  const cy = p[1] * vx + p[5] * vy + p[9] * vz + p[13];
  const cw = p[3] * vx + p[7] * vy + p[11] * vz + p[15];
  if (cw <= 0) return null;
  const sx = (cx / cw * 0.5 + 0.5) * innerWidth;
  const sy = (-cy / cw * 0.5 + 0.5) * innerHeight;
  if (sx < 60 || sx > innerWidth - 60 || sy < 120 || sy > innerHeight - 200) return null;
  return { x: sx, y: sy, table: mesh.userData.tableId, seat: mesh.userData.seat };
}, tableId, seat);

// find a seat that is on screen: a free one, and one on an occupied table
const findSeat = (wantTaken) => page.evaluate((taken) => {
  const app = window.app;
  const cam = app.camera, m = cam.matrixWorldInverse.elements, p = cam.projectionMatrix.elements;
  const tables = app.world.hits;
  for (const mesh of tables) {
    const id = mesh.userData.tableId, seat = mesh.userData.seat;
    if (!id || !seat) continue;
    const t = app.world.hits.find((h) => h.userData.tableId === id);
    const isTaken = !app.seatInfo(id).available || (app.seatInfo(id).takenSeats || []).includes(seat);
    if (isTaken !== taken) continue;
    const e = mesh.matrixWorld.elements;
    const x = e[12], y = e[13], z = e[14];
    const vx = m[0] * x + m[4] * y + m[8] * z + m[12];
    const vy = m[1] * x + m[5] * y + m[9] * z + m[13];
    const vz = m[2] * x + m[6] * y + m[10] * z + m[14];
    const cx = p[0] * vx + p[4] * vy + p[8] * vz + p[12];
    const cy = p[1] * vx + p[5] * vy + p[9] * vz + p[13];
    const cw = p[3] * vx + p[7] * vy + p[11] * vz + p[15];
    if (cw <= 0) continue;
    const sx = (cx / cw * 0.5 + 0.5) * innerWidth;
    const sy = (-cy / cw * 0.5 + 0.5) * innerHeight;
    if (sx > 60 && sx < innerWidth - 60 && sy > 120 && sy < innerHeight - 220) return { x: sx, y: sy, table: id, seat };
  }
  return null;
}, wantTaken);

// free seat
const p1 = await findSeat(false);
check('chair hit target carries a seat number', !!p1, JSON.stringify(p1));
await page.mouse.move(p1.x, p1.y);
await page.evaluate(() => { for (let i = 0; i < 12; i++) window.app.tick(1 / 60); });
await new Promise((r) => setTimeout(r, 300));
const tip = await page.evaluate(() => ({ visible: document.querySelector('.tooltip').classList.contains('visible'), text: document.querySelector('.tooltip').textContent.replace(/\s+/g, ' ') }));
check('tooltip names the seat and its state', tip.visible && new RegExp('Seat ' + p1.seat).test(tip.text) && /free/i.test(tip.text), tip.text + ' | seat ' + p1.seat);
await page.mouse.click(p1.x, p1.y);
await new Promise((r) => setTimeout(r, 500));
const bar = await page.evaluate(() => ({
  visible: document.querySelector('.seatbar').classList.contains('visible'),
  pills: document.querySelector('.seatbar-pills').textContent.replace(/\s+/g, ' ').trim(),
  reserve: document.querySelector('.seatbar-reserve').textContent,
  disabled: document.querySelector('.seatbar-reserve').disabled,
}));
check('seat bar shows the seat and can reserve it', bar.visible && new RegExp('Seat ' + p1.seat).test(bar.pills) && !bar.disabled, JSON.stringify(bar));

// taken seat: H6 seat 3 shows taken and cannot be reserved
await page.evaluate(() => { window.app.seat('H6', 3); });
await new Promise((r) => setTimeout(r, 400));
const taken = await page.evaluate(() => ({
  pills: document.querySelector('.seatbar-pills').textContent.replace(/\s+/g, ' ').trim(),
  reserve: document.querySelector('.seatbar-reserve').textContent,
  disabled: document.querySelector('.seatbar-reserve').disabled,
}));
check('a taken seat reads taken and cannot be reserved', /Seat 3/.test(taken.pills) && /Seat taken/i.test(taken.pills) && taken.disabled, JSON.stringify(taken));

// book the free seat and check the record carries the seat
await page.evaluate((t, s) => { localStorage.clear(); window.app.seat(t, s); }, p1.table, p1.seat);
await new Promise((r) => setTimeout(r, 300));
await page.evaluate(() => document.querySelector('.seatbar-reserve').click());
await new Promise((r) => setTimeout(r, 300));
await page.type('.sheet-form input[name=name]', 'Seat Test');
await page.type('.sheet-form input[name=phone]', '+91 90000 00000');
await page.click('.sheet-form .submit');
await new Promise((r) => setTimeout(r, 400));
const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('terrace.bookings.v1') || '[]')[0] || null);
check('booking records the seat', stored && stored.seat === p1.seat && stored.tableId === p1.table, JSON.stringify(stored && { tableId: stored.tableId, seat: stored.seat }));
await page.screenshot({ path: '/downloads/shots/40-seat-bar.png' });
await browser.close();
const failed = res.filter((r) => !r.pass);
console.log(JSON.stringify({ passed: res.length - failed.length, total: res.length, res, errors }, null, 2));
if (errors.length || failed.length) { console.error('FAIL'); process.exit(1); }
console.log('OK: seat picking works');
