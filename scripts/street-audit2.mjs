import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars','--force-device-scale-factor=1'] });
const p = await b.newPage();
await p.setViewport({ width: 960, height: 540 });
await p.goto(process.env.APP_URL || 'http://127.0.0.1:5173/', { waitUntil: 'networkidle2', timeout: 60000 });
await p.waitForFunction('window.app && window.app.frames() > 6', { timeout: 60000 });
const out = await p.evaluate(() => {
  const app = window.app;
  app.skip();
  const start = { x: app.walker.position.x, z: app.walker.position.z };
  const step = 0.25, key = (i, j) => i + ',' + j;
  const s0 = { i: Math.round(start.x / step), j: Math.round(start.z / step) };
  const seen = new Set([key(s0.i, s0.j)]); const q = [s0];
  const targets = { mcdonalds: [-5.5, -23.4], burgerking: [3.5, -23.4], dominos: [13, -23.4], hall: [0, 0] };
  const reached = {};
  while (q.length) {
    const { i, j } = q.shift(); const x = i * step, z = j * step;
    for (const [n, [tx, tz]] of Object.entries(targets)) if (!reached[n] && Math.hypot(x - tx, z - tz) < 0.6) reached[n] = [x, z];
    for (const [di, dj] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const ni = i + di, nj = j + dj, nx = ni * step, nz = nj * step;
      if (nx < -33 || nx > 33 || nz < -29.5 || nz > 15) continue;
      const k = key(ni, nj); if (seen.has(k)) continue;
      if (app.walker.collides(nx, nz)) continue;
      seen.add(k); q.push({ i: ni, j: nj });
    }
  }
  // floating geometry check over the street strip (axis-aligned approximation)
  const floats = [];
  const wp = { x: 0, y: 0, z: 0 };
  app.scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const bb = g.boundingBox;
    o.getWorldPosition(o.position.clone().set(0, 0, 0));
    const px = o.position.x + 0, py = o.position.y, pz = o.position.z;
    let wx = px, wy = py, wz = pz;
    let par = o.parent;
    while (par) { wx += par.position.x; wy += par.position.y; wz += par.position.z; par = par.parent; }
    const minY = wy + bb.min.y, maxY = wy + bb.max.y;
    const w = bb.max.x - bb.min.x;
    if (wz > -23.2 && wz < -13.8 && minY > 0.25 && w < 12) {
      floats.push({ bottom: +minY.toFixed(2), top: +maxY.toFixed(2), x: +wx.toFixed(1), z: +wz.toFixed(1), w: +w.toFixed(2) });
    }
  });
  return { start, reached, cells: seen.size, floats: floats.slice(0, 14) };
});
await p.evaluate(() => { const a = window.app; a.setPresetNow('day'); a.view(3.5, -19.2, 0, 0.14); a.renderOnce(); });
await p.screenshot({ path: '/downloads/shots/104-bk-fascia-fixed.png' });
await p.evaluate(() => { const a = window.app; a.view(13, -19.2, 0, 0.14); a.renderOnce(); });
await p.screenshot({ path: '/downloads/shots/105-dominos-fascia-fixed.png' });
await p.evaluate(() => { const a = window.app; a.view(-5.5, -19.2, 0, 0.14); a.renderOnce(); });
await p.screenshot({ path: '/downloads/shots/106-mcd-fascia-fixed.png' });
await p.evaluate(() => { const a = window.app; a.view(-0.9, -17.6, 0, 0.08); a.renderOnce(); });
await p.screenshot({ path: '/downloads/shots/107-wall-seam-mcd-bk.png' });
await p.evaluate(() => { const a = window.app; a.view(0, -8.4, 0, 0.02); a.renderOnce(); });
await p.screenshot({ path: '/downloads/shots/108-intro-end-to-outlets.png' });
await p.evaluate(() => { const a = window.app; a.view(6, -13.2, -0.9, 0.05); a.renderOnce(); });
await p.screenshot({ path: '/downloads/shots/109-route-to-outlets.png' });
console.log(JSON.stringify(out));
await b.close();
