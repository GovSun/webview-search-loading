import { launch, phone, open, QA, state, footerText, tapSeat, sleep } from './lib.mjs';
const b = await launch(); const { page } = await phone(b);
const foot = async () => (await footerText(page));
const hdr = () => page.evaluate(() => document.querySelector('section[aria-label=Вагон]').innerText.replace(/\n+/g,' | '));
const cases = { standard: [5,6,7,8,11,12], lux: [1,2,3,4,5,6], vip: [1,2,19,20,21,22], vipcoupe: [4,5,1] };
for (const car of Object.keys(cases)) {
  await open(page, '&car=' + car);
  console.log('=== ' + car, await hdr());
  console.log('init', JSON.stringify(await state(page)).slice(0,160), (await foot()).text, 'disabled=' + (await foot()).disabled);
  await page.screenshot({ path: `${QA}/shots/10-${car}-init.png` });
  const seq = cases[car];
  // select order descending for sort check
  const order = car === 'vipcoupe' ? [5,4] : [6,5];
  let i = 0;
  for (const n of [...order, ...seq.filter(x=>!order.includes(x))]) {
    await tapSeat(page, n); await sleep(450);
    const st = await state(page); const f = await foot();
    console.log(`tap ${n} -> sel=${st.selected} | ${f.text} | dis=${f.disabled} | h=${await hdr()}`);
    if (++i === 2) await page.screenshot({ path: `${QA}/shots/11-${car}-2sel.png` });
    if (i === 7) break;
  }
  // deselect all
  for (const n of (await state(page)).selected) { await tapSeat(page, n); await sleep(400); }
  console.log('after deselect', (await state(page)).selected, (await foot()).text);
}
console.log(page.logs); await b.close();
