import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars'] });
const p = await b.newPage();
await p.setViewport({ width: 800, height: 480 });
await p.goto(process.env.APP_URL || 'http://127.0.0.1:5173/', { waitUntil: 'networkidle2', timeout: 60000 });
await p.waitForFunction('window.app && window.app.frames() > 6', { timeout: 60000 });
const probe = await p.evaluate(() => {
  const a = window.app;
  const pts = [[0,-8.4],[0,-8.8],[0,-9.2],[0,-9.8],[0,-12],[1.5,-8.6],[-1.5,-8.6]];
  const res = pts.map(([x,z]) => [x,z,a.walker.collides(x,z)]);
  return { res, pos: [a.walker.position.x, a.walker.position.z], enabled: a.walker.enabled, introActive: a.intro.active };
});
await p.evaluate(() => window.app.skip());
const moved = await p.evaluate(async () => {
  const a = window.app;
  const start = [a.walker.position.x, a.walker.position.z];
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
  for (let i = 0; i < 40; i++) { a.tick(0.05); }
  window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
  return { start, after: [a.walker.position.x, a.walker.position.z], enabled: a.walker.enabled };
});
console.log(JSON.stringify({ probe, moved }));
await b.close();
