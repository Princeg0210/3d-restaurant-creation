import puppeteer from 'puppeteer-core';
/** The kiosk's own touchscreen runs the whole order, tapped in the world. */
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

await page.evaluate(() => {
  const app = window.app;
  app.skip();
  app.setPresetNow('sunset');
  app.view(-7.0, -24.3, 0.647, -0.05);
  app.renderOnce();
});
await page.screenshot({ path: '/downloads/shots/90-kiosk-home.png' });

/** Click a point given in the kiosk canvas' pixel space. */
const tapCanvas = async (cx, cy) => {
  const pt = await page.evaluate((cx, cy) => {
    const app = window.app;
    const mesh = app.world.hits.find((h) => h.userData.kioskScreen === 'mcdonalds');
    const g = mesh.geometry.parameters;
    const u = cx / 640;
    const v = 1 - cy / 1024;
    const p = mesh.position.clone().set((u - 0.5) * g.width, (v - 0.5) * g.height, 0);
    mesh.localToWorld(p);
    p.project(app.camera);
    return { x: (p.x * 0.5 + 0.5) * innerWidth, y: (-p.y * 0.5 + 0.5) * innerHeight };
  }, cx, cy);
  await page.mouse.click(pt.x, pt.y);
  await new Promise((r) => setTimeout(r, 250));
  return pt;
};

const state = () => page.evaluate(() => {
  const ui = window.app.kioskScreen('mcdonalds');
  return {
    state: ui.state,
    count: ui.count,
    subtotal: ui.subtotal,
    token: ui.token,
    total: ui.order ? ui.order.total : 0,
    overlay: !!document.querySelector('.order-backdrop.visible'),
  };
});

check('kiosk starts on its home screen', (await state()).state === 'home', JSON.stringify(await state()));

await tapCanvas(320, 815);
let st = await state();
check('tapping Start order opens the menu on the kiosk screen', st.state === 'menu' && !st.overlay, JSON.stringify(st));
await page.screenshot({ path: '/downloads/shots/91-kiosk-menu.png' });

const prices = await page.evaluate(() =>
  window.app.kioskScreen('mcdonalds').items.slice(0, 2).map((m) => ({ id: m.id, price: m.price, title: m.title }))
);
await tapCanvas(565, 140 + 36);
await tapCanvas(565, 140 + 36);
await tapCanvas(565, 140 + 72 + 36);
st = await state();
const want = prices[0].price * 2 + prices[1].price;
check('taps land on the right items and the cart adds up', st.count === 3 && st.subtotal === want, JSON.stringify({ st, want, prices }));
await page.screenshot({ path: '/downloads/shots/92-kiosk-cart.png' });

await tapCanvas(421, 140 + 36);
st = await state();
check('the minus button takes one back off', st.count === 2 && st.subtotal === prices[0].price + prices[1].price, JSON.stringify(st));

await tapCanvas(471, 874 + 34 + 41);
st = await state();
check('placing the order shows the token on the kiosk screen',
  st.state === 'token' && /^MC-\d{3}$/.test(st.token || '') && st.total === Math.round((prices[0].price + prices[1].price) * 1.05),
  JSON.stringify(st));
await page.screenshot({ path: '/downloads/shots/93-kiosk-token.png' });

await tapCanvas(320, 1024 - 190 + 48);
st = await state();
check('Done clears the cart and goes back to the start', st.state === 'home' && st.count === 0, JSON.stringify(st));

console.log(JSON.stringify({ checks: res, errors }, null, 2));
await browser.close();
const failed = res.filter((r) => !r.pass);
if (errors.length || failed.length) { console.error('FAIL: ' + failed.map((f) => f.name).join('; ')); process.exit(1); }
console.log('OK: the kiosk screen runs the order in the world');
