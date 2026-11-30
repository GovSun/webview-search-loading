import { launch, phone, open, sleep } from './lib.mjs';
const b = await launch();
for (const W of [375, 360]) {
  const { page } = await phone(b, { viewport: { width: W, height: 852 } }); await open(page, '&car=standard');
  const snap = () => page.evaluate(() => { const s = document.querySelector('[data-scroller]'); const f = [...document.querySelectorAll('button')].find(b => /Продолжить/.test(b.textContent)); let fo = f; while (getComputedStyle(fo).position !== 'absolute') fo = fo.parentElement; return { top: s.scrollTop, max: s.scrollHeight - s.clientHeight, sh: s.scrollHeight, footerH: fo.getBoundingClientRect().height, pad: getComputedStyle(document.querySelector('main')).paddingBottom, seat44: document.querySelector('[data-seat="44"]').getBoundingClientRect().top }; });
  await page.evaluate(() => { const s = document.querySelector('[data-scroller]'); s.scrollTop = s.scrollHeight; }); await sleep(500);
  console.log(W, 'end before', await snap());
  const bb = await page.locator('[data-seat="44"]').boundingBox(); await page.touchscreen.tap(bb.x + 20, bb.y + 20);
  for (const t of [30, 100, 300, 700]) { await sleep(t === 30 ? 30 : t - 30); console.log(W, '+' + t + 'ms', await snap()); }
  await page.close();
}
await b.close();
