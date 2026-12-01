import { launch, phone, open, QA, sleep, tapSeat } from '../lib.mjs';
const b = await launch(process.env.ENG || 'chromium');
for (const W of [360, 375, 393, 430]) {
  const { page } = await phone(b, { viewport: { width: W, height: 852 } });
  const out = [];
  for (const [car, sets] of [['standard', [[], [5]]], ['lux', [[], [5], [1, 2, 3, 5, 6]]], ['vipcoupe', [[], [5], [4, 5]]]]) {
    await open(page, '&car=' + car + '&debug=0'); let cur = [];
    for (const want of sets) {
      for (const n of [...new Set([...cur, ...want])]) if (cur.includes(n) !== want.includes(n)) { await tapSeat(page, n); await sleep(200); }
      cur = want; await sleep(700);
      const r = await page.evaluate(() => { const f = [...document.querySelectorAll('button')].find((x) => /Продолжить/.test(x.textContent)); let fo = f; while (getComputedStyle(fo).position !== 'absolute') fo = fo.parentElement; const br = f.getBoundingClientRect(); const pr = fo.querySelector('[data-floating-price]').getBoundingClientRect(); return { fh: Math.round(fo.getBoundingClientRect().height * 10) / 10, bx: Math.round(br.x * 10) / 10, bw: Math.round(br.width * 10) / 10, by: Math.round(br.y), pw: Math.round(pr.width), pr: Math.round(pr.right) }; });
      out.push(`${car}[${want}] ${JSON.stringify(r)}`);
      if (W === 360 && car === 'lux' && want.length <= 1) await page.screenshot({ path: `${QA}/shots/r3/360-footer-${want.length}.png`, clip: { x: 0, y: 700, width: 360, height: 152 } });
    }
  }
  console.log(W + '\n  ' + out.join('\n  '));
  await page.close();
}
await b.close();
