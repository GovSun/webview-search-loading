import { launch, phone, open, QA, sleep, tapSeat, seatBox } from '../lib.mjs';
const b = await launch(process.env.ENG || 'chromium');
// seat/compartment geometry and hit-area overlaps
{
  const { page } = await phone(b);
  for (const car of ['standard', 'lux', 'vip', 'vipcoupe']) {
    await open(page, '&car=' + car + '&debug=0');
    const r = await page.evaluate(() => {
      const els = [...document.querySelectorAll('[data-seat],[data-coupe]')].map((e) => { const b = e.getBoundingClientRect(); return { n: e.dataset.seat || e.dataset.coupe, x: b.x, y: b.y, w: b.width, h: b.height }; });
      const sizes = [...new Set(els.map((e) => e.w.toFixed(1) + 'x' + e.h.toFixed(1)))];
      let overlaps = [], minGapX = 99, minGapY = 99;
      for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) { const a = els[i], c = els[j]; const ox = Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x); const oy = Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y); if (ox > 0 && oy > 0) overlaps.push(a.n + '/' + c.n); else if (oy > 0 && ox <= 0) minGapX = Math.min(minGapX, -ox); else if (ox > 0 && oy <= 0) minGapY = Math.min(minGapY, -oy); }
      // pairs: seats in same row
      const rows = {}; for (const e of els) (rows[Math.round(e.y)] ||= []).push(e);
      return { count: els.length, sizes, overlaps, minGapX: +minGapX.toFixed(1), minGapY: +minGapY.toFixed(1), tapTargetsUnder44: els.filter((e) => e.w < 44 || e.h < 44).length };
    });
    console.log(car, JSON.stringify(r));
  }
}
// animations: keyframes, durations, easing; reduced motion
for (const rm of ['no-preference', 'reduce']) {
  const { page } = await phone(b, { reducedMotion: rm }); await open(page, '&car=standard&debug=0');
  await page.evaluate(() => { window.__a = []; const o = Element.prototype.animate; Element.prototype.animate = function (kf, opt) { window.__a.push({ n: this.closest('[data-seat],[data-coupe]')?.dataset.seat || this.className.toString().slice(0, 14), kf: kf.map((k) => (k.transform ?? ('op' + k.opacity)) + (k.easing ? '~' + k.easing.slice(0, 16) : '') + (k.offset != null ? '@' + k.offset : '')).join(' > '), d: opt.duration, e: typeof opt.easing === 'string' ? opt.easing.slice(0, 24) : opt.easing }); return o.call(this, kf, opt); }; });
  await tapSeat(page, 7); await sleep(400); await tapSeat(page, 9); await sleep(400); await tapSeat(page, 7); await sleep(400);
  for (const n of [1, 2, 3, 4, 5]) { await tapSeat(page, n); await sleep(120); } await tapSeat(page, 6); await sleep(400);
  console.log(`[${rm}] WAAPI calls:`, JSON.stringify(await page.evaluate(() => window.__a)));
  console.log(`[${rm}] seat press transition (computed):`, await page.evaluate(() => { const e = document.querySelector('[data-seat="8"]'); const cs = getComputedStyle(e); return cs.transitionProperty + ' ' + cs.transitionDuration + ' | art: ' + getComputedStyle(e.firstElementChild).transitionProperty + ' ' + getComputedStyle(e.firstElementChild).transitionDuration; }));
  await page.close();
}
await b.close();
