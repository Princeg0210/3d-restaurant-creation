import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars'] });
const p = await b.newPage();
await p.setViewport({ width: 400, height: 300 });
await p.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded', timeout: 90000 });
await p.waitForFunction('window.app && window.app.frames() > 3', { timeout: 90000 });
const out = await p.evaluate(() => {
  const a = window.app;
  const banners = [];
  const near = [];
  const banner = [];
  a.scene.traverse((o) => {
    if (!o.isMesh || !o.material || !o.material.map) return;
    const img = o.material.map.image;
    if (img && img.width === 256 && img.height === 560) {
      let px = 0, py = 0, pz = 0, q = o;
      while (q) { px += q.position.x; py += q.position.y; pz += q.position.z; q = q.parent; }
      banners.push({ at: [+px.toFixed(2), +py.toFixed(2), +pz.toFixed(2)], geo: o.geometry.type, w: o.geometry.parameters?.width, h: o.geometry.parameters?.height, rotY: +o.rotation.y.toFixed(2) });
      banner.push([px, py, pz]);
    }
  });
  // everything within 1.2 m of each banner, in front of it (larger z)
  a.scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    let px = 0, py = 0, pz = 0, q = o;
    while (q) { px += q.position.x; py += q.position.y; pz += q.position.z; q = q.parent; }
    for (const [bx, by, bz] of banner) {
      if (Math.abs(px - bx) < 1.0 && Math.abs(py - by) < 0.8 && pz > bz - 0.05 && pz < bz + 1.2) {
        const bb = g.boundingBox;
        near.push({
          geo: g.type, at: [+px.toFixed(2), +py.toFixed(2), +pz.toFixed(2)],
          size: [+(bb.max.x - bb.min.x).toFixed(2), +(bb.max.y - bb.min.y).toFixed(2), +(bb.max.z - bb.min.z).toFixed(2)],
          colour: o.material && o.material.color ? '#' + o.material.color.getHexString() : null,
          hasMap: !!(o.material && o.material.map),
        });
      }
    }
  });
  return { banners, near };
});
console.log(JSON.stringify(out, null, 1));
await b.close();
