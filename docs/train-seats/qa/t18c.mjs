import { launch, phone, open, state, sleep, cdp, touch } from './lib.mjs';
const b = await launch(); const { page } = await phone(b); const c = await cdp(page);
await open(page, '&car=vipcoupe');
await page.evaluate(() => { window.__ev = []; for (const t of ['pointerdown','pointerup','pointercancel','click']) document.addEventListener(t, e => window.__ev.push(t), true); });
let changed = 0, moving = 0; const N = 5;
for (let i = 0; i < N; i++) {
  await page.evaluate(() => document.querySelector('[data-scroller]').scrollTop = 0); await sleep(300);
  const before = (await state(page)).selected.length;
  await touch(c, 'touchStart', 200, 600);
  for (let k = 1; k <= 12; k++) { await touch(c, 'touchMove', 200, 600 - k * 14); await sleep(16); }
  await touch(c, 'touchEnd');
  await sleep(60);
  const a = await page.evaluate(() => document.querySelector('[data-scroller]').scrollTop); await sleep(40);
  const a2 = await page.evaluate(() => document.querySelector('[data-scroller]').scrollTop);
  const isMoving = a2 - a > 2; if (isMoving) moving++;
  await touch(c, 'touchStart', 200, 450); await sleep(35); await touch(c, 'touchEnd');
  await sleep(500);
  const st = await state(page);
  const ev = await page.evaluate(() => window.__ev.splice(0));
  if (st.selected.length !== before) changed++;
  console.log(`trial ${i}: momentum at tap=${isMoving} (${Math.round(a)}->${Math.round(a2)}) selected ${before}->${st.selected.length} events ${ev.join(',')}`);
}
console.log(`taps during momentum: ${moving}/${N}; selection changed: ${changed}/${N}`);
await b.close();
