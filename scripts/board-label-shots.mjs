import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars'] });
const p = await b.newPage();
await p.setViewport({ width: 860, height: 560 });
const warns = [];
p.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') warns.push(m.text().slice(0, 120)); });
await p.goto(process.env.APP_URL || 'http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded', timeout: 90000 });
await p.waitForFunction('window.app && window.app.frames() > 3', { timeout: 90000 });
await new Promise((r) => setTimeout(r, 1200));
const shots = [['181-mcd-board', -5.5, -25.0], ['182-dom-board', 13.0, -25.0]];
for (const [name, x, z] of shots) {
  await p.evaluate((x, z) => { const a = window.app; a.setPresetNow('day'); a.view(x, z, 0, 0.3); a.world.doors.update(0.6, a.walker.position); a.renderOnce(); }, x, z);
  await p.screenshot({ path: `/downloads/shots/${name}.png` });
  console.log('shot', name);
}
console.log(JSON.stringify({ warns: warns.slice(0, 5) }));
await b.close();
