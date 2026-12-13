import puppeteer from 'puppeteer-core';
const mode = process.argv[2] || 'close';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars'] });
const p = await b.newPage();
await p.setViewport({ width: 860, height: 560 });
const errs = [];
p.on('pageerror', (e) => errs.push(String(e.message).slice(0, 140)));
await p.goto(process.env.APP_URL || 'http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded', timeout: 90000 });
await p.waitForFunction('window.app && window.app.frames() > 3', { timeout: 90000 });
await new Promise((r) => setTimeout(r, 1200));
const outlets = [['mcd', -5.5], ['bk', 3.5], ['dom', 13.0]];
const views = mode === 'close'
  ? outlets.map(([k, x]) => [`183-${k}-staff-close`, [x + 0.22, 1.46, -26.30], [x, 1.30, -27.35]])
  : outlets.map(([k, x]) => [`184-${k}-staff-street`, [x, 1.62, -21.1], [x, 1.2, -27.35]]);
for (const [name, pos, look] of views) {
  await p.evaluate((pos, look) => {
    const a = window.app;
    a.view(pos[0], pos[2], 0, 0.0);
    a.setPresetNow('day');
    a.world.staff.forEach((s) => { for (let i = 0; i < 40; i++) s.update(1 / 60); });
    a.camera.position.set(pos[0], pos[1], pos[2]);
    a.camera.lookAt(look[0], look[1], look[2]);
    a.camera.updateMatrixWorld(true);
    a.renderOnce();
  }, pos, look);
  await p.screenshot({ path: `/downloads/shots/${name}.png` });
  console.log('shot', name);
}
console.log(JSON.stringify({ errs: errs.slice(0, 4) }));
await b.close();
