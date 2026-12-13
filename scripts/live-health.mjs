import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { PNG } from 'pngjs';
const URL = 'https://princeg0210.github.io/3d-restaurant-creation/';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars','--force-device-scale-factor=1'] });
const p = await b.newPage();
await p.setViewport({ width: 900, height: 520, deviceScaleFactor: 1 });
const errors = [];
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
p.on('requestfailed', (r) => errors.push('requestfailed ' + r.url()));
const t0 = Date.now();
await p.goto(URL, { waitUntil: 'networkidle2', timeout: 90000 });
await p.waitForFunction('window.app && window.app.frames() > 6', { timeout: 90000 });
const readyMs = Date.now() - t0;
const lum = (f) => { const g = PNG.sync.read(fs.readFileSync(f)); let s = 0, n = 0;
  for (let y = 0; y < g.height; y += 4) for (let x = 0; x < g.width; x += 4) { const i = (g.width*y+x)<<2; s += 0.2126*g.data[i]+0.7152*g.data[i+1]+0.0722*g.data[i+2]; n++; }
  return +(s/n).toFixed(1); };
const shot = async (name) => { const f = `/downloads/shots/h-${name}.png`; await p.screenshot({ path: f }); return lum(f); };
const out = { readyMs, intro: await shot('intro') };
await p.evaluate(() => { window.app.skip(); window.app.setPresetNow('sunset'); window.app.view(0.5, -6.0, Math.PI, -0.08); window.app.renderOnce(); });
out.hall = await shot('hall');
for (const m of ['day', 'night', 'sunset']) {
  await p.evaluate((mm) => [...document.querySelectorAll('.moods button')].find((x) => x.dataset.mood === mm).click(), m);
  await p.evaluate(() => window.app.renderOnce());
  out['mood_' + m] = await shot('mood-' + m);
}
out.state = await p.evaluate(() => {
  window.app.seat('H5', 1);
  const bar = document.querySelector('.seatbar');
  window.app.book('H5', 1);
  const sheet = document.querySelector('.sheet-backdrop').classList.contains('visible');
  document.querySelector('.sheet-backdrop').classList.remove('visible');
  return {
    seatbar: bar.classList.contains('visible'),
    pills: bar.querySelector('.seatbar-pills').textContent.replace(/\s+/g, ' ').trim(),
    sheet,
    pool: !!window.app.scene.getObjectByName('pool'),
    blocked: window.app.walker.collides(10.3, 11.8),
    tables: window.app.world.hits.length,
  };
});
await b.close();
console.log(JSON.stringify({ out, errors }, null, 2));
