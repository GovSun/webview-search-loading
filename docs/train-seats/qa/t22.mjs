import { launch, phone, open, state, footerText, sleep } from './lib.mjs';
const b = await launch();
for (const W of [393, 375, 360]) for (const car of ['lux', 'standard']) {
  const { page } = await phone(b, { viewport: { width: W, height: 852 } }); await open(page, '&car=' + car);
  await page.evaluate(() => { const s = document.querySelector('[data-scroller]'); s.scrollTop = s.scrollHeight; }); await sleep(500);
  await page.evaluate(() => { window.__l = []; const t0 = performance.now(); document.querySelector('[data-scroller]').addEventListener('scroll', (e) => window.__l.push('scroll@' + Math.round(performance.now() - t0) + ':' + Math.round(e.target.scrollTop))); window.__t0 = t0; });
  const pts = await page.evaluate(() => [...document.querySelectorAll('[data-seat]')].filter((e) => { const r = e.getBoundingClientRect(); return e.dataset.state === 'free' && r.top > 150 && r.bottom < 740; }).slice(0, 5).map((e) => { const r = e.getBoundingClientRect(); return [e.dataset.seat, r.x + r.width / 2, r.y + r.height / 2]; }));
  const h = [];
  for (const p of pts) { await page.touchscreen.tap(p[1], p[2]); await sleep(60); h.push((await footerText(page)).rect.height + ''); }
  await sleep(600);
  console.log(W, car, 'selected', (await state(page)).selected.join(','), 'want', pts.map((p) => p[0]).join(','), 'footer h after each tap', h.join('>'), 'scroll events', await page.evaluate(() => window.__l.join(' ')));
  if (W === 360 && car === 'lux') await page.screenshot({ path: 'docs/train-seats/qa/shots/r2/360-lux-end-5.png' });
  await page.close();
}
await b.close();
