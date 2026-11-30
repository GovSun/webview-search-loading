import { launch, phone, open, QA, footerText, sleep, tapSeat } from './lib.mjs';
const b = await launch();
for (const W of [393, 375, 360]) {
  const out = [];
  for (const [car, sets] of [['standard', [[], [5], [5, 6, 7, 8, 11]]], ['lux', [[], [5], [5, 6], [1, 2, 3, 5, 6]]], ['vip', [[], [1, 2]]], ['vipcoupe', [[], [5], [4, 5]]]]) {
    const { page } = await phone(b, { viewport: { width: W, height: 852 } }); await open(page, '&car=' + car);
    let cur = [];
    for (const want of sets) {
      for (const n of [...new Set([...cur, ...want])]) if (cur.includes(n) !== want.includes(n)) { await tapSeat(page, n); await sleep(250); }
      cur = want; await sleep(300); const f = await footerText(page); out.push(`${car}[${want}] h=${Math.round(f.rect.height)} "${f.text.split(' | ').slice(-2, -1)}"`);
    }
    if (W === 360) await page.screenshot({ path: `${QA}/shots/r2/360-${car}.png` });
    await page.close();
  }
  console.log(W, out.join('\n    '));
}
await b.close();
