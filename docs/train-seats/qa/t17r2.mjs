import { launch, open, QA, sleep, BASE, tapSeat } from './lib.mjs';
const b = await launch();
const ctx = await b.newContext({ viewport: { width: 393, height: 1330 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
const cases = { 'standard-2-seats': ['&car=standard', [5,6]], 'lux-2-seats': ['&car=lux', [5,6]], 'vip-2-seats': ['&car=vip', [1,2]], 'vipcoupe-1': ['&car=vipcoupe', [5]], 'standard-no-seats': ['&car=standard&scenario=noseats', []], 'standard-loading': ['&car=standard&scenario=loading', []], 'standard-booking': ['&car=standard&booking=success&ms=3000', [5,6]] };
const out = {};
for (const [name, [q, seats]] of Object.entries(cases)) {
  const page = await ctx.newPage(); await page.goto(BASE + q + '&debug=0', { waitUntil: 'networkidle' }); await sleep(900);
  for (const n of seats) { const bb = await page.locator(`[data-seat="${n}"],[data-coupe="${n}"]`).first().boundingBox(); await page.touchscreen.tap(bb.x+bb.width/2, bb.y+bb.height/2); await sleep(400); }
  await page.screenshot({ path: `${QA}/shots/r2/cmp-${name}-impl.png` });
  out[name] = await page.evaluate(() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.x*10)/10, Math.round(b.y*10)/10, Math.round(b.width*10)/10, Math.round(b.height*10)/10]; }; const first = document.querySelector('[data-seat],[data-coupe]'); const f = [...document.querySelectorAll('button')].find(b => /Продолжить|Выбрать другой/.test(b.textContent)); return { appbar: r('[class*=bar]'), wagon: r('section[aria-label=Вагон]'), legend: r('[role=list]'), note: r('[class*=note]'), scheme: r('[data-car]'), hint: r('[class*=hintText]'), btn: (()=>{const b=f.getBoundingClientRect();return [b.x,b.y,b.width,b.height]})(), scrollH: document.querySelector('[data-scroller]').scrollHeight }; });
  await page.close();
}
console.log(JSON.stringify(out, null, 1));
await b.close();
