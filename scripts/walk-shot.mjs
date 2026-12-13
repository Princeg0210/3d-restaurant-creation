import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars'] });
const p = await b.newPage();
await p.setViewport({ width: 720, height: 420 });
await p.goto(process.env.APP_URL || 'http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await p.waitForFunction('window.app && window.app.frames() > 3', { timeout: 90000 });
const res = await p.evaluate(() => {
  const a = window.app;
  a.skip();
  const start = [a.walker.position.x, a.walker.position.z];
  a.walker.yaw = 0.5;
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
  for (let i = 0; i < 30; i++) a.tick(0.05);
  window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
  const end = [a.walker.position.x, a.walker.position.z];
  a.renderOnce();
  return { start, end, moved: +Math.hypot(end[0] - start[0], end[1] - start[1]).toFixed(2) };
});
await p.screenshot({ path: '/downloads/shots/131-after-walking.png' });
console.log(JSON.stringify(res));
await b.close();
