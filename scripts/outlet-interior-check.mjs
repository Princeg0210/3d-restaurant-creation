import puppeteer from 'puppeteer-core';
/** Walk into an outlet, order from its counter, get a token. */
const URL = process.env.LIVE_URL || 'http://127.0.0.1:5173/';
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--hide-scrollbars', '--force-device-scale-factor=1'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1200, height: 760, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 90000 });
await page.waitForFunction('window.app && window.app.frames() > 6', { timeout: 90000 });
const res = [];
const check = (n, p, d) => res.push({ name: n, pass: !!p, detail: d });

// the doorway is open, the glass either side is not
const walk = await page.evaluate(() => ({
  doorway: window.app.walker.collides(-5.5, -23.05),
  glassLeft: window.app.walker.collides(-7.6, -23.05),
  inside: window.app.walker.collides(-5.5, -24.2),
  behindCounter: window.app.walker.collides(-5.5, -26.6),
}));
check('doorway is open and the glass blocks', !walk.doorway && walk.glassLeft && !walk.inside && walk.behindCounter, JSON.stringify(walk));

await page.evaluate(() => { window.app.skip(); window.app.setPresetNow('sunset'); window.app.view(-5.5, -24.4, 0, -0.02); window.app.renderOnce(); });
await page.screenshot({ path: '/downloads/shots/60-mcdonalds-inside.png' });

const pt = await page.evaluate(() => {
  const app = window.app;
  const all = app.world.hits.filter((h) => h.userData.outlet === 'mcdonalds');
  const mesh = all[all.length - 1];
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
  if (cw <= 0) return null;
  return { x: (cx/cw*0.5+0.5)*innerWidth, y: (-cy/cw*0.5+0.5)*innerHeight };
});
check('counter is a hit target', !!pt, JSON.stringify(pt));
await page.mouse.click(pt.x, pt.y);
await new Promise((r) => setTimeout(r, 400));
const panel = await page.evaluate(() => {
  const el = [...document.querySelectorAll('.order-backdrop')].find((e) => e.classList.contains('visible'));
  return {
    open: !!el,
    title: el ? el.querySelector('.order-head h2').textContent : '',
    items: el ? el.querySelectorAll('.order-row').length : 0,
  };
});
check('tapping the counter opens that outlet menu', panel.open && /McDonald/.test(panel.title) && panel.items >= 8, JSON.stringify(panel));

await page.evaluate(() => {
  const el = [...document.querySelectorAll('.order-backdrop')].find((e) => e.classList.contains('visible'));
  const rows = [...el.querySelectorAll('.order-row')];
  const click = (name, n) => {
    const row = rows.find((r) => r.dataset.name === name);
    for (let i = 0; i < n; i++) row.querySelector('.order-plus').click();
  };
  click('McAloo Tikki', 2);
  click('French Fries (large)', 1);
});
await new Promise((r) => setTimeout(r, 300));
const totals = await page.evaluate(() => {
  const el = [...document.querySelectorAll('.order-backdrop')].find((e) => e.classList.contains('visible'));
  return { count: el.querySelector('.order-count').textContent, total: el.querySelector('.order-total').textContent };
});
// 2*65 + 119 = 249, GST 12, total 261

check('outlet totals are right', /3 items/.test(totals.count) && /261/.test(totals.total), JSON.stringify(totals));
await page.screenshot({ path: '/downloads/shots/61-outlet-order.png' });

await page.evaluate(() => { const el = [...document.querySelectorAll('.order-backdrop')].find((e) => e.classList.contains('visible')); el.querySelector('.order-done').click(); });
await new Promise((r) => setTimeout(r, 400));
const ticket = await page.evaluate(() => {
  const el = document.querySelector('.outlet-ticket-backdrop');
  return {
    open: el.classList.contains('visible'),
    token: el.querySelector('.outlet-ticket-token').textContent,
    lines: el.querySelector('.outlet-ticket-lines').textContent.replace(/\s+/g, ' ').trim(),
    total: el.querySelector('.outlet-ticket-total').textContent,
  };
});
check('placing the order gives a token and summary', ticket.open && /Token/.test(ticket.token) && /McAloo/.test(ticket.lines) && /261/.test(ticket.total), JSON.stringify(ticket));
await page.screenshot({ path: '/downloads/shots/62-outlet-token.png' });

// the in-outlet kiosk is a hit target too, and opens the same ordering flow
await page.evaluate(() => { document.querySelector('.outlet-ticket-backdrop').classList.remove('visible'); });
await new Promise((r) => setTimeout(r, 200));
await page.evaluate(() => { window.app.view(-6.4, -24.5, 0.94, 0.0); window.app.renderOnce(); });
const kioskPt = await page.evaluate(() => {
  const app = window.app;
  const all = app.world.hits.filter((h) => h.userData.outletKiosk === 'mcdonalds');
  const mesh = all[0];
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
  if (cw <= 0) return null;
  return { x: (cx/cw*0.5+0.5)*innerWidth, y: (-cy/cw*0.5+0.5)*innerHeight };
});
check('kiosk screen is a hit target', !!kioskPt, JSON.stringify(kioskPt));
if (kioskPt) {
  await page.mouse.click(kioskPt.x, kioskPt.y);
  await new Promise((r) => setTimeout(r, 400));
  const kioskPanel = await page.evaluate(() => {
    const el = [...document.querySelectorAll('.order-backdrop')].find((e) => e.classList.contains('visible'));
    return { open: !!el, title: el ? el.querySelector('.order-head h2').textContent : '', items: el ? el.querySelectorAll('.order-row').length : 0 };
  });
  check('tapping the kiosk opens that outlet menu', kioskPanel.open && /McDonald/.test(kioskPanel.title) && kioskPanel.items >= 8, JSON.stringify(kioskPanel));
  await page.screenshot({ path: '/downloads/shots/67-kiosk-order.png' });
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('.order-backdrop')].find((e) => e.classList.contains('visible'));
    const row = [...el.querySelectorAll('.order-row')].find((r) => r.dataset.name === 'Maharaja Mac');
    row.querySelector('.order-plus').click();
  });
  await new Promise((r) => setTimeout(r, 200));
  const kioskTotal = await page.evaluate(() => {
    const el = [...document.querySelectorAll('.order-backdrop')].find((e) => e.classList.contains('visible'));
    return { count: el.querySelector('.order-count').textContent, sub: el.querySelector('.order-sub').textContent, total: el.querySelector('.order-total').textContent };
  });
  check('kiosk cart totals that outlet item', /1 item/.test(kioskTotal.count) && /219/.test(kioskTotal.sub), JSON.stringify(kioskTotal));
}


await browser.close();
const failed = res.filter((r) => !r.pass);
console.log(JSON.stringify({ passed: res.length - failed.length, total: res.length, res, errors }, null, 2));
if (errors.length || failed.length) { console.error('FAIL'); process.exit(1); }
console.log('OK: outlet interior ordering works');
