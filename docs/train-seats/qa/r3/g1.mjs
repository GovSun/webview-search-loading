import { launch, phone, open, sleep } from '../lib.mjs';
const b = await launch();
for (const W of [320, 360, 375, 393, 430]) {
  const { page } = await phone(b, { viewport: { width: W, height: 900 } });
  for (const car of ['standard', 'vipcoupe']) {
    await open(page, '&car=' + car + '&debug=0');
    const g = await page.evaluate(() => { const r = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.left * 10) / 10, Math.round(b.top), Math.round(b.right * 10) / 10, Math.round(b.bottom)]; }; const hint = document.querySelector('[class*=hint]'); const cs = document.querySelector('[data-car]'); const ht = document.querySelector('[class*=hintText]'); const ic = hint.querySelectorAll('svg'); const wc = [...document.querySelectorAll('[aria-label=Туалет]')].map(r); const seatsRight = Math.max(...[...document.querySelectorAll('[data-seat],[data-coupe]')].map((e) => e.getBoundingClientRect().right)); const body = cs.querySelector('[class*=body]'); return { doc: [document.documentElement.scrollWidth, document.documentElement.clientWidth, document.querySelector('[data-scroller]').scrollWidth], scheme: r(cs), body: body && r(body), hint: r(hint), hintText: r(ht), chev: [...ic].map(r), wc, seatsRight }; });
    console.log(W, car, JSON.stringify(g));
  }
  await page.close();
}
await b.close();
