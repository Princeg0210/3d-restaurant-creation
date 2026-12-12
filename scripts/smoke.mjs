import puppeteer from 'puppeteer-core';

/** Functional checks: click a table, click the floor, walk with keys, submit a booking. */
const URL = process.env.APP_URL || 'http://127.0.0.1:5173/';
const results = [];
const errors = [];

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--hide-scrollbars', '--force-device-scale-factor=1'],
});
const page = await browser.newPage();
await page.setViewport({ width: 640, height: 400, deviceScaleFactor: 1 });
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

await page.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 });
await page.waitForFunction('window.app && window.app.frames() > 6', { timeout: 60000 });
await page.evaluate(() => window.app.skip());

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (name, pass, detail) => results.push({ name, pass: !!pass, detail });

// stand in the hall facing the sea wall
await page.evaluate(() => { window.app.setPresetNow('sunset'); window.app.view(2.0, -6.0, Math.PI, -0.08); });
await sleep(600);

// 1. hover + click a table: project H2's world position to screen, click it
const hit = await page.evaluate(() => {
  const app = window.app;
  const mesh = app.world.hits.find((h) => h.userData.tableId === 'H2');
  if (!mesh) return null;
  const e = mesh.matrixWorld.elements;
  const cam = app.camera;
  const m = cam.matrixWorldInverse.elements;
  const p = cam.projectionMatrix.elements;
  const x = e[12], y = e[13], z = e[14];
  const vx = m[0] * x + m[4] * y + m[8] * z + m[12];
  const vy = m[1] * x + m[5] * y + m[9] * z + m[13];
  const vz = m[2] * x + m[6] * y + m[10] * z + m[14];
  const cx = p[0] * vx + p[4] * vy + p[8] * vz + p[12];
  const cy = p[1] * vx + p[5] * vy + p[9] * vz + p[13];
  const cw = p[3] * vx + p[7] * vy + p[11] * vz + p[15];
  return {
    x: (cx / cw * 0.5 + 0.5) * window.innerWidth,
    y: (-cy / cw * 0.5 + 0.5) * window.innerHeight,
  };
});
check('table mesh found for H2', !!hit, JSON.stringify(hit));
if (hit) {
  await page.mouse.move(hit.x, hit.y);
  await sleep(1500);
  const tip = await page.evaluate(() => {
    const el = document.querySelector('.tooltip');
    return { visible: el.classList.contains('visible'), text: el.textContent };
  });
  check('hover tooltip shows table + status', tip.visible && /H2/.test(tip.text), tip.text);
  await page.mouse.click(hit.x, hit.y);
  await sleep(400);
  const bar = await page.evaluate(() => {
    const el = document.querySelector('.seatbar');
    return {
      visible: el.classList.contains('visible'),
      title: el.querySelector('.seatbar-title').textContent,
      spend: el.querySelector('.amount').textContent,
      zone: el.querySelector('.seatbar-zone').textContent,
    };
  });
  check('clicking a table opens its seat bar', bar.visible && bar.title === 'Table H2',
    JSON.stringify(bar));
  check('seat bar shows zone and INR minimum spend', /Dining Hall/.test(bar.zone) && /₹/.test(bar.spend),
    bar.zone + ' / ' + bar.spend);
}

// 2. click the floor to walk (close the seat bar first so it cannot eat the click)
await page.evaluate(() => document.querySelector('.seatbar-close').click());
await sleep(400);
const before = await page.evaluate(() => ({ ...window.app.walker.position }));
await page.mouse.click(320, 340);
await sleep(300);
const target = await page.evaluate(() => window.app.walker.target
  ? { x: window.app.walker.target.x, z: window.app.walker.target.z } : null);
check('clicking the floor sets a walk target', !!target, JSON.stringify(target));
await sleep(1500);
const after = await page.evaluate(() => ({ ...window.app.walker.position }));
const moved = Math.hypot(after.x - before.x, after.z - before.z);
check('camera walks toward the clicked point', moved > 0.3, 'moved ' + moved.toFixed(2) + ' m');

// 3. walk with the W key
const beforeKey = await page.evaluate(() => ({ ...window.app.walker.position }));
await page.keyboard.down('KeyW');
await sleep(1500);
await page.keyboard.up('KeyW');
const afterKey = await page.evaluate(() => ({ ...window.app.walker.position }));
const movedKey = Math.hypot(afterKey.x - beforeKey.x, afterKey.z - beforeKey.z);
check('W key walks the camera', movedKey > 0.3, 'moved ' + movedKey.toFixed(2) + ' m');

// 4. walls block: walk hard into the sea wall and confirm we stop short of it
const collision = await page.evaluate(() => ({
  throughSeaWall: window.app.walker.collides(2, 8.05),
  throughSideWall: window.app.walker.collides(-12.1, 0),
  throughTable: window.app.walker.collides(2, -3),
  openFloor: window.app.walker.collides(2, -6),
}));
check('walls and tables block the camera, open floor does not',
  collision.throughSeaWall && collision.throughSideWall && collision.throughTable && !collision.openFloor,
  JSON.stringify(collision));

// 5. mood switch changes the sun
const sun = await page.evaluate(async () => {
  const before = window.app.moods.sun.intensity;
  window.app.setPresetNow('night');
  const night = window.app.moods.sun.intensity;
  window.app.setPresetNow('day');
  return { before, night, day: window.app.moods.sun.intensity };
});
check('mood switch changes the sun', sun.night < sun.day, JSON.stringify(sun));

// 6. reservation: open, fill, submit, confirm + persisted
await page.evaluate(() => { localStorage.clear(); window.app.book('H2'); });
await sleep(300);
await page.type('.sheet-form input[name=name]', 'Test Guest');
await page.type('.sheet-form input[name=phone]', '+91 90000 00000');
await page.click('.sheet-form .submit');
await sleep(400);
const booking = await page.evaluate(() => {
  const stored = JSON.parse(localStorage.getItem('terrace.bookings.v1') || '[]');
  const ticket = document.querySelector('.ticket');
  return {
    count: stored.length,
    ref: stored[0] ? stored[0].reference : null,
    table: stored[0] ? stored[0].tableId : null,
    ticketVisible: !ticket.hidden && ticket.offsetParent !== null,
    ticketText: ticket.textContent.replace(/\s+/g, ' ').trim().slice(0, 120),
    icsHref: (document.querySelector('.ticket-ics') || {}).getAttribute
      ? document.querySelector('.ticket-ics').getAttribute('href') : null,
  };
});
check('booking saved to localStorage', booking.count === 1 && booking.table === 'H2', JSON.stringify(booking));
check('confirmation ticket shown with reference', booking.ticketVisible && /Reference TR-/.test(booking.ticketText), booking.ticketText);
check('ics download link built', !!booking.icsHref && booking.icsHref.startsWith('data:text/calendar'), (booking.icsHref || '').slice(0, 40));

// 7. validation rejects a short phone
const invalid = await page.evaluate(() => {
  window.app.book('H2');
  const form = document.querySelector('.sheet-form');
  form.querySelector('[name=name]').value = 'Test Guest';
  form.querySelector('[name=phone]').value = '123';
  form.dispatchEvent(new Event('submit', { cancelable: true }));
  const err = form.querySelector('.form-error');
  return { hidden: err.hidden, text: err.textContent };
});
check('short phone number is rejected', !invalid.hidden, invalid.text);

const frames = await page.evaluate(() => window.app.frames());
await browser.close();

const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ frames, errors, passed: results.length - failed.length, total: results.length, results }, null, 2));
if (errors.length) { console.error('FAIL: console/page errors'); process.exit(1); }
if (failed.length) { console.error('FAIL: ' + failed.map((f) => f.name).join(', ')); process.exit(1); }
console.log('OK: all functional checks passed');
