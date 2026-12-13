import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars'] });
const p = await b.newPage();
await p.setViewport({ width: 820, height: 560 });
await p.goto(process.env.APP_URL || 'http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded', timeout: 90000 });
await p.waitForFunction('window.app && window.app.frames() > 3', { timeout: 90000 });
await new Promise((r) => setTimeout(r, 2000));
const shots = [
  ['172-bk-fascia-close', 3.5, -17.0, 0, 0.22],
  ['173-row-fascia', 3.5, -11.5, 0, 0.14],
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
