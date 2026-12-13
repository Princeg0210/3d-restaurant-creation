import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars'] });
const p = await b.newPage();
await p.setViewport({ width: 640, height: 400 });
await p.goto(process.env.APP_URL || 'http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await p.waitForFunction('window.app && window.app.frames() > 3', { timeout: 90000 });
const out = await p.evaluate(() => {
  const a = window.app;
  try {
    const before = { pos: [a.walker.position.x, a.walker.position.z], enabled: a.walker.enabled, intro: a.intro.active };
    a.skip();
    const at = { pos: [a.walker.position.x, a.walker.position.z], enabled: a.walker.enabled, intro: a.intro.active, stuck: a.walker.collides(a.walker.position.x, a.walker.position.z) };
    const start = [a.walker.position.x, a.walker.position.z];
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    for (let i = 0; i < 40; i++) a.tick(0.05);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
    const after = [a.walker.position.x, a.walker.position.z];
    return { ok: true, before, at, start, after, moved: Math.hypot(after[0] - start[0], after[1] - start[1]) };
  } catch (e) {
    return { ok: false, error: String(e && e.stack ? e.stack : e) };
  }
});
console.log(JSON.stringify(out));
await b.close();
