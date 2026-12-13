import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars','--force-device-scale-factor=1'] });
const p = await b.newPage();
await p.setViewport({ width: 1000, height: 560 });
await p.goto(process.env.APP_URL || 'http://127.0.0.1:5173/', { waitUntil: 'networkidle2', timeout: 60000 });
await p.waitForFunction('window.app && window.app.frames() > 6', { timeout: 60000 });
await p.evaluate(() => { window.app.skip(); window.app.setPresetNow('sunset'); });
const out = [];
const shots = [['98-doorway-mcdonalds', -5.5], ['99-doorway-burgerking', 3.5], ['100-doorway-dominos', 13]];
for (const [name, x] of shots) {
  const r = await p.evaluate((x) => {
    const app = window.app;
    const cz = app.world.doors.doors[0].cz;
    for (let i = 0; i < 200; i++) app.world.doors.update(1 / 60, { x, z: cz + 2.4 });
    const door = app.world.doors.doors.find((d) => Math.abs(d.cx - x) < 0.1);
    app.view(x - 1.0, cz + 2.9, -0.33, 0.03);
    app.renderOnce();
    const blocked = [];
    for (let y = 0.3; y < 2.05; y += 0.15) {
      const hit = app.raycast(x, y, cz + 3.2, 0, 0, -1)[0];
      if (hit && hit.z > cz - 0.5) blocked.push({ y: +y.toFixed(2), z: hit.z });
    }
    return { x, open: +door.angle.toFixed(2), mode: door.mode, blocked };
  }, x);
  out.push(r);
  await p.screenshot({ path: '/downloads/shots/' + name + '.png' });
}
console.log(JSON.stringify(out));
await b.close();
