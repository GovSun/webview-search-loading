import { launch, phone, open, QA, state, tapSeat, sleep, seatBox } from './lib.mjs';
const b = await launch();
const stub = () => { window.__m = []; window.webkit = { messageHandlers: { mbank: { postMessage: (m) => window.__m.push(JSON.parse(JSON.stringify(m))) } } }; };
const tapEl = async (page, loc) => { const bb = await loc.boundingBox(); await page.touchscreen.tap(bb.x+bb.width/2, bb.y+bb.height/2); await sleep(150); };
{
  const { ctx, page } = await phone(b); await ctx.addInitScript(stub); await open(page, '&car=standard&booking=success&ms=400');
  await tapSeat(page, 5); await tapSeat(page, 5); await tapSeat(page, 5); await tapSeat(page, 9); 
  for (const n of [5,6,7,8,11,12]) await tapSeat(page, n);
  await tapEl(page, page.getByRole('button', { name: /Продолжить/ })); await sleep(900);
  console.log('bridge msgs (select, deselect, select, occupied, ..., limit, success):', JSON.stringify(await page.evaluate(() => window.__m)));
  await tapEl(page, page.getByRole('button', { name: 'Назад' })); await sleep(200);
  console.log('after back, msgs tail', JSON.stringify((await page.evaluate(() => window.__m)).slice(-1)), 'url', page.url());
}
// back without bridge: history
{
  const { page } = await phone(b); await page.goto('about:blank'); await open(page, '&car=standard');
  await tapEl(page, page.getByRole('button', { name: 'Назад' })); await sleep(500); console.log('back w/o bridge ->', page.url());
}
// checkout on success twice? double tap Продолжить quickly
{
  const { ctx, page } = await phone(b); await ctx.addInitScript(stub); await open(page, '&car=standard&booking=success&ms=1000');
  await tapSeat(page, 5);
  const bb = await page.getByRole('button', { name: /Продолжить/ }).boundingBox();
  await page.touchscreen.tap(bb.x+20, bb.y+20); await page.touchscreen.tap(bb.x+20, bb.y+20); await sleep(1500);
  console.log('double tap Продолжить: cta msgs =', (await page.evaluate(() => window.__m)).filter(m => m.type === 'cta').length);
  // after success the button is active again -> second booking
  await page.touchscreen.tap(bb.x+20, bb.y+20); await sleep(1500);
  console.log('after success, button re-enabled and can book again: cta msgs =', (await page.evaluate(() => window.__m)).filter(m => m.type === 'cta').length, '| seats still selectable?');
  await tapSeat(page, 7); await sleep(300); console.log('  sel', (await state(page)).selected);
}
// Debug panel mirrors params?
{
  const { page } = await phone(b); await open(page, '&car=vip&scenario=noseats&booking=taken&note=0&ms=3000');
  await tapEl(page, page.getByText('Debug', { exact: true })); await sleep(250);
  const dbg = page.locator('[aria-label=Debug][role=dialog]');
  console.log('mirror vip/noseats/taken/note0/ms3000:', await dbg.locator('[role=radio][aria-checked=true],[role=switch]').evaluateAll(els => els.map(e => e.textContent.trim().slice(0, 18) + '=' + e.getAttribute('aria-checked'))));
  await page.screenshot({ path: `${QA}/shots/53-debug-mirror.png` });
  console.log('url unchanged by panel:', page.url());
}
{
  const { page } = await phone(b); await open(page, '&ms=1500');
  await tapEl(page, page.getByText('Debug', { exact: true })); await sleep(250);
  console.log('ms=1500 -> delay radios', await page.locator('[role=radiogroup][aria-label="Время бронирования"] [role=radio]').evaluateAll(e => e.map(x => x.textContent + '=' + x.getAttribute('aria-checked'))));
  // open panel: does it cover? tap on outside closes; does outside tap also toggle seat?
  const bx = await seatBox(page, 7); await page.touchscreen.tap(bx.x+20, bx.y+20); await sleep(300);
  console.log('tap on seat while debug open -> panel closed?', await page.locator('[aria-label=Debug][role=dialog]').count(), 'sel', (await state(page)).selected);
  // debug panel overlap the card height on small screens
  const pbox = await page.evaluate(() => 0);
}
// Debug panel with sheet open / z-index: open sheet, is the Debug pill above the scrim?
{
  const { page } = await phone(b); await open(page, '&car=standard');
  await tapEl(page, page.getByRole('button', { name: /Невозвратный/ })); await sleep(800);
  console.log('debug pill vs sheet scrim: elementFromPoint at pill', await page.evaluate(() => { const p = [...document.querySelectorAll('button')].find(b => b.textContent === 'Debug'); const r = p.getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width/2, r.y + r.height/2); return e === p ? 'pill on top of scrim' : 'covered by ' + e.className; }));
}
await b.close();
