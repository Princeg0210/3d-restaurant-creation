import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const URL = process.env.LIVE_URL || 'https://princeg0210.github.io/3d-restaurant-creation/';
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
await page.evaluate(() => {
  window.app.skip();
  window.app.setPresetNow('sunset');
  window.app.view(0.5, -6.0, Math.PI, -0.08);
  window.app.renderOnce();
});
const out = {};
out.pad = await page.evaluate(() => {
  const el = document.querySelector('.joystick');
  const cs = el ? getComputedStyle(el) : null;
  return { present: !!el, display: cs && cs.display, hint: document.querySelector('.hint').textContent.replace(/\s+/g, ' ').trim() };
});
await page.screenshot({ path: '/downloads/shots/31-phone-walkpad-live.png' });

// move with the pad (headless pauses rAF, so step frames by hand)
const startPos = await page.evaluate(() => ({ ...window.app.walker.position }));
await page.evaluate(() => {
  const el = document.querySelector('.joystick');
  const r = el.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const o = { pointerId: 9, bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true };
  el.dispatchEvent(new PointerEvent('pointerdown', { ...o, clientX: cx, clientY: cy }));
  el.dispatchEvent(new PointerEvent('pointermove', { ...o, clientX: cx - 30, clientY: cy - 30 }));
  for (let i = 0; i < 60; i++) window.app.tick(1 / 60);
  el.dispatchEvent(new PointerEvent('pointerup', { ...o, pointerId: 9, clientX: cx - 30, clientY: cy - 30 }));
});
const endPos = await page.evaluate(() => ({ ...window.app.walker.position, stick: window.app.walker.stick }));
out.moved = +Math.hypot(endPos.x - startPos.x, endPos.z - startPos.z).toFixed(2);
out.stickAfterRelease = endPos.stick;

// tap a table: touch tap, then a plain click at the same point for comparison
await page.evaluate(() => { window.app.view(0.5, -6.0, Math.PI, -0.08); window.app.renderOnce(); });
const pt = await page.evaluate(() => {
  const app = window.app;
  const cam = app.camera, m = cam.matrixWorldInverse.elements, p = cam.projectionMatrix.elements;
  const seen = new Set();
  for (const mesh of app.world.hits) {
    const id = mesh.userData.tableId;
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const e = mesh.matrixWorld.elements;
    const x = e[12], y = e[13], z = e[14];
    const vx = m[0] * x + m[4] * y + m[8] * z + m[12];
    const vy = m[1] * x + m[5] * y + m[9] * z + m[13];
    const vz = m[2] * x + m[6] * y + m[10] * z + m[14];
    const cx = p[0] * vx + p[4] * vy + p[8] * vz + p[12];
    const cy = p[1] * vx + p[5] * vy + p[9] * vz + p[13];
    const cw = p[3] * vx + p[7] * vy + p[11] * vz + p[15];
    if (cw <= 0) continue;
    const sx = Math.round((cx / cw * 0.5 + 0.5) * innerWidth);
    const sy = Math.round((-cy / cw * 0.5 + 0.5) * innerHeight);
    if (sx > 60 && sx < innerWidth - 40 && sy > 140 && sy < innerHeight - 220) return { x: sx, y: sy, table: id };
  }
  return null;
});
out.point = pt;
await page.evaluate(() => {
  window.__log = [];
  const c = document.querySelector('#scene canvas');
  for (const t of ['pointerdown', 'pointerup', 'pointercancel', 'click', 'touchstart', 'touchend']) {
    c.addEventListener(t, (e) => window.__log.push(t + ':' + (e.pointerType || '') + ':' + Math.round(e.clientX || 0) + ',' + Math.round(e.clientY || 0)), true);
  }
});
await page.touchscreen.tap(pt.x, pt.y);
out.events = await page.evaluate(() => window.__log);
out.pick = await page.evaluate(() => window.__pick || null);
await new Promise((r) => setTimeout(r, 400));
out.afterTouchTap = await page.evaluate(() => ({
  bar: document.querySelector('.seatbar').classList.contains('visible'),
  title: (document.querySelector('.seatbar-title') || {}).textContent || '',
}));
if (!out.afterTouchTap.bar) {
  await page.mouse.click(pt.x, pt.y);
  await new Promise((r) => setTimeout(r, 400));
  out.afterMouseClick = await page.evaluate(() => ({
    bar: document.querySelector('.seatbar').classList.contains('visible'),
    title: (document.querySelector('.seatbar-title') || {}).textContent || '',
  }));
}
await page.screenshot({ path: '/downloads/shots/32-phone-tap-live.png' });
await browser.close();
console.log(JSON.stringify({ out, errors }, null, 2));
