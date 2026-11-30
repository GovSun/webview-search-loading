import { launch, phone, open, QA, state, footerText, tapSeat, sleep, seatBox } from './lib.mjs';
const b = await launch();
const snacks = (page) => page.evaluate(() => [...document.querySelectorAll('[role=status],[role=alert],[class*=snackbar i]')].filter(e=>e.children.length||e.textContent.trim()).map(e => e.className.toString().slice(0,30)+':'+e.textContent.trim().slice(0,80)+' @'+Math.round(e.getBoundingClientRect().top)+'-'+Math.round(e.getBoundingClientRect().bottom)));
const hdr = (page) => page.evaluate(() => document.querySelector('section[aria-label=Вагон]').innerText.replace(/\n+/g,' | '));
// limit + toast
{
  const { page } = await phone(b); await open(page, '&car=standard');
  for (const n of [5,6,7,8,11]) await tapSeat(page, n);
  await sleep(300);
  await tapSeat(page, 12); await sleep(250);
  console.log('6th tap', (await state(page)).selected, await snacks(page));
  await page.screenshot({ path: `${QA}/shots/30-limit-toast.png` });
  for (let i=0;i<4;i++){ await tapSeat(page, 12); await sleep(200); }
  console.log('repeated: toasts', (await snacks(page)).length, JSON.stringify(await snacks(page)));
  await sleep(500);
  await tapSeat(page, 11); await sleep(300); await tapSeat(page, 12); await sleep(300);
  console.log('deselect 11 select 12', (await state(page)).selected, (await footerText(page)).text);
  // occupied tap
  await tapSeat(page, 9); await sleep(100);
  console.log('occupied tap', (await state(page)).selected, await snacks(page));
  console.log(page.logs);
}
// booking outcomes
for (const [bk, car, seats] of [['success','standard',[5,6]],['taken','standard',[5,6,7]],['fail','lux',[5,6]],['taken','vipcoupe',[4,5]],['taken','lux',[5]]]) {
  const { page } = await phone(b); await open(page, `&car=${car}&booking=${bk}&ms=1500`);
  for (const n of seats) await tapSeat(page, n);
  await sleep(300);
  const before = (await footerText(page)).text; const h0 = await hdr(page);
  const fb = await page.evaluate(() => document.querySelector('[class*=footer]')?.getBoundingClientRect().height);
  const btn = page.getByRole('button', { name: /Продолжить|Бронируем/ });
  const bx = await btn.boundingBox();
  await page.touchscreen.tap(bx.x+bx.width/2, bx.y+bx.height/2);
  await sleep(300);
  console.log(`--- ${bk} ${car} ${seats}  before: ${before}`);
  console.log(' during:', (await footerText(page)).text, '| btn disabled', (await footerText(page)).disabled, (await page.evaluate(()=>[...document.querySelectorAll('button')].find(b=>/Бронируем|Продолжить/.test(b.textContent))?.outerHTML.slice(0,200))));
  const sc0 = (await state(page)).selected;
  await tapSeat(page, car==='vipcoupe'?6:12).catch(()=>{}); // try other seat while booking
  console.log(' tap other seat during booking sel', (await state(page)).selected, 'was', sc0);
  await page.screenshot({ path: `${QA}/shots/31-${bk}-${car}-during.png` });
  // double tap on continue during loading
  await page.touchscreen.tap(bx.x+bx.width/2, bx.y+bx.height/2);
  await sleep(1500);
  console.log(' after:', (await footerText(page)).text, '| sel', (await state(page)).selected, '| hdr', await hdr(page), '| snacks', JSON.stringify(await snacks(page)));
  await page.screenshot({ path: `${QA}/shots/32-${bk}-${car}-after.png` });
  const s = await state(page); console.log(' occupied now', s.occupied);
  await sleep(4500); console.log(' +4.5s snacks', JSON.stringify(await snacks(page)));
  console.log(page.logs);
}
await b.close();
