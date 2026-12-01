import { launch, BASE, sleep } from '../lib.mjs';
import fs from 'node:fs';
const b = await launch(); const out = {};
for (const [name, H, q, seats] of [['standard-2-seats', 1306, '&car=standard', [5, 6]], ['lux-2-seats', 1355, '&car=lux', [5, 6]], ['vip-2-seats', 1328, '&car=vip', [1, 2]], ['vipcoupe-1', 1447, '&car=vipcoupe', [5]]]) {
  const ctx = await b.newContext({ viewport: { width: 393, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); await page.goto(BASE + q + '&debug=0', { waitUntil: 'networkidle' }); await sleep(1200);
  out[name] = await page.evaluate(() => [...document.querySelectorAll('[data-seat],[data-coupe]')].map((e) => { const r = e.getBoundingClientRect(); return { n: +(e.dataset.seat || e.dataset.coupe), back: e.dataset.back || null, x: r.x, y: r.y, w: r.width, h: r.height, st: e.dataset.state }; }));
  await ctx.close();
}
fs.writeFileSync('/Users/izabirov/Documents/MTravel/webview-search-loading/docs/train-seats/qa/r3/rects.json', JSON.stringify(out));
await b.close();
