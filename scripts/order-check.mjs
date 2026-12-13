import puppeteer from 'puppeteer-core';
/** Order flow: add dishes to a booking, totals, confirmation, and the kiosk cart. */
const URL = process.env.LIVE_URL || 'http://127.0.0.1:5173/';
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--hide-scrollbars', '--force-device-scale-factor=1'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1200, height: 760, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 90000 });
await page.waitForFunction('window.app && window.app.frames() > 6', { timeout: 90000 });
await page.evaluate(() => { window.app.skip(); window.app.setPresetNow('sunset'); window.app.view(0.5, -6.0, Math.PI, -0.08); window.app.renderOnce(); });
const res = [];
const check = (n, p, d) => res.push({ name: n, pass: !!p, detail: d });

await page.evaluate(() => { localStorage.clear(); window.app.book('H2'); });
await new Promise((r) => setTimeout(r, 300));
const inline = await page.evaluate(() => ({
  has: !!document.querySelector('.order-open'),
  summary: document.querySelector('.order-inline-summary').textContent,
}));
check('reservation sheet has an order step', inline.has, JSON.stringify(inline));

await page.evaluate(() => document.querySelector('.order-open').click());
await new Promise((r) => setTimeout(r, 300));
check('order panel opens from the sheet',
  await page.evaluate(() => document.querySelector('.order-backdrop').classList.contains('visible')), '');

await page.evaluate(() => {
  const rows = [...document.querySelectorAll('.order-row')];
  const click = (name, times) => {
    const row = rows.find((r) => r.dataset.name === name);
    for (let i = 0; i < times; i++) row.querySelector('.order-plus').click();
  };
  click('Rava fried prawns', 2);
  click('Terrace sunset', 1);
});
await new Promise((r) => setTimeout(r, 300));
const totals = await page.evaluate(() => ({
  count: document.querySelector('.order-count').textContent,
  sub: document.querySelector('.order-sub').textContent,
  total: document.querySelector('.order-total').textContent,
}));
check('running total is right', /3 items/.test(totals.count) && /2,080/.test(totals.sub) && /2,184/.test(totals.total), JSON.stringify(totals));
await page.screenshot({ path: '/downloads/shots/50-order-panel.png' });

await page.evaluate(() => document.querySelector('.order-done').click());
await new Promise((r) => setTimeout(r, 300));
const summary = await page.evaluate(() => document.querySelector('.order-inline-summary').textContent);
check('sheet shows the order summary', /3 items/.test(summary) && /2,184/.test(summary), summary);

await page.type('.sheet-form input[name=name]', 'Order Test');
await page.type('.sheet-form input[name=phone]', '+91 90000 00000');
await page.click('.sheet-form .submit');
await new Promise((r) => setTimeout(r, 400));
const ticket = await page.evaluate(() => {
  const el = document.querySelector('.ticket-order');
  const stored = JSON.parse(localStorage.getItem('terrace.bookings.v1') || '[]')[0] || null;
  return {
    shown: !el.hidden,
    text: el.textContent.replace(/\s+/g, ' ').trim().slice(0, 160),
    storedCount: stored && stored.order ? stored.order.count : null,
    storedTotal: stored && stored.order ? stored.order.total : null,
  };
});
check('confirmation shows the order with totals', ticket.shown && /Rava fried prawns/.test(ticket.text) && /2,184/.test(ticket.text), ticket.text);
check('booking record carries the order', ticket.storedCount === 3 && ticket.storedTotal === 2184, JSON.stringify(ticket));
await page.screenshot({ path: '/downloads/shots/51-order-ticket.png' });

await page.evaluate(() => { document.querySelector('.sheet-close').click(); window.app.kiosk(); });
await new Promise((r) => setTimeout(r, 300));
const kioskBtn = await page.evaluate(() => document.querySelector('.kiosk-order').textContent);
check('kiosk shows the order button with the cart', /3 items/.test(kioskBtn) && /2,184/.test(kioskBtn), kioskBtn);
await page.evaluate(() => document.querySelector('.kiosk-order').click());
await new Promise((r) => setTimeout(r, 300));
check('kiosk can open the order panel',
  await page.evaluate(() => document.querySelector('.order-backdrop').classList.contains('visible')), '');

await browser.close();
const failed = res.filter((r) => !r.pass);
console.log(JSON.stringify({ passed: res.length - failed.length, total: res.length, res, errors }, null, 2));
if (errors.length || failed.length) { console.error('FAIL'); process.exit(1); }
console.log('OK: order flow works');
