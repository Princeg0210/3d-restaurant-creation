import puppeteer from 'puppeteer-core';
/** Door screenshots: shut, mid swing, open, and the restaurant entrance. */
const URL = process.env.APP_URL || 'http://127.0.0.1:5173/';
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--hide-scrollbars', '--force-device-scale-factor=1'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 800, deviceScaleFactor: 1 });
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 90000 });
await page.waitForFunction('window.app && window.app.frames() > 6', { timeout: 90000 });

const outletShot = async (name, nearZ, frames) => {
  await page.evaluate((nearZ, frames) => {
    const app = window.app;
    app.skip();
    app.setPresetNow('sunset');
    const mc = app.world.doors.doors[0];
    for (let i = 0; i < 140; i++) app.world.doors.update(1 / 60, { x: mc.cx, z: mc.cz - 8 });
    for (let i = 0; i < frames; i++) app.world.doors.update(1 / 60, { x: mc.cx, z: mc.cz + nearZ });
    app.view(mc.cx, mc.cz + 4.2, 0, 0.03);
    app.renderOnce();
  }, nearZ, frames);
  await page.screenshot({ path: '/downloads/shots/' + name + '.png' });
};
await outletShot('70-door-shut', 8, 0);
await outletShot('71-door-midswing', 2.3, 6);
await outletShot('72-door-open', 2.1, 90);

const entranceShot = async (name, frames) => {
  await page.evaluate((frames) => {
    const app = window.app;
    const doors = app.world.doors.doors;
    const cz = doors[doors.length - 1].cz;
    for (let i = 0; i < 140; i++) app.world.doors.update(1 / 60, { x: 0, z: cz + 8 });
    for (let i = 0; i < frames; i++) app.world.doors.update(1 / 60, { x: 0, z: cz - 2.1 });
    app.view(0, cz - 5.2, Math.PI, 0.05);
    app.renderOnce();
  }, frames);
  await page.screenshot({ path: '/downloads/shots/' + name + '.png' });
};
await entranceShot('73-entrance-doors-open', 90);
await entranceShot('74-entrance-doors-shut', 0);
await browser.close();
console.log('OK: door screenshots written');
