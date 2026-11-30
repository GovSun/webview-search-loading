import { launch, phone, open, QA, state, footerText, sleep, cdp, pan } from './lib.mjs';
const b = await launch(); const { page } = await phone(b); const c = await cdp(page);
for (const car of ['standard','lux','vip','vipcoupe']) {
  await open(page, '&car=' + car);
  const hint0 = await page.evaluate(() => getComputedStyle(document.querySelector('[class*=hint]')).opacity);
  const stuck0 = await page.evaluate(() => getComputedStyle(document.querySelector('[role=list]'), '::after').opacity);
  // real touch pan upward (scroll down) 
  for (let i = 0; i < 8; i++) { await pan(c, 100, 700, -400, 12); await sleep(150); }
  await sleep(700);
  const r = await page.evaluate(() => {
    const sc = document.querySelector('[data-scroller]');
    const f = [...document.querySelectorAll('button')].find(b => /Продолжить|Выбрать другой/.test(b.textContent)); let fo = f; while (getComputedStyle(fo).position !== 'absolute') fo = fo.parentElement;
    const fr = fo.getBoundingClientRect();
    const items = [...document.querySelectorAll('[data-seat],[data-coupe],[aria-label=Туалет]')];
    const lastBottom = Math.max(...items.map(e => e.getBoundingClientRect().bottom));
    const scheme = document.querySelector('[data-car]').getBoundingClientRect();
    return { top: sc.scrollTop, max: sc.scrollHeight - sc.clientHeight, footTop: fr.top, lastItemBottom: lastBottom, schemeBottom: scheme.bottom, hint: getComputedStyle(document.querySelector('[class*=hint]')).opacity, stuck: getComputedStyle(document.querySelector('[role=list]'), '::after').opacity, shadow: getComputedStyle(fo).boxShadow.slice(0, 60), legendTop: document.querySelector('[role=list]').getBoundingClientRect().top };
  });
  console.log(car, { hint0, stuck0 }, r);
  await page.screenshot({ path: `${QA}/shots/20-${car}-end.png` });
  // scroll back up: hint must not return
  for (let i = 0; i < 8; i++) { await pan(c, 100, 300, 400, 12); await sleep(120); }
  await sleep(500);
  console.log(' back at top: hint', await page.evaluate(() => getComputedStyle(document.querySelector('[class*=hint]')).opacity), 'stuck', await page.evaluate(() => getComputedStyle(document.querySelector('[role=list]'), '::after').opacity), 'scrollTop', (await state(page)).scrollTop);
}
console.log(page.logs); await b.close();
