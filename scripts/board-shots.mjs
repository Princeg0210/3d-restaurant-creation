import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars','--force-device-scale-factor=1'] });
const p = await b.newPage();
await p.setViewport({ width: 1000, height: 560 });
await p.goto(process.env.APP_URL || 'http://127.0.0.1:5173/', { waitUntil: 'networkidle2', timeout: 60000 });
await p.waitForFunction('window.app && window.app.frames() > 6', { timeout: 60000 });
await p.evaluate(() => { window.app.skip(); window.app.setPresetNow('sunset'); });
for (const [name, x] of [['95-board-mcdonalds', -5.5], ['96-board-burgerking', 3.5], ['97-board-dominos', 13]]) {
  await p.evaluate((x) => { const a = window.app; a.view(x, -24.6, 0, 0.09); a.renderOnce(); }, x);
  await p.screenshot({ path: '/downloads/shots/' + name + '.png' });
}
console.log('OK');
await b.close();
