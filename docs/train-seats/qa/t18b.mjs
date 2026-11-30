import { launch, phone, open, QA, state, sleep, cdp, touch } from './lib.mjs';
const b = await launch(); const { page } = await phone(b); const c = await cdp(page);
await open(page, '&car=standard');
await page.evaluate(() => { window.__ev = []; for (const t of ['pointerdown','pointerup','pointercancel','click']) document.addEventListener(t, e => window.__ev.push(t + '@' + Math.round(performance.now()) + ':' + (e.target.closest?.('[data-seat]')?.dataset.seat || '-')), true); });
let changed = 0; const N = 5;
for (let i = 0; i < N; i++) {
  await page.evaluate(() => document.querySelector('[data-scroller]').scrollTop = 100); await sleep(250);
  const before = (await state(page)).selected.length;
  // fast swipe up (content moves up) starting on empty area at x=200
  await touch(c, 'touchStart', 200, 700);
  for (let k = 1; k <= 6; k++) { await touch(c, 'touchMove', 200, 700 - k * 60); await sleep(8); }
  await touch(c, 'touchEnd');
  await sleep(90);
  const st = await page.evaluate(() => document.querySelector('[data-scroller]').scrollTop);
  // tap to stop on x=130,y=400 area (a seat column)
  await touch(c, 'touchStart', 130, 400); await sleep(35); await touch(c, 'touchEnd');
  await sleep(120); const st2 = await page.evaluate(() => document.querySelector('[data-scroller]').scrollTop); await sleep(500);
  const st3 = await page.evaluate(() => document.querySelector('[data-scroller]').scrollTop);
  const after = (await state(page)).selected.length;
  const ev = await page.evaluate(() => window.__ev.splice(0));
  if (after !== before) changed++;
  console.log(`trial ${i}: scroll@tapStart ${Math.round(st)} @+120ms ${Math.round(st2)} final ${Math.round(st3)} (stopped=${Math.abs(st3 - st2) < 3}) selected ${before}->${after}`, ev.slice(-4).join(' '));
}
console.log('taps-that-stopped-a-fling which also toggled a seat:', changed, '/', N);
await b.close();
