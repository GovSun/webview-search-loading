import { launch, phone, open, QA, state, sleep, tapSeat } from './lib.mjs';
const b = await launch();
{
  const { ctx, page } = await phone(b); await ctx.addInitScript(() => { window.__m = []; window.webkit = { messageHandlers: { mbank: { postMessage: (m) => window.__m.push(JSON.stringify(m)) } } }; });
  await open(page, '&car=lux&booking=success&ms=3000'); await tapSeat(page, 5);
  const bb = await page.getByRole('button', { name: /Продолжить/ }).boundingBox(); await page.touchscreen.tap(bb.x + 30, bb.y + 20); await sleep(300);
  const tapEl = async (loc) => { const x = await loc.boundingBox(); await page.touchscreen.tap(x.x + x.width / 2, x.y + x.height / 2); await sleep(150); };
  await tapEl(page.getByText('Debug', { exact: true })); await tapEl(page.locator('[aria-label=Debug][role=dialog]').getByRole('radio', { name: 'VIP', exact: true })); await sleep(3500);
  console.log('mid-booking car switch: cta/bridge', (await page.evaluate(() => window.__m)).filter((m) => /cta/.test(m)).length, 'snackbars', await page.evaluate(() => [...document.querySelectorAll('[class*=_snackbar_]')].length));
}
{
  const { page } = await phone(b); await open(page, '&car=standard');
  const note = page.getByRole('button', { name: /Невозвратный/ }); const nb = await note.boundingBox();
  const foc = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.tagName);
  await page.touchscreen.tap(nb.x + 100, nb.y + 20); await sleep(800);
  const ok = await page.getByRole('button', { name: 'Понятно' }).boundingBox(); await page.touchscreen.tap(ok.x + 50, ok.y + 20); await sleep(800);
  console.log('focus after Понятно tap:', await foc());
  await page.touchscreen.tap(nb.x + 100, nb.y + 20); await sleep(800); await page.touchscreen.tap(200, 100); await sleep(800);
  console.log('focus after backdrop tap:', await foc());
  await page.touchscreen.tap(nb.x + 100, nb.y + 20); await sleep(800); await page.screenshot({ path: QA + '/shots/r2/sheet.png' });
}
await b.close();
