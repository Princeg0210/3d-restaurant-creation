import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars'] });
const p = await b.newPage();
await p.setViewport({ width: 400, height: 300 });
await p.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded', timeout: 90000 });
await p.waitForFunction('window.app && window.app.frames() > 3', { timeout: 90000 });
const out = await p.evaluate(() => {
  const app = window.app;
  const rows = [];
  for (let z = -27.5; z <= -23.0; z += 0.25) {
    let line = '';
    for (let x = -9.5; x <= -1.5; x += 0.25) line += app.walker.collides(x, z) ? '#' : '.';
    rows.push(z.toFixed(2).padStart(6) + ' ' + line);
  }
  const near = app.walker.colliders.filter((c) => c.maxZ > -26.5 && c.minZ < -23.0 && c.maxX > -9.5 && c.minX < -1.5)
    .map((c) => ({ x: [+c.minX.toFixed(2), +c.maxX.toFixed(2)], z: [+c.minZ.toFixed(2), +c.maxZ.toFixed(2)] }));
  return { rows, near };
});
console.log(out.rows.join('\n'));
console.log(JSON.stringify(out.near));
await b.close();
