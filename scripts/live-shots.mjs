import puppeteer from 'puppeteer-core';
/** Capture the hero (intro) frame and a sunset terrace frame from the LIVE site. */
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
await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('requestfailed', (r) => errors.push('requestfailed ' + r.url()));
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 90000 });
await page.waitForFunction('window.app && window.app.frames() > 6', { timeout: 90000 });
await page.evaluate(() => { window.app.setPresetNow('sunset'); window.app.freeze(); window.app.intro.setProgress(0); window.app.renderOnce(); });
await page.screenshot({ path: OUT + '/live-hero.png' });
await page.evaluate(() => { window.app.skip(); window.app.setPresetNow('sunset'); window.app.view(1.0, 9.4, Math.PI, -0.02); window.app.freeze(); window.app.renderOnce(); });
await page.screenshot({ path: OUT + '/live-terrace-sunset.png' });
const info = await page.evaluate(() => ({
  stats: window.app.stats(), fx: { ...window.app.flags }, sunVisible: window.app.fx.sunVisible,
  introWasVisible: !!document.getElementById('intro'),
}));
await browser.close();
console.log(JSON.stringify({ info, errors }, null, 2));
