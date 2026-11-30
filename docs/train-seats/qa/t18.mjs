import { launch, phone, open, QA, state, sleep, cdp, pan, seatBox, touch } from './lib.mjs';
const b = await launch(); const { page } = await phone(b); const c = await cdp(page);
await open(page, '&car=vipcoupe');
await page.evaluate(() => document.querySelector('[data-scroller]').scrollTop = 0);
let bx = await seatBox(page, 5); // may scroll
await page.evaluate(() => document.querySelector('[data-scroller]').scrollTop = 0); await sleep(200);
bx = await page.locator('[data-coupe="5"]').boundingBox();
await pan(c, bx.x+120, bx.y+60, -150, 12); await sleep(500);
console.log('coupe vertical pan: sel', (await state(page)).selected, 'scroll', (await state(page)).scrollTop);
// FLING then tap on a seat while momentum
await page.evaluate(() => document.querySelector('[data-scroller]').scrollTop = 0); await sleep(300);
await c.send('Input.synthesizeScrollGesture', { x: 200, y: 600, yDistance: -350, speed: 3000, gestureSourceType: 'touch' }).catch(e=>console.log('synth fail', e.message));
// immediately a touch-down/up (tap to stop) on a coupe
const t0 = await page.evaluate(() => document.querySelector('[data-scroller]').scrollTop);
await sleep(30);
// tap at point where a compartment likely is
await touch(c, 'touchStart', 200, 500); await sleep(50); await touch(c, 'touchEnd');
await sleep(800);
const s = await state(page);
console.log('tap during fling: scroll start', t0, 'end', s.scrollTop, 'selected', s.selected);
// repeated trials with slow momentum on standard
await open(page, '&car=standard');
let toggled = 0, trials = 6;
for (let i=0;i<trials;i++) {
  await page.evaluate(() => document.querySelector('[data-scroller]').scrollTop = 300); await sleep(200);
  const before = (await state(page)).selected.length;
  await c.send('Input.synthesizeScrollGesture', { x: 200, y: 700, yDistance: 500, speed: 2500, gestureSourceType: 'touch' });
  await sleep(120);
  await touch(c, 'touchStart', 130, 400); await sleep(40); await touch(c, 'touchEnd'); await sleep(400);
  const after = (await state(page)).selected.length;
  if (after !== before) toggled++;
  console.log(' trial', i, 'sel', before, '->', after, 'scrollTop', (await state(page)).scrollTop);
}
console.log('fling-stop taps that changed selection:', toggled, '/', trials);
console.log(page.logs); await b.close();
