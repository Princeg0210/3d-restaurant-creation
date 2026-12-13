import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars','--force-device-scale-factor=1'] });
const p = await b.newPage();
await p.setViewport({ width: 1100, height: 620 });
await p.goto(process.env.APP_URL || 'http://127.0.0.1:5173/', { waitUntil: 'networkidle2', timeout: 60000 });
await p.waitForFunction('window.app && window.app.frames() > 6', { timeout: 60000 });
const walk = await p.evaluate(() => {
  const app = window.app;
  app.skip();
  // flood fill the walkable area from the spawn on the promenade
  const step = 0.25;
  const key = (i, j) => i + ',' + j;
  const start = { i: Math.round(0 / step), j: Math.round(-13.5 / step) };
  const seen = new Set([key(start.i, start.j)]);
  const queue = [start];
  const targets = {
    mcdonalds: [-5.5, -23.4], burgerking: [3.5, -23.4], dominos: [13, -23.4],
    hall: [0, 0], terrace: [0, 11],
  };
  const reached = {};
  while (queue.length) {
    const { i, j } = queue.shift();
    const x = i * step, z = j * step;
    for (const [name, [tx, tz]] of Object.entries(targets)) {
      if (!reached[name] && Math.hypot(x - tx, z - tz) < 0.6) reached[name] = { x, z };
    }
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di, nj = j + dj;
      const nx = ni * step, nz = nj * step;
      if (nx < -33 || nx > 33 || nz < -29.5 || nz > 15) continue;
      const k = key(ni, nj);
      if (seen.has(k)) continue;
      if (app.walker.collides(nx, nz)) continue;
      seen.add(k);
      queue.push({ i: ni, j: nj });
    }
  }
  // where does the flood stop on the street side of the outlets?
  const blockedLine = [];
  for (let x = -20; x <= 20; x += 1) {
    const z = -21.5;
    if (app.walker.collides(x, z)) blockedLine.push(x);
  }
  return { reached, cells: seen.size, blockedOnPavement: blockedLine };
});
await p.evaluate(() => { const a = window.app; a.setPresetNow('day'); a.view(4, -14.5, 0.12, 0.05); a.renderOnce(); });
await p.screenshot({ path: '/downloads/shots/101-outlets-from-promenade.png' });
await p.evaluate(() => { const a = window.app; a.view(3.5, -19.0, 0, 0.16); a.renderOnce(); });
await p.screenshot({ path: '/downloads/shots/102-burgerking-fascia.png' });
console.log(JSON.stringify(walk));
await b.close();
