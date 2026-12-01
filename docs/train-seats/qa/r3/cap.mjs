import { launch, BASE, sleep } from '../lib.mjs';
import { createRequire } from 'node:module';
const b = await launch();
const S = '/Users/izabirov/Documents/MTravel/webview-search-loading/docs/train-seats/qa/shots/r3/';
const cases = [
  ['standard-2-seats', 393, 1387, '&car=standard', [5, 6]],
  ['lux-2-seats', 393, 1436, '&car=lux', [5, 6]],
  ['vip-2-seats', 393, 1409, '&car=vip', [1, 2]],
  ['vipcoupe-1', 393, 1528, '&car=vipcoupe', [5]],
  ['standard-no-seats', 393, 1387, '&car=standard&scenario=noseats', []],
  ['standard-loading', 393, 1387, '&car=standard&scenario=loading', []],
  ['standard-booking', 393, 1387, '&car=standard&booking=success&ms=30000', [5, 6, 7, 8, 11], 'book'],
  ['standard-taken', 393, 1387, '&car=standard&booking=taken&ms=300', [5, 6, 14], 'book'],
];
for (const [name, W, H, q, seats, act] of cases) {
  const ctx = await b.newContext({ viewport: { width: W, height: H - 47 - 34 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); await page.goto(BASE + q + '&debug=0', { waitUntil: 'networkidle' }); await sleep(1200);
  for (const n of seats) { const bb = await page.locator(`[data-seat="${n}"],[data-coupe="${n}"]`).first().boundingBox(); await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); await sleep(350); }
  if (act) { const bb = await page.getByRole('button', { name: /Продолжить/ }).boundingBox(); await page.touchscreen.tap(bb.x + 30, bb.y + 20); await sleep(act === 'book' && q.includes('taken') ? 700 : 400); }
  const sh = await page.evaluate(() => { const s = document.querySelector('[data-scroller]'); return [s.scrollHeight, s.clientHeight]; });
  console.log(name, 'scrollH/clientH', sh);
  await page.screenshot({ path: S + name + '.png' });
  await ctx.close();
}
await b.close();
