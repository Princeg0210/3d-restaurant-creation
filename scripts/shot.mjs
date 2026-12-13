import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

const URL = process.env.APP_URL || 'http://127.0.0.1:5173/';
const OUT = process.env.OUT_DIR || '/downloads/shots';
const want = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });

const SHOTS = {
  entrance:   { name: '01-entrance-day', mood: 'day', view: [0, -16.0, Math.PI, 0.05] },
  hallDay:    { name: '02-hall-day', mood: 'day', view: [0.5, -6.0, Math.PI, -0.08] },
  hallSunset: { name: '03-hall-sunset', mood: 'sunset', view: [0.5, -6.0, Math.PI, -0.08] },
  night:      { name: '04-hall-night', mood: 'night', view: [2.0, 3.0, Math.PI * 0.92, -0.02] },
  seatbar:    { name: '05-seatbar', mood: 'sunset', view: [1.0, 2.6, Math.PI, -0.06], seat: 'H5' },
  floorplan:  { name: '06-floorplan', mood: 'sunset', view: [1.0, 2.6, Math.PI, -0.06], plan: true },
  booking:    { name: '07-booking-sheet', mood: 'sunset', view: [1.0, 2.6, Math.PI, -0.06], book: 'H2' },
  terrace:    { name: '08-terrace-day', mood: 'day', view: [1.0, 8.6, Math.PI, -0.02] },
  bar:        { name: '09-bar-night', mood: 'night', view: [-8.5, -1.5, Math.PI * 0.5, 0.0] },
  street:     { name: '11-street-day', mood: 'day', view: [0.5, -13.0, 0, 0.08] },
  terraceSunset: { name: '17-terrace-sunset', mood: 'sunset', view: [1.0, 9.4, Math.PI, -0.02] },
  pool:       { name: '18-pool-sunset', mood: 'sunset', view: [7.0, 11.4, -1.5, -0.3] },
  poolDay:    { name: '19-pool-day', mood: 'day', view: [7.0, 11.4, -1.5, -0.3] },
  poolFalls:  { name: '22-pool-falls', mood: 'sunset', view: [7.6, 8.9, -2.45, -0.02] },
  outlets:    { name: '23-outlets-day', mood: 'day', view: [0.0, -12.6, 0, 0.05] },
  outletsNight: { name: '24-outlets-night', mood: 'night', view: [0.0, -12.6, 0, 0.05] },
  kiosk:      { name: '25-kiosk', mood: 'sunset', view: [3.4, -13.6, Math.PI + 0.52, -0.02] },
  menuSheet:  { name: '26-menu-sheet', mood: 'sunset', view: [0.5, -6.0, Math.PI, -0.08], menu: true },
  menuCard:   { name: '27-menu-card', mood: 'sunset', view: [1.2, -4.4, Math.PI, -0.42] },
  kioskUI:    { name: '28-kiosk-ui', mood: 'sunset', view: [3.4, -13.6, Math.PI + 0.52, -0.02], kiosk: true },
  outletInside: { name: '63-outlet-inside', mood: 'sunset', view: [-5.0, -23.4, 0.65, 0.05] },
  outletInsideDay: { name: '64-outlet-inside-day', mood: 'day', view: [-5.0, -23.4, 0.65, 0.05] },
  outletKiosk: { name: '65-outlet-kiosk', mood: 'sunset', view: [-6.4, -24.5, 0.94, 0.0] },
  outletKioskDay: { name: '66-outlet-kiosk-day', mood: 'day', view: [-6.4, -24.5, 0.94, 0.0] },
  poolTop:    { name: '21-pool-top', mood: 'day', freeCam: { pos: [10.3, 5.0, 11.8], rot: [-Math.PI / 2, 0, 0] } },
  booked:     { name: '12-booked-table', mood: 'sunset', view: [2.0, -3.0, -Math.PI / 2, -0.04] },
  bookedNight:{ name: '13-booked-table-night', mood: 'night', view: [3.0, -1.2, -Math.PI / 2.4, -0.04] },
  occupiedBar:{ name: '14-occupied-seatbar', mood: 'sunset', view: [3.0, -1.2, -Math.PI / 2.4, -0.04], seat: 'H3' },
  bookedTop:  { name: '15-booked-top', mood: 'day', freeCam: { pos: [6.5, 7.0, -3.0], rot: [-Math.PI / 2, 0, 0] } },
  bookedSide: { name: '16-booked-side', mood: 'day', freeCam: { pos: [6.5, 1.4, 1.6], rot: [-0.15, 0, 0] } },
  confirmed:  { name: '10-confirmation', mood: 'sunset', view: [1.0, 2.6, Math.PI, -0.06], confirm: 'H2' },
};

const errors = [];
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: [
    '--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--hide-scrollbars', '--force-device-scale-factor=1',
  ],
});
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url() + ' ' + (r.failure()?.errorText || '')));

const t0 = Date.now();
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 });
await page.waitForFunction('window.app && window.app.frames() > 6', { timeout: 60000 });
await page.evaluate(() => window.app.skip());
const readyMs = Date.now() - t0;
const size = await page.evaluate(() => [window.innerWidth, window.innerHeight]);

const keys = want.length ? want : Object.keys(SHOTS);
const report = [];
for (const key of keys) {
  const s = SHOTS[key];
  if (!s) { errors.push('unknown shot ' + key); continue; }
  const ts = Date.now();
  await page.evaluate((cfg) => {
    const app = window.app;
    document.querySelectorAll('.sheet-backdrop.visible, .plan-backdrop.visible, .kiosk-backdrop.visible, .menu-backdrop.visible').forEach((el) => el.classList.remove('visible'));
    const sb = document.querySelector('.seatbar');
    if (sb) sb.classList.remove('visible');
    if (cfg.mood) app.setPresetNow(cfg.mood);
    if (cfg.view) app.view(...cfg.view);
    if (cfg.seat) app.seat(cfg.seat);
    if (cfg.book) app.book(cfg.book);
    if (cfg.plan) app.plan();
    if (cfg.menu) app.menu();
    if (cfg.kiosk) app.kiosk();
    if (cfg.freeCam) {
      app.freeze();
      app.camera.position.set(...cfg.freeCam.pos);
      app.camera.rotation.order = 'YXZ';
      app.camera.rotation.set(...cfg.freeCam.rot);
      app.renderOnce();
      return;
    }
    if (cfg.confirm) {
      app.book(cfg.confirm);
      const form = document.querySelector('.sheet-form');
      form.querySelector('[name=name]').value = 'Test Guest';
      form.querySelector('[name=phone]').value = '+91 90000 00000';
      form.dispatchEvent(new Event('submit', { cancelable: true }));
    }
    app.freeze();
  }, s);
  const file = path.join(OUT, s.name + '.png');
  await page.screenshot({ path: file });
  const png = PNG.sync.read(fs.readFileSync(file));
  const colours = new Set();
  let sum = 0, sum2 = 0, n = 0;
  for (let y = 0; y < png.height; y += 5) {
    for (let x = 0; x < png.width; x += 5) {
      const i = (png.width * y + x) << 2;
      const r = png.data[i], g = png.data[i + 1], b = png.data[i + 2];
      colours.add((r >> 3) + ',' + (g >> 3) + ',' + (b >> 3));
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      sum += lum; sum2 += lum * lum; n++;
    }
  }
  const mean = sum / n;
  report.push({
    shot: key, file: path.basename(file), px: png.width + 'x' + png.height,
    colours: colours.size, mean: +mean.toFixed(1),
    sd: +Math.sqrt(sum2 / n - mean * mean).toFixed(1), ms: Date.now() - ts,
  });
}
const frames = await page.evaluate(() => window.app.frames());
await browser.close();

console.log(JSON.stringify({ readyMs, frames, innerSize: size, errors, report }, null, 2));
const blank = report.filter((r) => r.colours < 40 || r.sd < 6);
if (errors.length) { console.error('FAIL: console/page errors'); process.exit(1); }
if (blank.length) { console.error('FAIL: blank-looking frames: ' + blank.map((b) => b.shot).join(', ')); process.exit(1); }
console.log('OK: all frames rendered with detail, no console errors');
