import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars','--force-device-scale-factor=1'] });
const p = await b.newPage();
await p.setViewport({ width: 1200, height: 760 });
await p.goto(process.env.APP_URL || 'http://127.0.0.1:5173/', { waitUntil: 'networkidle2', timeout: 60000 });
await p.waitForFunction('window.app && window.app.frames() > 6', { timeout: 60000 });
await p.evaluate(() => { const a = window.app; a.skip(); a.setPresetNow('sunset'); a.view(-7.4, -24.55, 0.72, -0.06); a.renderOnce(); });
await p.screenshot({ path: '/downloads/shots/90-kiosk-home.png' });
await p.evaluate(() => { const a = window.app; a.kioskScreen('mcdonalds').start(); a.renderOnce(); });
await p.screenshot({ path: '/downloads/shots/91-kiosk-menu.png' });
await b.close();
console.log('OK');
