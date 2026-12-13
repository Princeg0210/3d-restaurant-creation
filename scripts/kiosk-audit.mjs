import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars'] });
const p = await b.newPage();
await p.setViewport({ width: 400, height: 300 });
await p.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded', timeout: 90000 });
await p.waitForFunction('window.app && window.app.frames() > 3', { timeout: 90000 });
const out = await p.evaluate(() => {
  const a = window.app;
  const res = [];
  a.scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const bb = g.boundingBox;
    let px = 0, py = 0, pz = 0, q = o;
    while (q) { px += q.position.x; py += q.position.y; pz += q.position.z; q = q.parent; }
    const sx = bb.max.x - bb.min.x, sy = bb.max.y - bb.min.y, sz = bb.max.z - bb.min.z;
    // near the Domino's kiosk at (10.45, ~-25.75)
    if (Math.abs(px - 10.45) < 3 && Math.abs(pz + 25.5) < 3 && sy > 0.2) {
      res.push({
        geo: g.type, at: [+px.toFixed(2), +py.toFixed(2), +pz.toFixed(2)],
        size: [+sx.toFixed(2), +sy.toFixed(2), +sz.toFixed(2)],
        colour: o.material && o.material.color ? '#' + o.material.color.getHexString() : null,
        emissive: o.material && o.material.emissiveIntensity > 0.5 ? true : false,
        transparent: !!(o.material && o.material.transparent),
      });
    }
  });
  res.sort((x, y) => y.size[1] - x.size[1]);
  return res.slice(0, 22);
});
console.log(JSON.stringify(out, null, 1));
await b.close();
