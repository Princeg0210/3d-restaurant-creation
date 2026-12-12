import puppeteer from 'puppeteer-core';
const URL = process.env.LIVE_URL || 'https://princeg0210.github.io/3d-restaurant-creation/';
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome', headless: 'new',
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
const info = await page.evaluate(() => {
  window.app.skip();
  window.app.setPresetNow('sunset');
  window.app.view(7.0, 11.4, -1.5, -0.3);
  window.app.renderOnce();
  return {
    poolInScene: !!window.app.scene.getObjectByName('pool'),
    waterY: window.app.scene.getObjectByName('poolWater') ? window.app.scene.getObjectByName('poolWater').position.y : null,
    blocked: window.app.walker.collides(10.3, 11.8),
    openDeck: window.app.walker.collides(7.0, 11.4),
    stats: window.app.stats(),
  };
});
await new Promise((r) => setTimeout(r, 300));
await page.screenshot({ path: '/downloads/shots/live-pool.png' });
await browser.close();
console.log(JSON.stringify({ info, errors }, null, 2));
