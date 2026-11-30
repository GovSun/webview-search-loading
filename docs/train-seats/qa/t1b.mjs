import { launch, phone, open, QA, state, footerText, seatBox, tapSeat, sleep } from './lib.mjs';
const b = await launch(); const { page } = await phone(b);
await open(page, '&car=vipcoupe');
for (const n of [5,4]) { await tapSeat(page, n); await sleep(400); }
for (const n of [5,4]) {
  const bx = await seatBox(page, n);
  const top = await page.evaluate(([x,y]) => { const e = document.elementFromPoint(x,y); return e.tagName + '.' + e.className.toString().slice(0,40) + ' coupe=' + e.closest('[data-coupe]')?.dataset.coupe; }, [bx.x+bx.width/2, bx.y+bx.height/2]);
  console.log(n, JSON.stringify(bx), 'at center:', top, 'scrollTop', (await state(page)).scrollTop);
  await page.screenshot({ path: `${QA}/shots/12-coupe-before-tap${n}.png` });
  await page.touchscreen.tap(bx.x+bx.width/2, bx.y+bx.height/2); await sleep(500);
  console.log(' ->', (await state(page)).selected);
}
await b.close();
