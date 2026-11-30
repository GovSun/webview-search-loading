import { launch, phone, open, QA, state, tapSeat, seatBox, sleep, cdp, touch } from './lib.mjs';
const b = await launch();
for (const rm of ['no-preference', 'reduce']) {
  const { page } = await phone(b, { reducedMotion: rm }); await open(page, '&car=standard');
  console.log('=== reducedMotion', rm, '--motion-reduce =', await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--motion-reduce')), 'scale', await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--motion-scale')));
  const c = await cdp(page);
  await page.evaluate(() => document.querySelector('[data-scroller]').scrollTop = 0);
  const bx = await seatBox(page, 7); const x = bx.x+bx.width/2, y = bx.y+bx.height/2;
  // press feedback
  await touch(c, 'touchStart', x, y); await sleep(160);
  const press = await page.evaluate(() => { const e = document.querySelector('[data-seat="7"]'); const cs = getComputedStyle(e); return { tf: cs.transform, pressed: e.dataset.pressed, tr: cs.transitionDuration + ' ' + cs.transitionProperty }; });
  await touch(c, 'touchEnd'); 
  // sample animations right after
  await sleep(40);
  const anim = await page.evaluate(() => [...document.querySelector('[data-seat="7"]').querySelectorAll('*')].concat(document.querySelector('[data-seat="7"]')).flatMap(e => e.getAnimations().map(a => a.effect.getKeyframes().map(k => k.transform).join('>'))));
  await sleep(400);
  const fill = await page.evaluate(() => { const e = document.querySelector('[data-seat="7"]'); return { state: e.dataset.state, chair: getComputedStyle(e.querySelector('svg')).color, num: getComputedStyle(e.querySelector('span span')).color }; });
  console.log(' press', press, '| pop anims', anim, '| selected look', fill);
  // nope shake on occupied
  const ob = await seatBox(page, 9); await page.touchscreen.tap(ob.x+20, ob.y+20); await sleep(50);
  console.log(' occupied tap animations', await page.evaluate(() => [...document.querySelector('[data-seat="9"]').querySelectorAll('*')].flatMap(e => e.getAnimations().length)));
  // other CSS transitions/animations running (skeleton shimmer, sheet)
  console.log(' skeleton anim running under reduce?', await (async()=>{ await page.goto('http://localhost:5186/?mode=seats&scenario=loading'); await sleep(700); return page.evaluate(()=>document.getAnimations().map(a=>a.animationName||a.transitionProperty||'waapi').join(',')); })());
  await page.close();
}
await b.close();
