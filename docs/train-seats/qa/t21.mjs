import { launch, phone, open, state, sleep, seatBox } from './lib.mjs';
const b = await launch(); const { page } = await phone(b); await open(page, '&car=standard');
await page.evaluate(() => document.querySelector('[data-scroller]').scrollTop = 0); await sleep(200);
const bb = await page.locator('[data-seat="7"]').boundingBox(); const x = bb.x + 20, y = bb.y + 20;
await page.evaluate(() => { window.__l = []; const t0 = performance.now(); for (const t of ['pointerdown', 'pointerup', 'pointercancel', 'click', 'scroll']) document.addEventListener(t, (e) => window.__l.push(t[0] + t[7] + '@' + Math.round(performance.now() - t0)), true); });
for (const gap of [0, 0, 0, 0, 0, 0]) {
  const t = Date.now(); await page.touchscreen.tap(x, y);
  const st = await page.evaluate(() => document.querySelector('[data-seat="7"]').dataset.state);
  console.log('tap (gap', gap, ') -> state', st, 'Δms', Date.now() - t);
}
console.log(await page.evaluate(() => window.__l.join(' ')));
console.log('final', await page.evaluate(() => [document.querySelector('[data-seat="7"]').dataset.state, [...document.querySelectorAll('[data-state=selected][data-seat]')].length]));
await b.close();
