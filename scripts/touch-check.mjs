import puppeteer from 'puppeteer-core';
/** Phone checks: walk pad visible, pad moves the camera, drag still looks, tap still books. */
const URL = process.env.APP_URL || 'http://127.0.0.1:5173/';
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--hide-scrollbars', '--force-device-scale-factor=1'],
});
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 90000 });
await page.waitForFunction('window.app && window.app.frames() > 6', { timeout: 90000 });
await page.evaluate(() => { window.app.skip(); window.app.setPresetNow('sunset'); window.app.view(0, -7.4, Math.PI, 0); });
await new Promise((r) => setTimeout(r, 800));

const res = [];
const check = (name, pass, detail) => res.push({ name, pass: !!pass, detail });

const pad = await page.evaluate(() => {
  const el = document.querySelector('.joystick');
  if (!el) return null;
  const cs = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  return { display: cs.display, w: Math.round(r.width), hint: document.querySelector('.hint').textContent.replace(/\s+/g, ' ').trim() };
});
check('walk pad is on screen for touch', pad && pad.display === 'flex' && pad.w > 80, JSON.stringify(pad));
check('hint mentions the walk pad, not tap-the-floor', pad && /Walk pad/i.test(pad.hint) && !/Tap the floor/i.test(pad.hint), pad && pad.hint);

const ticked = await page.evaluate(() => { const a = window.app.frames(); window.app.tick(1 / 60); return [a, window.app.frames()]; });
check('a frame advances the scene', ticked[1] > ticked[0], JSON.stringify(ticked));
const before = await page.evaluate(() => ({ ...window.app.walker.position }));
await page.evaluate(() => {
  const el = document.querySelector('.joystick');
  const r = el.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const opts = { pointerId: 7, bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true };
  el.dispatchEvent(new PointerEvent('pointerdown', { ...opts, clientX: cx, clientY: cy }));
  el.dispatchEvent(new PointerEvent('pointermove', { ...opts, clientX: cx, clientY: cy - 42 }));
});
await page.evaluate(() => { for (let i = 0; i < 90; i++) window.app.tick(1 / 60); });
const during = await page.evaluate(() => ({ pos: { ...window.app.walker.position }, stick: { ...window.app.walker.stick } }));
const moved = Math.hypot(during.pos.x - before.x, during.pos.z - before.z);
check('pushing the pad walks the camera forward', moved > 0.4, 'moved ' + moved.toFixed(2) + ' m, stick ' + JSON.stringify(during.stick));
await page.screenshot({ path: '/downloads/shots/30-phone-walkpad.png' });

await page.evaluate(() => {
  document.querySelector('.joystick').dispatchEvent(new PointerEvent('pointerup', { pointerId: 7, bubbles: true, pointerType: 'touch' }));
});
await new Promise((r) => setTimeout(r, 400));
const released = await page.evaluate(() => ({ stick: { ...window.app.walker.stick }, knob: document.querySelector('.joystick-knob').style.transform }));
check('releasing the pad stops the walk', released.stick.x === 0 && released.stick.y === 0, JSON.stringify(released));

const yawBefore = await page.evaluate(() => window.app.walker.yaw);
await page.touchscreen.touchStart(200, 420);
await page.touchscreen.touchMove(120, 420);
await page.touchscreen.touchEnd();
await new Promise((r) => setTimeout(r, 300));
const yawAfter = await page.evaluate(() => window.app.walker.yaw);
check('drag to look still turns the camera', Math.abs(yawAfter - yawBefore) > 0.05, yawBefore.toFixed(2) + ' -> ' + yawAfter.toFixed(2));

await page.evaluate(() => { window.app.view(0.5, -6.0, Math.PI, -0.08); window.app.renderOnce(); });
const tap = await page.evaluate(() => {
  const app = window.app;
  const mesh = app.world.hits.find((h) => h.userData.tableId === 'H2');
  const e = mesh.matrixWorld.elements;
  const cam = app.camera, m = cam.matrixWorldInverse.elements, p = cam.projectionMatrix.elements;
  const x = e[12], y = e[13], z = e[14];
  const vx = m[0] * x + m[4] * y + m[8] * z + m[12];
  const vy = m[1] * x + m[5] * y + m[9] * z + m[13];
  const vz = m[2] * x + m[6] * y + m[10] * z + m[14];
  const cx = p[0] * vx + p[4] * vy + p[8] * vz + p[12];
  const cy = p[1] * vx + p[5] * vy + p[9] * vz + p[13];
  const cw = p[3] * vx + p[7] * vy + p[11] * vz + p[15];
  return { x: (cx / cw * 0.5 + 0.5) * innerWidth, y: (-cy / cw * 0.5 + 0.5) * innerHeight };
});
await page.evaluate(() => window.app.renderOnce());
const where = await page.evaluate((p) => {
  const el = document.elementFromPoint(p.x, p.y);
  return el ? el.tagName + '.' + (el.className || '') : 'none';
}, tap);
res.push({ name: 'tap target', pass: true, detail: JSON.stringify({ tap, where }) });
await page.touchscreen.tap(tap.x, tap.y);
await new Promise((r) => setTimeout(r, 500));
const bar = await page.evaluate(() => ({ visible: document.querySelector('.seatbar').classList.contains('visible'), title: (document.querySelector('.seatbar-title') || {}).textContent }));
check('tapping a table still opens its seat bar', bar.visible, JSON.stringify(bar));

await browser.close();
const failed = res.filter((r) => !r.pass);
console.log(JSON.stringify({ passed: res.length - failed.length, total: res.length, res, errors }, null, 2));
if (errors.length || failed.length) { console.error('FAIL: ' + (failed.map((f) => f.name).join(', ') || 'console errors')); process.exit(1); }
console.log('OK: phone walk pad works, look and tap still work');
