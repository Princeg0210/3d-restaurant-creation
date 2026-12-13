import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars'] });
const p = await b.newPage();
await p.setViewport({ width: 900, height: 520 });
const errors = [];
p.on('pageerror', (e) => errors.push(String(e.message)));
await p.goto(process.env.APP_URL || 'http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded', timeout: 90000 });
await p.waitForFunction('window.app && window.app.frames() > 3', { timeout: 90000 });
await p.screenshot({ path: '/downloads/shots/140-intro-cold.png' });
const out = await p.evaluate(() => {
  const app = window.app;
  app.skip();
  const start = [app.walker.position.x, app.walker.position.z];
  const goal = [-5.5, -24.2];
  let steps = 0;
  const walkTo = (tx, tz, maxSteps = 900) => {
    for (let i = 0; i < maxSteps; i++) {
      const dx = tx - app.walker.position.x;
      const dz = tz - app.walker.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.12) break;
      const step = Math.min(0.05, d);
      app.walker.move((dx / d) * step, (dz / d) * step);
      steps++;
    }
    return [app.walker.position.x, app.walker.position.z];
  };
  const atDoor = walkTo(goal[0], goal[1]);
  const doorGap = Math.hypot(atDoor[0] - goal[0], atDoor[1] - goal[1]);
  app.walker.yaw = 0;
  app.world.doors.update(0.6, app.walker.position);
  app.renderOnce();
  return { start, atDoor: atDoor.map((v) => +v.toFixed(2)), doorGap: +doorGap.toFixed(2), steps, stuck: app.walker.collides(atDoor[0], atDoor[1]) };
});
await p.screenshot({ path: '/downloads/shots/141-outlet-doorway.png' });
const inside = await p.evaluate(() => {
  const app = window.app;
  const walkTo = (tx, tz, maxSteps = 900) => {
    for (let i = 0; i < maxSteps; i++) {
      const dx = tx - app.walker.position.x;
      const dz = tz - app.walker.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.12) break;
      const step = Math.min(0.05, d);
      app.walker.move((dx / d) * step, (dz / d) * step);
    }
    return [app.walker.position.x, app.walker.position.z];
  };
  const atKiosk = walkTo(-8.05, -25.0);
  app.walker.yaw = -0.45;
  app.world.doors.update(0.6, app.walker.position);
  app.renderOnce();
  return { atKiosk: atKiosk.map((v) => +v.toFixed(2)), kioskState: app.kioskScreen('mcdonalds').state, stuck: app.walker.collides(atKiosk[0], atKiosk[1]) };
});
await p.screenshot({ path: '/downloads/shots/142-at-kiosk.png' });
console.log(JSON.stringify({ out, inside, errors: errors.slice(0, 3) }));
await b.close();
