// footer sum counting + caption crossfade: per-frame sampling; scheme fade; note slot
import { launch, phone, open, QA, sleep, tapSeat } from '../lib.mjs';
const W = +(process.argv[2] || 393); const RM = process.argv[3] === 'reduce' ? 'reduce' : 'no-preference';
const b = await launch(process.env.ENG || 'chromium');
const probe = () => {
  window.__frames = []; let on = true; window.__stop = () => (on = false);
  const find = () => { const f = [...document.querySelectorAll('button')].find((x) => /Продолжить|Бронируем/.test(x.textContent)); let fo = f; while (fo && getComputedStyle(fo).position !== 'absolute') fo = fo.parentElement; return { f, fo }; };
  const loop = (t) => {
    const { f, fo } = find(); if (!f) { if (on) requestAnimationFrame(loop); return; }
    const price = fo.querySelector('[data-floating-price]'); const vis = price.querySelector('[aria-hidden=true]');
    const cap = [...price.querySelectorAll('span')].filter((e) => !e.querySelector('span') && e.getAttribute('aria-hidden') !== 'true' || false);
    const capEl = price.lastElementChild; const spans = [...capEl.querySelectorAll('span')];
    const fr = fo.getBoundingClientRect(), br = f.getBoundingClientRect(), pr = price.getBoundingClientRect(), vr = vis.getBoundingClientRect();
    window.__frames.push({ t: Math.round(t), fh: +fr.height.toFixed(2), ftop: +fr.top.toFixed(2), bx: +br.x.toFixed(2), bw: +br.width.toFixed(2), by: +br.y.toFixed(2), pw: +pr.width.toFixed(2), ph: +pr.height.toFixed(2), vw: +vr.width.toFixed(2), vh: +vr.height.toFixed(2), sum: vis.innerText.replace(/\s+/g, ' ').trim(), cap: spans.map((s) => s.textContent + '@' + (+getComputedStyle(s).opacity).toFixed(2)).join(' / '), capH: +capEl.getBoundingClientRect().height.toFixed(2), sc: document.querySelector('[data-scroller]').scrollTop });
    if (on) requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
};
const summarize = (name, fr, from = 0) => {
  const a = fr.slice(from); const rng = (k) => { const v = a.map((x) => x[k]); return [Math.min(...v), Math.max(...v)]; };
  const sums = []; for (const x of a) if (sums[sums.length - 1] !== x.sum) sums.push(x.sum);
  const caps = []; for (const x of a) if (caps[caps.length - 1] !== x.cap) caps.push(x.cap);
  console.log(`[${W}/${RM}] ${name}: frames ${a.length}; footerH ${rng('fh')} footerTop ${rng('ftop')} btnX ${rng('bx')} btnW ${rng('bw')} btnY ${rng('by')} priceW ${rng('pw')} priceH ${rng('ph')} visW ${rng('vw')} capH ${rng('capH')} scroll ${rng('sc')}`);
  console.log('   sum sequence', sums.length > 14 ? [...sums.slice(0, 7), '…', ...sums.slice(-5)].join(' | ') + ` (${sums.length} distinct)` : sums.join(' | '));
  console.log('   caption states', caps.length > 6 ? caps.slice(0, 6).join(' || ') + ' … ' + caps.length : caps.join(' || '));
};
const { page } = await phone(b, { viewport: { width: W, height: 852 }, reducedMotion: RM });
const run = async (name, q, steps) => {
  await open(page, q); await page.evaluate(probe); await sleep(100);
  const mark = await page.evaluate(() => window.__frames.length);
  for (const st of steps) { await st(); await sleep(650); }
  await page.evaluate(() => window.__stop()); const fr = await page.evaluate(() => window.__frames); summarize(name, fr, mark);
};
await run('standard select 5 -> 6 -> deselect 6', '&car=standard&debug=0', [() => tapSeat(page, 5), () => tapSeat(page, 6), () => tapSeat(page, 6)]);
await run('lux select 5, 6, 1, 2, 3 (to 2 500)', '&car=lux&debug=0', [5, 6, 1, 2, 3].map((n) => () => tapSeat(page, n)));
await run('vipcoupe 5 -> 4 (6 000 -> 12 000, caption «Купе 5 · до 6» -> «Купе 4 и 5 · до 12»)', '&car=vipcoupe&debug=0', [() => tapSeat(page, 5), () => tapSeat(page, 4), () => tapSeat(page, 4), () => tapSeat(page, 5)]);
// taken: 450 -> 300
await run('standard booking=taken (5,6,7: 450 -> 300)', '&car=standard&booking=taken&ms=400&debug=0', [() => tapSeat(page, 5), () => tapSeat(page, 6), () => tapSeat(page, 7), async () => { const bb = await page.getByRole('button', { name: /Продолжить/ }).boundingBox(); await page.touchscreen.tap(bb.x + 30, bb.y + 20); await sleep(1100); }]);
await b.close();
