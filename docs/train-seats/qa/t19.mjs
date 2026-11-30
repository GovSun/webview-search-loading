import { launch, phone, open, QA, state, sleep, tapSeat } from './lib.mjs';
const b = await launch(); const { page } = await phone(b);
await open(page, '&car=standard&booking=fail&ms=300');
const cnt = () => page.evaluate(() => [...document.querySelectorAll('[class*=_snackbar_]')].length);
await tapSeat(page, 5);
const bb = await page.getByRole('button', { name: /Продолжить/ }).boundingBox();
// 4 quick fail attempts
const t0 = Date.now();
for (let i = 0; i < 4; i++) { await page.touchscreen.tap(bb.x + 20, bb.y + 20); await sleep(450); }
console.log('after 4 fails snackbars:', await cnt());
await page.screenshot({ path: QA + '/shots/96-stacked-fails.png' });
const t1 = Date.now(); let n;
while ((n = await cnt()) > 0 && Date.now() - t1 < 12000) await sleep(200);
console.log('all gone after', Date.now() - t0, 'ms since first fail; last count', n);
// limit toast on scrolled page overlapping legend?
await b.close();
