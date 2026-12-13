import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars'] });
const p = await b.newPage();
await p.setViewport({ width: 860, height: 500 });
await p.goto(process.env.APP_URL || 'http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded', timeout: 90000 });
await p.waitForFunction('window.app && window.app.frames() > 3', { timeout: 90000 });
const shots = [
  ['152-mcd-stand', -8.05, -24.8, 0, -0.02],
  ['153-bk-stand', 0.95, -24.8, 0, -0.02],
  ['154-dom-stand', 10.45, -24.8, 0, -0.02],
];
for (const [name, x, z, yaw, pitch] of shots) {
  await p.evaluate((x, z, yaw, pitch) => {
    const a = window.app;
    a.setPresetNow('day');
    a.view(x, z, yaw, pitch);
    a.world.doors.update(0.6, a.walker.position);
    a.renderOnce();
  }, x, z, yaw, pitch);
  await p.screenshot({ path: `/downloads/shots/${name}.png` });
}
console.log('done');
await b.close();
