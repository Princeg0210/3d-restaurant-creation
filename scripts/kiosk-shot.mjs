import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars','--force-device-scale-factor=1'] });
const p = await b.newPage();
await p.setViewport({ width: 1000, height: 640 });
await p.goto(process.env.APP_URL || 'http://127.0.0.1:5173/', { waitUntil: 'networkidle2', timeout: 60000 });
await p.waitForFunction('window.app && window.app.frames() > 6', { timeout: 60000 });
await p.evaluate(() => {
  const a = window.app;
  a.skip(); a.setPresetNow('sunset');
  const ui = a.kioskScreen('mcdonalds');
  ui.start();
  ui.add(ui.items[0].id, 2);
  ui.add(ui.items[3].id, 1);
  a.view(-7.5, -24.7, 0.74, -0.06);
  a.renderOnce();
});
await p.screenshot({ path: '/downloads/shots/91-kiosk-menu.png' });
console.log('OK');
await b.close();
