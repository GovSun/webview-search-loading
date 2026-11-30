import { launch, phone, open, QA, sleep, tapSeat } from './lib.mjs';
const b = await launch(); const { page } = await phone(b); await open(page, '&car=standard&booking=success&ms=3000');
for (const n of [5,6,7,8,11]) await tapSeat(page, n);
await page.evaluate(() => document.querySelector('[data-scroller]').scrollTop = 0); await sleep(300);
const bb = await page.getByRole('button', { name: /Продолжить/ }).boundingBox(); await page.touchscreen.tap(bb.x+30, bb.y+20); await sleep(400);
await page.screenshot({ path: QA + '/shots/r2/booking-loading.png', clip: { x: 0, y: 700, width: 393, height: 152 } });
await b.close();
