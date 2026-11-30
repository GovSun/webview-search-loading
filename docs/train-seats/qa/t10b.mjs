import { launch, phone, open, seatBox, sleep } from './lib.mjs';
const b = await launch(); const { page } = await phone(b); await open(page, '&car=standard');
await page.evaluate(() => { window.__a = []; const o = Element.prototype.animate; Element.prototype.animate = function (kf, opt) { window.__a.push({ n: this.closest('[data-seat]')?.dataset.seat, kf: kf.map(k=>k.transform).join('>'), d: opt.duration, t: Math.round(performance.now()) }); return o.call(this, kf, opt); }; });
for (const n of [9, 10, 47]) {
  const ob = await seatBox(page, n); const t = Math.round(await page.evaluate(()=>performance.now()));
  await page.touchscreen.tap(ob.x+ob.width/2, ob.y+ob.height/2); await sleep(100);
  console.log('tap occupied', n, 'at', t, JSON.stringify(await page.evaluate(() => window.__a.splice(0))));
}
// repeated tap same occupied seat -> does shake replay?
const ob = await seatBox(page, 9);
for (let i=0;i<3;i++){ await page.touchscreen.tap(ob.x+20, ob.y+20); await sleep(60); }
console.log('3 quick taps on 9 ->', JSON.stringify(await page.evaluate(() => window.__a.splice(0))));
await b.close();
