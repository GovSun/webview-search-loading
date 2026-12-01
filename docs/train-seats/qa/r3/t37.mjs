import { launch, phone, BASE, sleep } from '../lib.mjs';
const b = await launch();
for (const [q, rm] of [['&car=standard', 'no-preference'], ['&car=lux', 'no-preference'], ['&car=standard', 'reduce']]) {
  const { ctx, page } = await phone(b, { reducedMotion: rm });
  await ctx.addInitScript(() => { window.__o = []; const loop = (t) => { const sc = document.querySelector('[data-car]'); if (sc) window.__o.push([Math.round(t), +getComputedStyle(sc).opacity, sc.getAnimations().length]); if (t < 4000) requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
  await page.goto(BASE + q + '&debug=0'); await sleep(1500);
  const o = await page.evaluate(() => window.__o); const first = o[0];
  console.log(q, rm, 'first sampled frame (t, opacity, animations):', JSON.stringify(first), '| min opacity over load:', Math.min(...o.map((x) => x[1])), '| frames', o.length);
  await page.close();
}
await b.close();
