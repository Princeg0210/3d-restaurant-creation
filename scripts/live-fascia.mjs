import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars'] });
const p = await b.newPage();
await p.setViewport({ width: 820, height: 560 });
await p.goto('https://princeg0210.github.io/3d-restaurant-creation/', { waitUntil: 'domcontentloaded', timeout: 90000 });
await p.waitForFunction('window.app && window.app.frames() > 3', { timeout: 90000 });
await new Promise((r) => setTimeout(r, 1500));
await p.evaluate(() => { const a = window.app; a.setPresetNow('day'); a.view(3.5, -16.6, 0, 0.22); a.world.doors.update(0.6, a.walker.position); a.renderOnce(); });
await p.screenshot({ path: '/downloads/shots/179-live-bk-fascia.png' });
console.log('live shot ok');
await b.close();
