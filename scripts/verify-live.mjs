import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { PNG } from 'pngjs';

/** Verify the deployed GitHub Pages build actually renders the 3D scene. */
const URL = process.env.LIVE_URL || 'https://princeg0210.github.io/3d-restaurant-creation/';
const OUT = '/downloads/shots';
fs.mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--hide-scrollbars', '--force-device-scale-factor=1'],
});

function analyse(file) {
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
  return { px: png.width + 'x' + png.height, colours: colours.size, mean: +mean.toFixed(1), sd: +Math.sqrt(sum2 / n - mean * mean).toFixed(1) };
}

const runs = [];
const VPS = (process.env.VIEWPORTS || 'desktop,phone').split(',');
const ALL_VPS = [{ name: 'desktop', width: 1600, height: 900 }, { name: 'phone', width: 390, height: 844 }];
for (const vp of ALL_VPS.filter((v) => VPS.includes(v.name))) {
  const page = await browser.newPage();
  const errors = [];
  const failed = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => failed.push(r.url() + ' ' + (r.failure()?.errorText || '')));
  await page.setViewport({ width: vp.width, height: vp.height, deviceScaleFactor: 1, isMobile: vp.name === 'phone', hasTouch: vp.name === 'phone' });
  const t0 = Date.now();
  await page.goto(URL, { waitUntil: 'networkidle2', timeout: 90000 });
  await page.waitForFunction('window.app && window.app.frames() > 6', { timeout: 90000 });
  const readyMs = Date.now() - t0;
  const introVisible = await page.evaluate(() => {
    const el = document.getElementById('intro');
    return !!el && !el.classList.contains('hidden') && window.app.intro.active;
  });
  await page.screenshot({ path: OUT + '/live-intro-' + vp.name + '.png' });
  await page.evaluate(() => { window.app.intro.setProgress(0.55); window.app.renderOnce(); });
  await page.screenshot({ path: OUT + '/live-intro-mid-' + vp.name + '.png' });
  await page.evaluate(() => { window.app.skip(); window.app.setPresetNow('sunset'); window.app.view(0.5, -6.0, Math.PI, -0.08); window.app.freeze(); });
  const file = OUT + '/live-' + vp.name + '.png';
  await page.screenshot({ path: file });
  const stats = analyse(file);
  const info = await page.evaluate(() => ({
    title: document.title,
    frames: window.app.frames(),
    tables: window.app.world.hits.length,
    canvas: (() => { const c = document.querySelector('#scene canvas'); return c ? c.width + 'x' + c.height : 'none'; })(),
    drawCalls: window.app.renderer.info.render.calls,
    triangles: window.app.renderer.info.render.triangles,
    fx: { ...window.app.flags, sunVisible: window.app.fx.sunVisible, shafts: window.app.flags.shafts },
  }));
  if (vp.name === 'desktop') {
    await page.evaluate(() => { window.app.setPresetNow('sunset'); window.app.view(2.0, -3.0, -Math.PI / 2, -0.04); window.app.renderOnce(); });
    await new Promise((r) => setTimeout(r, 300));
    await page.screenshot({ path: OUT + '/live-booked.png' });
  }
  // mood buttons must repaint, not black the screen out
  const moodMeans = {};
  for (const mood of ['day', 'night', 'sunset']) {
    await page.evaluate((m) => {
      const btn = [...document.querySelectorAll('.moods button')].find((b) => b.dataset.mood === m);
      btn.click();
    }, mood);
    await new Promise((r) => setTimeout(r, 1600));
    const f = OUT + '/live-mood-' + mood + '-' + vp.name + '.png';
    await page.screenshot({ path: f });
    moodMeans[mood] = analyse(f).mean;
  }
  const ui = await page.evaluate(() => {
    window.app.seat('T3');
    const bar = document.querySelector('.seatbar');
    window.app.book('T3');
    const sheet = document.querySelector('.sheet-backdrop');
    const open = sheet.classList.contains('visible');
    sheet.classList.remove('visible');
    return { seatbar: bar.classList.contains('visible'), sheetOpen: open };
  });
  runs.push({ viewport: vp.name, url: URL, readyMs, introVisible, moodMeans, stats, info, ui, errors, failed });
  await page.close();
}
await browser.close();
console.log(JSON.stringify(runs, null, 2));
const bad = runs.filter((r) => r.errors.length || r.failed.length || r.stats.colours < 40 || r.stats.sd < 6 || !r.ui.sheetOpen || !r.introVisible || ['day', 'night', 'sunset'].some((m) => !(r.moodMeans[m] > 40)));
if (bad.length) { console.error('FAIL: ' + bad.map((b) => b.viewport).join(', ')); process.exit(1); }
console.log('OK: live build renders on desktop and phone, no console or network errors');
