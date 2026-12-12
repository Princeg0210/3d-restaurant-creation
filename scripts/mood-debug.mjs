import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { PNG } from 'pngjs';
const URL = process.env.APP_URL || 'http://127.0.0.1:5173/';
const OUT = '/downloads/shots';
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--hide-scrollbars', '--force-device-scale-factor=1'],
});
const page = await browser.newPage();
await page.setViewport({ width: 900, height: 520, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 90000 });
await page.waitForFunction('window.app && window.app.frames() > 6', { timeout: 90000 });
await page.evaluate(() => { window.app.skip(); window.app.view(0.5, -6.0, Math.PI, -0.08); });
await new Promise((r) => setTimeout(r, 1500));
const rows = [];
function lum(f) {
  const png = PNG.sync.read(fs.readFileSync(f));
  let s = 0, n = 0;
  for (let y = 0; y < png.height; y += 4) for (let x = 0; x < png.width; x += 4) {
    const i = (png.width * y + x) << 2;
    s += 0.2126 * png.data[i] + 0.7152 * png.data[i + 1] + 0.0722 * png.data[i + 2]; n++;
  }
  return +(s / n).toFixed(1);
}
async function step(label, fn) {
  if (fn) await page.evaluate(fn);
  await new Promise((r) => setTimeout(r, 1600));
  const f = `${OUT}/dbg-${label}.png`;
  await page.screenshot({ path: f });
  rows.push({ label, mean: lum(f) });
}
await step('1-start');
await step('2-click-day', () => [...document.querySelectorAll('.moods button')].find((b) => b.dataset.mood === 'day').click());
await step('3-setpresetnow-day', () => window.app.setPresetNow('day'));
await step('4-fx-off', () => window.app.setFlags({ enabled: false }));
await step('5-fx-on-nograde', () => window.app.setFlags({ enabled: true, grade: false, film: false, sharp: false }));
await step('6-grade-only', () => window.app.setFlags({ grade: true, film: false, sharp: false }));
await step('7-film-only', () => window.app.setFlags({ grade: false, film: true, sharp: false }));
await step('8-all', () => window.app.setFlags({ grade: true, film: true, sharp: true }));
const diag = await page.evaluate(() => ({
  overlays: [...document.querySelectorAll('body > *')].map((el) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return { cls: el.className || el.id, display: cs.display, opacity: cs.opacity, z: cs.zIndex, w: Math.round(r.width), h: Math.round(r.height), bg: cs.backgroundColor };
  }),
  atCentre: document.elementsFromPoint(450, 260).slice(0, 4).map((e) => e.tagName + '.' + (e.className || e.id)),
  canvas: (() => { const c = document.querySelector('#scene canvas'); return c ? c.width + 'x' + c.height : 'none'; })(),
  mix: window.app.fx.grade.material.uniforms.uMix.value,
  lutA: window.app.fx.grade.material.uniforms.uLutA.value && window.app.fx.grade.material.uniforms.uLutA.value.image.width,
  lutB: window.app.fx.grade.material.uniforms.uLutB.value && window.app.fx.grade.material.uniforms.uLutB.value.image.width,
  exposure: window.app.renderer.toneMappingExposure,
  sun: window.app.moods.sun.intensity,
  hemi: window.app.moods.hemi.intensity,
  ambient: window.app.moods.ambient.intensity,
  lamp: window.app.world.lampMaterials[0].emissiveIntensity,
  env: window.app.scene.environment && window.app.scene.environment.image ? 'image' : String(window.app.scene.environment),
  skyTop: window.app.world.sky.material.uniforms.topColor.value.getHexString(),
  camY: window.app.camera.position.y,
}));
await browser.close();
console.log(JSON.stringify({ rows, diag, errors }, null, 2));
