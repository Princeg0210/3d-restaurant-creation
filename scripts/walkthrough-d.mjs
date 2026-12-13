import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars'] });
const p = await b.newPage();
await p.setViewport({ width: 860, height: 500 });
const errors = [];
p.on('pageerror', (e) => errors.push(String(e.message)));
await p.goto(process.env.APP_URL || 'http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded', timeout: 90000 });
await p.waitForFunction('window.app && window.app.frames() > 3', { timeout: 90000 });
const walk = await p.evaluate(() => {
  const app = window.app;
  app.skip();
  const walkTo = (tx, tz, maxSteps = 1200) => {
    for (let i = 0; i < maxSteps; i++) {
      const dx = tx - app.walker.position.x;
      const dz = tz - app.walker.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.1) break;
      const step = Math.min(0.05, d);
      app.walker.move((dx / d) * step, (dz / d) * step);
    }
    return [+app.walker.position.x.toFixed(2), +app.walker.position.z.toFixed(2)];
  };
  walkTo(-5.5, -24.0);
  const inside = walkTo(-8.05, -26.2);
  app.walker.yaw = 0;
  app.walker.pitch = -0.02;
  app.world.doors.update(0.6, app.walker.position);
  app.renderOnce();
  return { inside, kiosk: app.kioskScreen('mcdonalds').state, stuck: app.walker.collides(app.walker.position.x, app.walker.position.z) };
});
await p.screenshot({ path: '/downloads/shots/149-kiosk-close.png' });
const tap = async (cx, cy) => {
  const pt = await p.evaluate((cx, cy) => {
    const app = window.app;
    const mesh = app.world.hits.find((h) => h.userData.kioskScreen === 'mcdonalds');
    const g = mesh.geometry.parameters;
    const u = cx / 640, v = 1 - cy / 1024;
    const q = mesh.position.clone().set((u - 0.5) * g.width, (v - 0.5) * g.height, 0);
    mesh.localToWorld(q);
    q.project(app.camera);
    return { x: (q.x * 0.5 + 0.5) * innerWidth, y: (-q.y * 0.5 + 0.5) * innerHeight };
  }, cx, cy);
  await p.mouse.click(pt.x, pt.y);
  await new Promise((r) => setTimeout(r, 200));
};
const state = () => p.evaluate(() => {
  const ui = window.app.kioskScreen('mcdonalds');
  return { state: ui.state, count: ui.count, subtotal: ui.subtotal, token: ui.token, overlay: !!document.querySelector('.order-backdrop.visible') };
});
await tap(320, 815);
const afterStart = await state();
const prices = await p.evaluate(() => window.app.kioskScreen('mcdonalds').items.slice(0, 2).map((m) => ({ price: m.price })));
await tap(565, 176);
await tap(565, 176);
await tap(565, 248);
await p.evaluate(() => window.app.renderOnce());
await p.screenshot({ path: '/downloads/shots/150-kiosk-close-cart.png' });
const afterCart = await state();
const place = await p.evaluate(() => {
  const ui = window.app.kioskScreen('mcdonalds');
  const r = ui.regions.filter((q) => q.x > 300 && q.w > 200).sort((a, b) => b.y - a.y)[0];
  return r ? { cx: r.x + r.w / 2, cy: r.y + r.h / 2, n: ui.regions.length } : null;
});
console.error('place region ' + JSON.stringify(place));
await tap(place.cx, place.cy);
await p.evaluate(() => window.app.renderOnce());
await p.screenshot({ path: '/downloads/shots/151-kiosk-close-token.png' });
const afterOrder = await state();
console.log(JSON.stringify({ walk, afterStart, afterCart, afterOrder, want: prices[0].price * 2 + prices[1].price, errors: errors.slice(0, 3) }));
await b.close();
