import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { PNG } from 'pngjs';

/** Tap Day / Night / Sunset on the live site and check the frame does not go black. */
const URL = process.env.LIVE_URL || 'https://princeg0210.github.io/3d-restaurant-creation/';
const OUT = '/downloads/shots';
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--hide-scrollbars', '--force-device-scale-factor=1'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1200, height: 700, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 90000 });
await page.waitForFunction('window.app && window.app.frames() > 6', { timeout: 90000 });

function lum(file) {
  const png = PNG.sync.read(fs.readFileSync(file));
  let sum = 0, n = 0;
  for (let y = 0; y < png.height; y += 4) for (let x = 0; x < png.width; x += 4) {
    const i = (png.width * y + x) << 2;
    sum += 0.2126 * png.data[i] + 0.7152 * png.data[i + 1] + 0.0722 * png.data[i + 2]; n++;
  }
  return +(sum / n).toFixed(1);
}

const out = [];
async function snap(label) {
  const f = `${OUT}/mood-${label}.png`;
  await page.screenshot({ path: f });
  const info = await page.evaluate(() => ({
    mood: window.app.mood(),
    mix: window.app.fx.grade.material.uniforms.uMix.value,
    lutA: !!window.app.fx.grade.material.uniforms.uLutA.value,
    lutB: !!window.app.fx.grade.material.uniforms.uLutB.value,
    calls: window.app.stats().calls,
    lost: window.app.renderer.getContext().isContextLost(),
    exposure: window.app.renderer.toneMappingExposure,
    sun: window.app.moods.sun.intensity,
    env: !!window.app.scene.environment,
  }));
  out.push({ label, mean: lum(f), ...info });
}

await page.evaluate(() => { window.app.skip(); window.app.view(0.5, -6.0, Math.PI, -0.08); });
await new Promise((r) => setTimeout(r, 1200));
await snap('0-start');
for (const mood of ['day', 'night', 'sunset', 'day']) {
  await page.evaluate((m) => {
    const btn = [...document.querySelectorAll('.moods button')].find((b) => b.dataset.mood === m);
    btn.click();
  }, mood);
  await new Promise((r) => setTimeout(r, 1800));
  await snap(mood + '-' + Date.now() % 100000);
}
await browser.close();
console.log(JSON.stringify({ out, errors }, null, 2));
