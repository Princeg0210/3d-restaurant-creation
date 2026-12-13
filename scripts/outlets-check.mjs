import puppeteer from 'puppeteer-core';
/** Kiosk and menu flows: tap the kiosk screen, book from it, open the menu. */
const URL = process.env.LIVE_URL || 'http://127.0.0.1:5173/';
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
await page.evaluate(() => { window.app.skip(); window.app.setPresetNow('sunset'); window.app.view(6.2, -13.6, Math.PI, -0.05); window.app.renderOnce(); });
const res = [];
const check = (n, p, d) => res.push({ name: n, pass: !!p, detail: d });

const pt = await page.evaluate(() => {
  const app = window.app;
  const mesh = app.world.hits.find((h) => h.userData.kiosk);
  if (!mesh) return null;
  const e = mesh.matrixWorld.elements;
  const cam = app.camera, m = cam.matrixWorldInverse.elements, p = cam.projectionMatrix.elements;
  const x = e[12], y = e[13], z = e[14];
  const vx = m[0]*x + m[4]*y + m[8]*z + m[12];
  const vy = m[1]*x + m[5]*y + m[9]*z + m[13];
  const vz = m[2]*x + m[6]*y + m[10]*z + m[14];
  const cx = p[0]*vx + p[4]*vy + p[8]*vz + p[12];
  const cy = p[1]*vx + p[5]*vy + p[9]*vz + p[13];
  const cw = p[3]*vx + p[7]*vy + p[11]*vz + p[15];
  return { x: (cx/cw*0.5+0.5)*innerWidth, y: (-cy/cw*0.5+0.5)*innerHeight };
});
check('kiosk screen is a hit target', !!pt, JSON.stringify(pt));
await page.mouse.click(pt.x, pt.y);
await new Promise((r) => setTimeout(r, 400));
const kioskOpen = await page.evaluate(() => document.querySelector('.kiosk-backdrop').classList.contains('visible'));
check('tapping the kiosk opens the booking screen', kioskOpen, String(kioskOpen));

const picked = await page.evaluate(() => {
  const btn = [...document.querySelectorAll('.kiosk-table')].find((b) => !b.disabled);
  if (!btn) return null;
  const id = btn.dataset.table;
  btn.click();
  return id;
});
await new Promise((r) => setTimeout(r, 400));
const afterPick = await page.evaluate(() => ({
  sheet: document.querySelector('.sheet-backdrop').classList.contains('visible'),
  title: (document.querySelector('.stub-title') || {}).textContent || '',
  kioskClosed: !document.querySelector('.kiosk-backdrop').classList.contains('visible'),
}));
check('picking a table on the kiosk opens the reservation sheet', afterPick.sheet && afterPick.kioskClosed, JSON.stringify({ picked, ...afterPick }));
await page.evaluate(() => { document.querySelector('.sheet-close').click(); });

const menu = await page.evaluate(() => {
  document.getElementById('menuBtn').click();
  const el = document.querySelector('.menu-backdrop');
  return { open: el.classList.contains('visible'), items: el.querySelectorAll('.menu-block li').length, first: el.querySelector('.menu-name').textContent };
});
check('menu opens with priced dishes', menu.open && menu.items >= 20, JSON.stringify(menu));
await page.screenshot({ path: '/downloads/shots/29-menu-live.png' });
await page.evaluate(() => document.querySelector('.menu-close').click());

// tapping the menu card on a table opens the menu
await page.evaluate(() => { window.app.view(1.2, -4.2, Math.PI, -0.4); window.app.renderOnce(); });
const card = await page.evaluate(() => {
  const app = window.app;
  const cam = app.camera, m = cam.matrixWorldInverse.elements, p = cam.projectionMatrix.elements;
  for (const mesh of app.world.hits) {
    if (!mesh.userData.menu) continue;
    const e = mesh.matrixWorld.elements;
    const x = e[12], y = e[13], z = e[14];
    const vx = m[0]*x + m[4]*y + m[8]*z + m[12];
    const vy = m[1]*x + m[5]*y + m[9]*z + m[13];
    const vz = m[2]*x + m[6]*y + m[10]*z + m[14];
    const cx = p[0]*vx + p[4]*vy + p[8]*vz + p[12];
    const cy = p[1]*vx + p[5]*vy + p[9]*vz + p[13];
    const cw = p[3]*vx + p[7]*vy + p[11]*vz + p[15];
    if (cw <= 0) continue;
    const sx = (cx/cw*0.5+0.5)*innerWidth;
    const sy = (-cy/cw*0.5+0.5)*innerHeight;
    if (sx > 40 && sx < innerWidth - 40 && sy > 60 && sy < innerHeight - 60) return { x: sx, y: sy, table: mesh.userData.tableId };
  }
  return null;
});
check('table menu card is a hit target', !!card, JSON.stringify(card));
if (card) {
  await page.mouse.click(card.x, card.y);
  await new Promise((r) => setTimeout(r, 400));
}
const cardMenu = await page.evaluate(() => document.querySelector('.menu-backdrop').classList.contains('visible'));
check('tapping the table menu card opens the menu', cardMenu, String(cardMenu));

await browser.close();
const failed = res.filter((r) => !r.pass);
console.log(JSON.stringify({ passed: res.length - failed.length, total: res.length, res, errors }, null, 2));
if (errors.length || failed.length) { console.error('FAIL'); process.exit(1); }
console.log('OK: kiosk and menu flows work');
