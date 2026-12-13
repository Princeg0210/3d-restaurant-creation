import puppeteer from 'puppeteer-core';
import fs from 'fs';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--hide-scrollbars'] });
const p = await b.newPage();
await p.setViewport({ width: 1400, height: 700, deviceScaleFactor: 1 });
for (const [name, file] of [['mcdonalds','/tmp/logos/mcd.svg'], ['burgerking','/tmp/logos/bk.svg']]) {
  const svg = fs.readFileSync(file, 'utf8');
  const b64 = Buffer.from(svg).toString('base64');
  await p.setContent(`<body style="margin:0;background:transparent"><img id="l" src="data:image/svg+xml;base64,${b64}" style="width:1300px;display:block"></body>`, { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 300));
  const el = await p.$('#l');
  await el.screenshot({ path: `/tmp/logos/${name}-raw.png`, omitBackground: true });
  const dims = await p.evaluate(() => { const i = document.getElementById('l'); return [i.naturalWidth, i.naturalHeight, i.clientWidth, i.clientHeight]; });
  console.log(name, JSON.stringify(dims));
}
await b.close();
