import { launch, phone, open, QA, state, footerText, tapSeat, sleep } from './lib.mjs';
const b = await launch();
const hdr = (page) => page.evaluate(() => document.querySelector('section[aria-label=Вагон]').innerText.replace(/\n+/g,' | '));
const skel = (page) => page.evaluate(() => document.querySelectorAll('[aria-label="Загружаем схему вагона"]').length + '/' + document.querySelectorAll('[data-seat],[data-coupe]').length);
const snacks = (page) => page.evaluate(() => [...document.querySelectorAll('[class*=_snackbar_]')].map(e=>e.textContent.trim()));
// scenario params
for (const q of ['&scenario=noseats','&scenario=loading','&scenario=noseats&car=vipcoupe','&scenario=noseats&car=lux','&scenario=loading&car=vip','&debug=0','&note=0','&car=bogus&scenario=x&booking=y','&ms=300&booking=fail']) {
  const { page } = await phone(b); await open(page, q);
  const f = await footerText(page);
  console.log('###', q, '| skeleton/seats', await skel(page), '| hdr', await hdr(page), '| footer', f.text, '| dis', f.disabled, '| debug btn', await page.getByText('Debug', {exact:true}).count(), '| note', await page.getByText('Невозвратный билет').count());
  await page.screenshot({ path: `${QA}/shots/50-${q.replace(/[^a-z0-9]+/gi,'_')}.png` });
  if (page.logs.length) console.log('  LOGS', page.logs);
  await page.close();
}
// loading then taps on skeleton
{
  const { page } = await phone(b); await open(page, '&scenario=loading');
  await page.touchscreen.tap(150, 400); await sleep(200); console.log('tap on skeleton ok', (await state(page)).selected);
  // switch to normal via debug
}
// Debug panel drive
{
  const { page } = await phone(b); await open(page, '');
  const tap = async (loc) => { const bb = await loc.boundingBox(); await page.touchscreen.tap(bb.x+bb.width/2, bb.y+bb.height/2); await sleep(150); };
  await tap(page.getByText('Debug', { exact: true })); await sleep(300);
  await page.screenshot({ path: `${QA}/shots/51-debug-open.png` });
  const dbg = page.locator('[aria-label=Debug][role=dialog]');
  console.log('debug panel:', (await dbg.innerText()).replace(/\n+/g,' | '));
  console.log('radios', await dbg.locator('[role=radio],[role=switch]').evaluateAll(els=>els.map(e=>e.textContent.trim().slice(0,22)+'='+e.getAttribute('aria-checked'))));
  // car switch
  for (const name of ['Люкс','VIP','VIP-купе','Стандарт']) {
    await tap(dbg.getByRole('radio', { name, exact: true }));
    await sleep(100); const s1 = await skel(page); await page.screenshot({ path: `${QA}/shots/52-switch-${name}-loading.png` }); await sleep(800);
    console.log('switch ->', name, 'during load skeleton/seats', s1, '| after', await skel(page), '|', await hdr(page), '| panel still open', await dbg.count());
  }
  console.log(page.logs);
}
await b.close();
