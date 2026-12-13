import puppeteer from 'puppeteer-core';
/** Each outlet's menu board, checked for text running past the panel. */
const URL = process.env.APP_URL || 'http://127.0.0.1:5173/';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars','--force-device-scale-factor=1'] });
const p = await b.newPage();
await p.setViewport({ width: 1200, height: 700 });
await p.goto(URL, { waitUntil: 'networkidle2', timeout: 90000 });
await p.waitForFunction('window.app && window.app.frames() > 6', { timeout: 90000 });
await p.evaluate(() => { window.app.skip(); window.app.setPresetNow('sunset'); });
const shots = [['95-board-mcdonalds', -5.5], ['96-board-burgerking', 3.5], ['97-board-dominos', 13]];
for (const [name, x] of shots) {
  await p.evaluate((x) => {
    const app = window.app;
    app.view(x, -24.3, 0, 0.06);
    app.renderOnce();
  }, x);
  await p.screenshot({ path: '/downloads/shots/' + name + '.png' });
}
await b.close();
console.log('OK: board screenshots written');
