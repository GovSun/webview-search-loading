import { launch, open, QA, sleep, BASE, tapSeat } from './lib.mjs';
const b = await launch();
const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1, hasTouch: false }); 
const shots = { 'standard-2-seats': '&car=standard', 'lux-2-seats': '&car=lux', 'vip-2-seats': '&car=vip', 'vipcoupe-1': '&car=vipcoupe', 'standard-no-seats': '&car=standard&scenario=noseats', 'standard-loading': '&car=standard&scenario=loading' };
for (const [name, q] of Object.entries(shots)) {
  const page = await ctx.newPage(); await page.goto(BASE + q + '&debug=0', { waitUntil: 'networkidle' }); await sleep(900);
  await page.screenshot({ path: `${QA}/shots/cmp-${name}-impl.png` });
  await page.close();
}
await b.close();
