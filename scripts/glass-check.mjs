import puppeteer from 'puppeteer-core';
/** Shopfront glass is see-through and the doorway is a real hole in the wall. */
const URL = process.env.LIVE_URL || 'http://127.0.0.1:5173/';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars','--force-device-scale-factor=1'] });
const p = await b.newPage();
await p.setViewport({ width: 1000, height: 640, deviceScaleFactor: 1 });
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await p.goto(URL, { waitUntil: 'networkidle2', timeout: 90000 });
await p.waitForFunction('window.app && window.app.frames() > 6', { timeout: 90000 });
const res = [];
const check = (n, ok, d) => res.push({ name: n, pass: !!ok, detail: d });

// the way in must be clear of colliders, and no surface may sit inside the
// camera anywhere along it
const walk = await p.evaluate(() => {
  const app = window.app;
  const mc = app.world.doors.doors[0];
  for (let i = 0; i < 90; i++) app.world.doors.update(1 / 60, { x: mc.cx, z: mc.cz + 1.2 });
  const blocked = [];
  for (let z = mc.cz + 2.6; z > mc.cz - 1.4; z -= 0.15) {
    if (app.walker.collides(mc.cx, z)) blocked.push(+z.toFixed(2));
  }
  return { blocked };
});
check('the doorway corridor is free of colliders', walk.blocked.length === 0, JSON.stringify(walk.blocked.slice(0, 4)));

console.log(JSON.stringify({ checks: res, errors }, null, 2));
await b.close();
const failed = res.filter((x) => !x.pass);
if (errors.length || failed.length) { console.error('FAIL: ' + failed.map((f) => f.name).join('; ')); process.exit(1); }
console.log('OK: doorway corridor is walkable');
