import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars','--force-device-scale-factor=1'] });
const p = await b.newPage();
await p.setViewport({ width: 960, height: 540 });
await p.goto(process.env.APP_URL || 'http://127.0.0.1:5173/', { waitUntil: 'networkidle2', timeout: 60000 });
await p.waitForFunction('window.app && window.app.frames() > 6', { timeout: 60000 });
await new Promise((r) => setTimeout(r, 2500));
const views = [

  ['129-cars-final-a', 4.5, -15.0, -0.5, -0.02],
  ['130-cars-final-b', -9, -15.0, 0.55, -0.02],

];
for (const [name, x, z, yaw, pitch] of views) {
  await p.evaluate((x, z, yaw, pitch) => { const a = window.app; a.setPresetNow('day'); a.view(x, z, yaw, pitch); a.renderOnce(); }, x, z, yaw, pitch);
  await p.screenshot({ path: `/downloads/shots/${name}.png` });
}
console.log('shots done');
await b.close();
