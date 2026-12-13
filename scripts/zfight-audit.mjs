import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars'] });
const p = await b.newPage();
await p.setViewport({ width: 400, height: 300 });
await p.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded', timeout: 90000 });
await p.waitForFunction('window.app && window.app.frames() > 3', { timeout: 90000 });
const out = await p.evaluate(() => {
  const app = window.app;
  const boxes = [];
  app.scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const bb = g.boundingBox;
    let px = 0, py = 0, pz = 0, q = o;
    while (q) { px += q.position.x; py += q.position.y; pz += q.position.z; q = q.parent; }
    const sx = bb.max.x - bb.min.x, sy = bb.max.y - bb.min.y, sz = bb.max.z - bb.min.z;
    if (sx * sy * sz < 0.02) return; // skip tiny props
    boxes.push({
      name: (o.name || o.geometry.type) + '@' + px.toFixed(2) + ',' + py.toFixed(2) + ',' + pz.toFixed(2),
      x0: px + bb.min.x, x1: px + bb.max.x,
      y0: py + bb.min.y, y1: py + bb.max.y,
      z0: pz + bb.min.z, z1: pz + bb.max.z,
    });
  });
  const near = [];
  const EPS = 0.02;
  const overlap = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0);
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const A = boxes[i], B = boxes[j];
      // X-facing pairs
      for (const [fa, fb] of [[A.x0, B.x0], [A.x0, B.x1], [A.x1, B.x0], [A.x1, B.x1]]) {
        if (Math.abs(fa - fb) > EPS) continue;
        const oy = overlap(A.y0, A.y1, B.y0, B.y1);
        const oz = overlap(A.z0, A.z1, B.z0, B.z1);
        if (oy > 0.4 && oz > 0.4) near.push({ axis: 'x', at: +fa.toFixed(2), area: +(oy * oz).toFixed(1), a: A.name, b: B.name });
      }
      for (const [fa, fb] of [[A.y0, B.y0], [A.y0, B.y1], [A.y1, B.y0], [A.y1, B.y1]]) {
        if (Math.abs(fa - fb) > EPS) continue;
        const ox = overlap(A.x0, A.x1, B.x0, B.x1);
        const oz = overlap(A.z0, A.z1, B.z0, B.z1);
        if (ox > 0.4 && oz > 0.4) near.push({ axis: 'y', at: +fa.toFixed(2), area: +(ox * oz).toFixed(1), a: A.name, b: B.name });
      }
      for (const [fa, fb] of [[A.z0, B.z0], [A.z0, B.z1], [A.z1, B.z0], [A.z1, B.z1]]) {
        if (Math.abs(fa - fb) > EPS) continue;
        const ox = overlap(A.x0, A.x1, B.x0, B.x1);
        const oy = overlap(A.y0, A.y1, B.y0, B.y1);
        if (ox > 0.4 && oy > 0.4) near.push({ axis: 'z', at: +fa.toFixed(2), area: +(ox * oy).toFixed(1), a: A.name, b: B.name });
      }
    }
  }
  const inStreet = (n) => {
    const m = n.match(/@(-?[0-9.]+),(-?[0-9.]+),(-?[0-9.]+)/);
    if (!m) return false;
    const x = +m[1], z = +m[3];
    return x > -22 && x < 22 && z > -32 && z < -18;
  };
  const local = near.filter((q) => q.axis !== 'y' && inStreet(q.a) && inStreet(q.b));
  local.sort((p, q) => q.area - p.area);
  near.sort((p, q) => q.area - p.area);
  return { count: boxes.length, pairs: near.length, localPairs: local.length, local: local.slice(0, 12), top: near.slice(0, 3) };
});
console.log(JSON.stringify(out, null, 1));
await b.close();
