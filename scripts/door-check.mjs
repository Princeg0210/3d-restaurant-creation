import puppeteer from 'puppeteer-core';
/** Doors swing open on approach and shut behind the player. */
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

const out = await page.evaluate(() => {
  const app = window.app;
  app.skip();
  app.setPresetNow('sunset');
  const doors = app.world.doors.doors;
  const mc = doors[0]; // McDonald's outlet door
  const entrance = doors[doors.length - 1];
  const angles = () => doors.map((d) => +d.angle.toFixed(3));
  // drive the doors straight with a position, so the check does not need a
  // full render for every frame
  const settle = (n, pos) => { for (let i = 0; i < n; i++) app.world.doors.update(1 / 60, pos); };

  settle(120, { x: 0, z: -12 });
  const closedFar = angles();

  settle(70, { x: mc.cx, z: mc.cz + 2.2 });
  const openNear = +mc.angle.toFixed(3);

  settle(60, { x: mc.cx, z: mc.cz - 1.6 }); // just inside the shop
  const openInside = +mc.angle.toFixed(3);

  settle(160, { x: mc.cx, z: mc.cz - 3.2 }); // well inside
  const closedInside = +mc.angle.toFixed(3);

  // sweep through the doorway and record the widest the leaf ever gets
  settle(120, { x: mc.cx, z: mc.cz + 4 });
  let maxAngle = 0;
  for (let z = mc.cz + 4; z > mc.cz - 4; z -= 0.12) {
    app.world.doors.update(1 / 60, { x: mc.cx, z });
    maxAngle = Math.max(maxAngle, mc.angle);
  }
  settle(200, { x: mc.cx, z: mc.cz - 4 });
  const afterPass = +mc.angle.toFixed(3);

  // the restaurant's own entrance, approached from the street side
  settle(80, { x: 0, z: entrance.cz - 2.0 });
  const entranceOpen = doors.slice(-2).map((d) => +d.angle.toFixed(3));
  settle(200, { x: 0, z: entrance.cz + 4.5 });
  const entranceClosed = doors.slice(-2).map((d) => +d.angle.toFixed(3));

  return { count: doors.length, closedFar, openNear, openInside, closedInside, maxAngle: +maxAngle.toFixed(3), limit: mc.openAngle, afterPass, entranceOpen, entranceClosed, entranceCz: entrance.cz };
});

check('doors exist for three outlets and the restaurant entrance', out.count === 5, 'doors=' + out.count);
check('all shut while the player is away', out.closedFar.every((a) => Math.abs(a) < 0.02), JSON.stringify(out.closedFar));
check('outlet door swings open as you approach', out.openNear > 1.2, 'angle=' + out.openNear);
check('outlet door opens from inside too', out.openInside > 1.2, 'angle=' + out.openInside);
check('outlet door shuts behind you', out.closedInside < 0.15, 'angle=' + out.closedInside);
check('leaf stops at the frame, never through it', out.maxAngle <= out.limit + 0.001 && out.maxAngle > 1.2, 'max=' + out.maxAngle + ' limit=' + out.limit);
check('shut again after walking through', Math.abs(out.afterPass) < 0.15, 'angle=' + out.afterPass);
check('restaurant entrance leaves open on approach', out.entranceOpen.every((a) => a > 1.2), JSON.stringify(out.entranceOpen));
check('restaurant entrance leaves shut again', out.entranceClosed.every((a) => Math.abs(a) < 0.15), JSON.stringify(out.entranceClosed));

const failed = res.filter((r) => !r.pass);
console.log(JSON.stringify({ checks: res, errors }, null, 2));
await browser.close();
if (errors.length) { console.log('FAIL: console errors'); process.exit(1); }
if (failed.length) { console.log('FAIL: ' + failed.map((f) => f.name).join('; ')); process.exit(1); }
console.log('OK: doors open on approach and shut behind');
