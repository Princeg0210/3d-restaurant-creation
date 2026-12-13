import puppeteer from 'puppeteer-core';
/** Door screenshots: shut, ajar, wide open, and the restaurant entrance. */
const URL = process.env.APP_URL || 'http://127.0.0.1:5173/';
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--hide-scrollbars', '--force-device-scale-factor=1'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1200, height: 700, deviceScaleFactor: 1 });
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 90000 });
await page.waitForFunction('window.app && window.app.frames() > 6', { timeout: 90000 });
await page.evaluate(() => { window.app.skip(); window.app.setPresetNow('sunset'); });

/** Hold a door at an angle and shoot it from a 3/4 view. */
const shot = async (name, { door = 0, angle, cam, yaw, pitch = 0.02 }) => {
  await page.evaluate(({ door, angle, cam, yaw, pitch }) => {
    const app = window.app;
    const d = app.world.doors.doors[door];
    d.angle = angle;
    d.vel = 0;
    d.pivot.rotation.y = angle * d.sign;
    app.view(cam[0], cam[1], yaw, pitch);
    app.renderOnce();
  }, { door, angle, cam, yaw, pitch });
  await page.screenshot({ path: '/downloads/shots/' + name + '.png' });
};

const info = await page.evaluate(() => {
  const doors = window.app.world.doors.doors;
  return { mc: { x: doors[0].cx, z: doors[0].cz }, entrance: doors[doors.length - 1].cz, count: doors.length };
});

const mc = info.mc;
const camYaw = -0.62; // close to the shopfront, looking at the doorway from one side
const cam = [mc.x - 2.0, mc.z + 2.5];
await shot('70-door-shut', { angle: 0, cam, yaw: camYaw, pitch: 0.04 });
await shot('71-door-ajar', { angle: 0.62, cam, yaw: camYaw, pitch: 0.04 });
await shot('72-door-open', { angle: 1.55, cam, yaw: camYaw, pitch: 0.04 });
await shot('73-entrance-doors-open', { door: info.count - 1, angle: 1.5, cam: [2.0, info.entrance - 3.2], yaw: Math.PI - 0.62, pitch: 0.06 });

await browser.close();
console.log('OK: door screenshots written');
