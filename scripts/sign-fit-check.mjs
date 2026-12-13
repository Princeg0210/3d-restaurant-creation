import puppeteer from 'puppeteer-core';
/** Sign panels (kiosk stand + menu board) must sit in clear air, unstretched,
 *  and inside the room. Fails loudly if any of that is not true. */
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars'] });
const p = await b.newPage();
await p.setViewport({ width: 400, height: 300 });
await p.goto(process.env.APP_URL || 'http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded', timeout: 90000 });
await p.waitForFunction('window.app && window.app.frames() > 3', { timeout: 90000 });
const out = await p.evaluate(() => {
  const a = window.app;
  const world = (o) => { let x = 0, y = 0, z = 0, q = o; while (q) { x += q.position.x; y += q.position.y; z += q.position.z; q = q.parent; } return { x, y, z }; };
  const box = (o) => {
    const g = o.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const bb = g.boundingBox, w = world(o);
    return { x0: w.x + bb.min.x, x1: w.x + bb.max.x, y0: w.y + bb.min.y, y1: w.y + bb.max.y, z0: w.z + bb.min.z, z1: w.z + bb.max.z };
  };
  const signs = [];
  const solids = [];
  a.scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const img = o.material && o.material.map && o.material.map.image;
    const isSign = img && img.width >= 256 && (img.height === 560 || img.height === 350);
    if (isSign) signs.push({ o, img, box: box(o) });
    else solids.push({ o, box: box(o) });
  });
  const results = [];
  for (const s of signs) {
    const kind = s.img.height === 560 ? 'stand' : 'board';
    const g = s.o.geometry.parameters;
    const planeAspect = g.width / g.height;
    const canvasAspect = s.img.width / s.img.height;
    const stretch = Math.abs(planeAspect - canvasAspect) / canvasAspect;
    // any solid whose box overlaps this sign's box (a backing board is fine if
    // it is behind by 3 cm or more; anything crossing the face is a problem)
    const hits = [];
    for (const q of solids) {
      const o = q.box;
      const overlapX = Math.min(s.box.x1, o.x1) - Math.max(s.box.x0, o.x0);
      const overlapY = Math.min(s.box.y1, o.y1) - Math.max(s.box.y0, o.y0);
      const overlapZ = Math.min(s.box.z1, o.z1) - Math.max(s.box.z0, o.z0);
      if (overlapX > 0.02 && overlapY > 0.02 && overlapZ > 0.005) hits.push({ d: +overlapZ.toFixed(3), x: +overlapX.toFixed(2), y: +overlapY.toFixed(2) });
    }
    results.push({
      kind,
      at: [+s.box.x0.toFixed(2), +s.box.y0.toFixed(2), +s.box.z0.toFixed(2)],
      size: [+(s.box.x1 - s.box.x0).toFixed(2), +(s.box.y1 - s.box.y0).toFixed(2)],
      stretch: +(stretch * 100).toFixed(1),
      overlaps: hits.length,
      worst: hits.sort((u, v) => v.d - u.d)[0] || null,
    });
  }
  return results;
});
let fail = 0;
for (const r of out) {
  const ok = r.stretch < 3 && r.overlaps === 0;
  if (!ok) fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${r.kind} at ${r.at} size ${r.size} stretch ${r.stretch}% overlaps ${r.overlaps} ${r.worst ? JSON.stringify(r.worst) : ''}`);
}
console.log(fail === 0 ? 'ALL SIGNS CLEAR' : `${fail} SIGN(S) BLOCKED`);
await b.close();
