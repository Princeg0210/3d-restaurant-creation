import puppeteer from 'puppeteer-core';
import fs from 'fs';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars'] });
const p = await b.newPage();
await p.setViewport({ width: 400, height: 300 });
await p.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded', timeout: 90000 });
await p.waitForFunction('window.app && window.app.frames() > 3', { timeout: 90000 });
const data = await p.evaluate(() => {
  const a = window.app;
  let found = null;
  a.scene.traverse((o) => {
    if (found || !o.isMesh || !o.material || !o.material.map) return;
    const img = o.material.map.image;
    if (img && img.width === 256 && img.height === 560) {
      found = { url: img.toDataURL('image/png'), pos: [o.position.x, o.position.y, o.position.z], size: [o.geometry.parameters.width, o.geometry.parameters.height] };
    }
  });
  return found;
});
if (data) {
  fs.writeFileSync('/downloads/shots/164-banner-canvas.png', Buffer.from(data.url.split(',')[1], 'base64'));
  console.log(JSON.stringify({ pos: data.pos, size: data.size }));
} else console.log('not found');
await b.close();
