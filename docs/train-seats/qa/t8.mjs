import { launch, phone, open, QA, state, footerText, tapSeat, sleep } from './lib.mjs';
const b = await launch();
const hdr = (page) => page.evaluate(() => document.querySelector('section[aria-label=Вагон]').innerText.replace(/\n+/g,' | '));
const skel = (page) => page.evaluate(() => document.querySelectorAll('[aria-label="Загружаем схему вагона"]').length);
const snacks = (page) => page.evaluate(() => [...document.querySelectorAll('[class*=_snackbar_]')].map(e=>e.textContent.trim()));
const tapEl = async (page, loc) => { const bb = await loc.boundingBox(); await page.touchscreen.tap(bb.x+bb.width/2, bb.y+bb.height/2); await sleep(120); };
const openDbg = async (page) => { await tapEl(page, page.getByText('Debug', { exact: true })); await sleep(250); return page.locator('[aria-label=Debug][role=dialog]'); };
// A. car change mid-booking (success + taken)
for (const bk of ['success','taken']) {
  const { page } = await phone(b); await open(page, `&car=lux&booking=${bk}&ms=3000`);
  await tapSeat(page, 5); await tapSeat(page, 6); await sleep(200);
  await tapEl(page, page.getByRole('button', { name: /Продолжить/ })); await sleep(300);
  const dbg = await openDbg(page); await tapEl(page, dbg.getByRole('radio', { name: 'VIP', exact: true }));
  await sleep(900);
  console.log(`A[${bk}] switched to VIP mid-booking -> hdr:`, await hdr(page), '| footer', (await footerText(page)).text, '| btn dis', (await footerText(page)).disabled);
  await sleep(2600);
  console.log(`   after booking timer: snacks`, await snacks(page), '| hdr', await hdr(page), '| footer', (await footerText(page)).text);
  await tapEl(page, dbg.getByRole('radio', { name: 'Люкс', exact: true })); await sleep(900);
  console.log('   back to Люкс: hdr', await hdr(page), '| sel', (await state(page)).selected, '| occupied', (await state(page)).occupied);
  await page.screenshot({ path: `${QA}/shots/60-midbooking-${bk}.png` });
  console.log(page.logs);
}
// B. scenario change mid-booking -> noseats / loading
for (const sc of ['Нет мест','Загрузка схемы']) {
  const { page } = await phone(b); await open(page, `&car=lux&booking=success&ms=3000`);
  await tapSeat(page, 5); await sleep(200);
  await tapEl(page, page.getByRole('button', { name: /Продолжить/ })); await sleep(300);
  const dbg = await openDbg(page); await tapEl(page, dbg.getByRole('radio', { name: new RegExp(sc) }));
  await sleep(300);
  console.log(`B[${sc}] mid-booking: footer`, (await footerText(page)).text);
  await sleep(3200);
  console.log('   after timer: snacks', await snacks(page), '| footer', (await footerText(page)).text);
  await tapEl(page, dbg.getByRole('radio', { name: /Обычный/ })); await sleep(500);
  console.log('   back to Обычный: sel', (await state(page)).selected, '| footer', (await footerText(page)).text);
}
// C. rapid car switching race
{
  const { page } = await phone(b); await open(page, ``);
  const dbg = await openDbg(page);
  await tapEl(page, dbg.getByRole('radio', { name: 'Люкс', exact: true })); await sleep(350);
  await tapEl(page, dbg.getByRole('radio', { name: 'VIP', exact: true }));
  const t0 = Date.now(); const samples = [];
  for (let i = 0; i < 14; i++) { samples.push((Date.now()-t0)+'ms:'+(await skel(page))); await sleep(60); }
  console.log('C rapid Люкс@0 -> VIP@350: skeleton presence timeline since VIP tap', samples.join(' '));
  console.log('   tap during premature unskeletoned?');
}
// D. noseats -> "Выбрать другой вагон"
{
  const { page } = await phone(b); await open(page, `&scenario=noseats&car=lux`);
  await tapEl(page, page.getByRole('button', { name: 'Выбрать другой вагон' })); await sleep(1000);
  console.log('D noseats+lux -> button ->', await hdr(page), (await footerText(page)).text);
  const r = await phone(b); await open(r.page, `&scenario=noseats&car=standard`);
  await tapEl(r.page, r.page.getByRole('button', { name: 'Выбрать другой вагон' })); await sleep(1000);
  console.log('D noseats+standard -> button ->', await hdr(r.page));
  const dbg = await openDbg(r.page);
  console.log('   debug scenario radio after:', await dbg.locator('[role=radiogroup][aria-label=Сценарий] [aria-checked=true]').innerText());
}
// E. all seats taken naturally -> no-seats footer
{
  const { page } = await phone(b); await open(page, `&car=vipcoupe&booking=taken&ms=300`);
  for (let k=0;k<2;k++){ const n = k===0?5:4; await tapSeat(page, n); await sleep(200); await tapEl(page, page.getByRole('button', { name: /Продолжить/ })); await sleep(900); console.log('E taken round', k, await hdr(page), '|', (await footerText(page)).text, '|', await snacks(page)); }
  await page.screenshot({ path: `${QA}/shots/61-all-taken.png` });
}
await b.close();
