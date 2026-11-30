import { launch, phone, open, QA, state, footerText, tapSeat, sleep, seatBox } from './lib.mjs';
const b = await launch();
// footer height / layout jump
{
  const { page } = await phone(b); await open(page, '&car=lux');
  const fh = async () => (await footerText(page)).rect.height;
  const pad = () => page.evaluate(() => getComputedStyle(document.querySelector('main')).paddingBottom);
  const h = [await fh()]; const ps = [await pad()];
  for (const n of [1,2,3,4,5]) { await tapSeat(page, n); await sleep(500); h.push(await fh()); ps.push(await pad()); }
  console.log('lux footer heights while selecting 1..5', h.join(','), 'main pad-bottom', ps.join(','));
  // snackbar appear -> scroll/ layout shift check
  const before = await page.evaluate(() => ({ st: document.querySelector('[data-scroller]').scrollTop, top: document.querySelector('[data-seat="5"]').getBoundingClientRect().top, sh: document.querySelector('[data-scroller]').scrollHeight }));
  await tapSeat(page, 7); await sleep(300);
  const after = await page.evaluate(() => ({ st: document.querySelector('[data-scroller]').scrollTop, top: document.querySelector('[data-seat="5"]').getBoundingClientRect().top, sh: document.querySelector('[data-scroller]').scrollHeight }));
  console.log('snackbar appear shift', before, after);
  // at scroll end: caption change shifting? select with page scrolled to end
  await page.evaluate(() => { const s = document.querySelector('[data-scroller]'); s.scrollTop = s.scrollHeight; }); await sleep(300);
  const e1 = await page.evaluate(() => { const s = document.querySelector('[data-scroller]'); return [s.scrollTop, s.scrollHeight - s.clientHeight]; });
  // deselect 5 -> caption shrinks
  await tapSeat(page, 5); await sleep(500);
  const e2 = await page.evaluate(() => { const s = document.querySelector('[data-scroller]'); return [s.scrollTop, s.scrollHeight - s.clientHeight]; });
  console.log('end-of-scroll then deselect: before', e1, 'after', e2);
}
// widths
for (const w of [320, 360, 375, 430]) {
  const { page } = await phone(b, { viewport: { width: w, height: 760 } }); await open(page, '&car=standard');
  const ov = await page.evaluate(() => { const d = document.documentElement; return { sw: d.scrollWidth, cw: d.clientWidth, hint: document.querySelector('[class*=hint]').getBoundingClientRect().toJSON(), scheme: document.querySelector('[data-car]').getBoundingClientRect().toJSON(), cols: [...document.querySelectorAll('[class*=colBig],[class*=colSmall]')].map(e => [e.textContent, e.scrollWidth > e.clientWidth, Math.round(e.getBoundingClientRect().right)]) }; });
  console.log('width', w, 'docScrollW', ov.sw, 'scheme x', ov.scheme.x, ov.scheme.right, 'hint', Math.round(ov.hint.x), Math.round(ov.hint.right), ov.cols.map(c=>c.join(':')).join(' '));
  await page.screenshot({ path: `${QA}/shots/70-w${w}.png` });
  await page.close();
}
await b.close();
