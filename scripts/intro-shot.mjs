import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

/** Capture the scroll-to-enter frames (intro progress 0 / .35 / .7 / 1). */
const URL = process.env.APP_URL || 'http://127.0.0.1:5173/';
const OUT = process.env.OUT_DIR || '/downloads/shots';
const mood = process.env.MOOD || 'sunset';
fs.mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--hide-scrollbars', '--force-device-scale-factor=1'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 90000 });
await page.waitForFunction('window.app && window.app.frames() > 6', { timeout: 90000 });

const steps = [0, 0.35, 0.7, 1];
for (const p of steps) {
  await page.evaluate((prog, m) => {
    window.app.setPresetNow(m);
    window.app.freeze();
    window.app.intro.setProgress(prog);
    window.app.renderOnce();
  }, p, mood);
  const name = `20-intro-${String(Math.round(p * 100)).padStart(3, '0')}-${mood}`;
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log(name + '.png');
}
await browser.close();
console.log(JSON.stringify({ errors }));
