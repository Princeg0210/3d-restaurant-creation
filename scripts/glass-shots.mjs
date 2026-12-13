import puppeteer from 'puppeteer-core';
const URL = process.env.APP_URL || 'http://127.0.0.1:5173/';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars','--force-device-scale-factor=1'] });
const p = await b.newPage();
await p.setViewport({ width: 1200, height: 700, deviceScaleFactor: 1 });
await p.goto(URL, { waitUntil: 'networkidle2', timeout: 90000 });
await p.waitForFunction('window.app && window.app.frames() > 6', { timeout: 90000 });
await p.evaluate(() => { window.app.skip(); window.app.setPresetNow('sunset'); });
const shot = async (name, doorAngle, cam, yaw, pitch = 0.03) => {
  await p.evaluate(({ doorAngle, cam, yaw, pitch }) => {
    const app = window.app;
    const d = app.world.doors.doors[0];
    d.angle = doorAngle; d.vel = 0; d.pivot.rotation.y = doorAngle * d.sign;
    app.view(cam[0], cam[1], yaw, pitch);
    app.renderOnce();
  }, { doorAngle, cam, yaw, pitch });
  await p.screenshot({ path: '/downloads/shots/' + name + '.png' });
};
const mc = await p.evaluate(() => ({ x: window.app.world.doors.doors[0].cx, z: window.app.world.doors.doors[0].cz }));
await shot('80-glass-street-shut', 0, [mc.x - 1.0, mc.z + 4.6], -0.2);
await shot('81-glass-street-open', 1.5, [mc.x - 1.0, mc.z + 4.6], -0.2);
await shot('82-inside-threshold', 1.5, [mc.x, mc.z + 0.4], 0, 0.0);
await b.close();
console.log('OK');
