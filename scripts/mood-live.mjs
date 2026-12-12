import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { PNG } from 'pngjs';
const URL = process.env.LIVE_URL || 'https://princeg0210.github.io/3d-restaurant-creation/';
const OUT = '/downloads/shots';
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--hide-scrollbars', '--force-device-scale-factor=1'],
});
function mean(file) {
  const png = PNG.sync.read(fs.readFileSync(file));
  let s = 0, n = 0;
  for (let y = 0; y < png.height; y += 4) for (let x = 0; x < png.width; x += 4) {
    const i = (png.width * y + x) << 2;
    s += 0.2126 * png.data[i] + 0.7152 * png.data[i + 1] + 0.0722 * png.data[i + 2]; n++;
  }
  return +(s / n).toFixed(1);
}
const out = [];
const ONLY = (process.env.VIEWPORT || 'desktop,phone').split(',');
for (const vp of [{ name: 'desktop', w: 1200, h: 700 }, { name: 'phone', w: 390, h: 844 }].filter((v) => ONLY.includes(v.name))) {
  const page = await browser.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => errors.push('requestfailed ' + r.url()));
  await page.setViewport({ width: vp.w, height: vp.h, deviceScaleFactor: 1, isMobile: vp.name === 'phone', hasTouch: vp.name === 'phone' });
  await page.goto(URL, { waitUntil: 'networkidle2', timeout: 90000 });
  await page.waitForFunction('window.app && window.app.frames() > 6', { timeout: 90000 });
  await page.evaluate(() => { window.app.skip(); window.app.view(0.5, -6.0, Math.PI, -0.08); });
  await new Promise((r) => setTimeout(r, 900));
  const means = {};
  for (const mood of ['day', 'night', 'sunset']) {
    await page.evaluate((m) => [...document.querySelectorAll('.moods button')].find((b) => b.dataset.mood === m).click(), mood);
    await new Promise((r) => setTimeout(r, 950));
    const f = `${OUT}/fix-${mood}-${vp.name}.png`;
    await page.screenshot({ path: f });
    means[mood + '@' + Date.now() % 1000] = mean(f);
  }
  out.push({ viewport: vp.name, means, errors, ambientNaN: await page.evaluate(() => !Number.isFinite(window.app.moods.ambient.intensity)) });
  await page.close();
}
await browser.close();
console.log(JSON.stringify(out, null, 2));
