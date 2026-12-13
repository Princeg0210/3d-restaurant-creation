import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars'] });
const p = await b.newPage();
const errs = [];
p.on('pageerror', (e) => errs.push(String(e.message)));
p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
await p.setViewport({ width: 500, height: 320 });
await p.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded', timeout: 60000 });
try { await p.waitForFunction('window.app && window.app.frames() > 3', { timeout: 45000 }); } catch (e) { errs.push('no app: ' + e.message); }
const info = await p.evaluate(() => ({ app: !!window.app, frames: window.app ? window.app.frames() : 0 }));
console.log(JSON.stringify({ info, errs: errs.slice(0, 4) }));
await b.close();
