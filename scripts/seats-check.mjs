// Logic and interaction checks of the seat screen (`?mode=seats`) at 393 x 852.
//   node scripts/seats-check.mjs [baseUrl]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const EXE = process.env.CHROMIUM ||
  `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1148/chrome-mac/Chromium.app/Contents/MacOS/Chromium`;
const base = process.argv[2] || 'http://localhost:5186/';
const b = await chromium.launch({ executablePath: EXE });
const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const errors = [];
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) pass++; else { fail++; console.log(`FAIL ${name} ${extra}`); } };
const eq = (name, a, e) => ok(name, a === e, `got ${JSON.stringify(a)}, want ${JSON.stringify(e)}`);

async function open(q = '') {
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await p.goto(`${base}?mode=seats&debug=0&${q}`);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForSelector('[data-floating-price], button');
  await p.waitForTimeout(300);
  return p;
}
const seat = (p, n) => p.locator(`[data-seat="${n}"]`);
const coupe = (p, n) => p.locator(`[data-coupe="${n}"]`);
const state = (p, n) => p.evaluate((n) => (document.querySelector(`[data-seat="${n}"]`) || document.querySelector(`[data-coupe="${n}"]`))?.getAttribute('data-state'), n);
const price = (p) => p.evaluate(() => /(\d[\d ]*) сом/.exec(document.querySelector('[data-floating-price]')?.textContent || '')?.[1] ?? null);
const caption = (p) => p.evaluate(() => document.querySelector('[data-floating-price]')?.lastElementChild?.lastElementChild?.textContent?.trim() ?? null);
const settle = (p) => p.waitForTimeout(450);
const snack = (p) => p.evaluate(() => [...document.querySelectorAll('[data-snackbar-host] li')].map((l) => l.textContent));
const buttonDisabled = (p) => p.evaluate(() => { const bs = [...document.querySelectorAll('button')].filter((x) => /Продолжить|Выбрать другой вагон/.test(x.textContent)); return bs[0]?.disabled || bs[0]?.getAttribute('aria-disabled') === 'true'; });
const tap = async (p, loc) => { await loc.scrollIntoViewIfNeeded(); await loc.click({ force: true }); };

// ---- Стандарт: selection, totals, plurals, toggling, occupied
let p = await open();
eq('standard: initial price', await price(p), '0');
eq('standard: initial caption', await caption(p), 'Выберите места на схеме');
ok('standard: button disabled when empty', await buttonDisabled(p));
eq('standard: header free count', await p.evaluate(() => document.body.innerText.includes('46 из 52')), true);
await tap(p, seat(p, 5)); await settle(p);
eq('standard: seat 5 selected', await state(p, 5), 'selected');
eq('standard: 1 seat price', await price(p), '150');
eq('standard: 1 seat caption', await caption(p), '1 место');
await tap(p, seat(p, 6)); await settle(p);
eq('standard: 2 seats price', await price(p), '300');
eq('standard: 2 seats caption', await caption(p), '2 места');
await tap(p, seat(p, 7)); await tap(p, seat(p, 8)); await settle(p);
eq('standard: 4 seats caption', await caption(p), '4 места');
await tap(p, seat(p, 3)); await settle(p);
eq('standard: 5 seats caption', await caption(p), '5 мест');
eq('standard: 5 seats price', await price(p), '750');
ok('standard: button enabled', !(await buttonDisabled(p)));
// limit
await tap(p, seat(p, 4)); await settle(p);
eq('limit: 6th seat not selected', await state(p, 4), 'free');
ok('limit: snackbar shown', (await snack(p)).some((t) => t.includes('Можно выбрать не больше 5 мест')), JSON.stringify(await snack(p)));
eq('limit: price unchanged', await price(p), '750');
// toggle off
await tap(p, seat(p, 3)); await settle(p);
eq('toggle: seat 3 free again', await state(p, 3), 'free');
eq('toggle: caption 4 места', await caption(p), '4 места');
// occupied
await tap(p, seat(p, 9)); await settle(p);
eq('occupied: stays occupied', await state(p, 9), 'occupied');
eq('occupied: price unchanged', await price(p), '600');
ok('occupied: aria-disabled', (await seat(p, 9).getAttribute('aria-disabled')) === 'true');
eq('a11y: label has the price, the state is aria-pressed', await seat(p, 5).getAttribute('aria-label'), 'Место 5, 150 сом');
eq('a11y: occupied label', await seat(p, 9).getAttribute('aria-label'), 'Место 9, занято');
eq('a11y: aria-pressed', await seat(p, 5).getAttribute('aria-pressed'), 'true');
// keyboard (after the click window of the last pointer tap: a click within 500 ms of a pointer-up on any seat is its echo)
await p.waitForTimeout(700);
await seat(p, 12).focus(); await p.keyboard.press('Enter'); await settle(p);
eq('keyboard: Enter selects', await state(p, 12), 'selected');
await p.keyboard.press('Space'); await settle(p);
eq('keyboard: Space toggles off', await state(p, 12), 'free');
// real touch tap
await seat(p, 1).tap(); await settle(p);
eq('touch tap selects', await state(p, 1), 'selected');
await p.close();

// ---- scheme data sanity
p = await open();
for (const [car, free, total] of [['standard', 46, 52], ['lux', 37, 51], ['vip', 12, 48]]) {
  const q = await open(`car=${car}`);
  const n = await q.evaluate(() => [...document.querySelectorAll('[data-seat]')].length);
  const f = await q.evaluate(() => [...document.querySelectorAll('[data-seat]')].filter((e) => e.getAttribute('data-state') === 'free').length);
  eq(`${car}: seats drawn`, n, total);
  eq(`${car}: free seats`, f, free);
  ok(`${car}: header`, await q.evaluate((s) => document.body.innerText.includes(s), `${free} из ${total}`));
  await q.close();
}
await p.close();

// ---- Люкс / VIP captions: only the count, no seat numbers
p = await open('car=lux&note=1');
await tap(p, seat(p, 6)); await tap(p, seat(p, 5)); await settle(p);
eq('lux: price', await price(p), '1 000');
eq('lux: caption is the count only', await caption(p), '2 места');
await p.close();
p = await open('car=vip');
await tap(p, seat(p, 22)); await tap(p, seat(p, 21)); await settle(p);
eq('vip: price', await price(p), '1 600');
eq('vip: caption is the count only', await caption(p), '2 места');
await p.close();

// ---- VIP-купе
p = await open('car=vipcoupe');
eq('coupe: title', await p.evaluate(() => document.body.innerText.includes('Выберите купе')), true);
eq('coupe: caption empty', await caption(p), 'Выберите купе');
ok('coupe: header 2 из 6', await p.evaluate(() => document.body.innerText.includes('2 из 6')));
await tap(p, coupe(p, 5)); await settle(p);
eq('coupe: price 1', await price(p), '6 000');
eq('coupe: caption 1', await caption(p), 'Купе 5 · до 6 человек');
await tap(p, coupe(p, 4)); await settle(p);
eq('coupe: price 2', await price(p), '12 000');
eq('coupe: caption 2', await caption(p), 'Купе 4 и 5 · до 12 человек');
await tap(p, coupe(p, 6)); await settle(p);
eq('coupe: occupied stays', await state(p, 6), 'occupied');
await p.close();
p = await open('car=vipcoupe');
await tap(p, coupe(p, 5)); await tap(p, coupe(p, 4)); await settle(p);
// only 2 free; a third cannot be chosen — occupied. Limit is tested on a standard car above; here check the constant message path via occupied nope
await p.close();

// ---- booking: success / taken / fail
p = await open('booking=success&ms=900');
await tap(p, seat(p, 5)); await tap(p, seat(p, 6)); await settle(p);
await p.evaluate(() => { window.__msgs = []; window.webkit = { messageHandlers: { mbank: { postMessage: (m) => window.__msgs.push(m) } } }; });
await p.getByRole('button', { name: 'Продолжить' }).click();
await p.waitForTimeout(100);
eq('booking: button loading', await p.evaluate(() => document.querySelector('button[aria-busy="true"]') !== null), true);
await seat(p, 7).click({ force: true }); await p.waitForTimeout(50);
eq('booking: seats locked', await state(p, 7), 'free');
await p.waitForTimeout(1500);
ok('booking success: snackbar', (await snack(p)).some((t) => t.includes('Места забронированы на 15 минут')), JSON.stringify(await snack(p)));
const msgs = await p.evaluate(() => window.__msgs);
ok('booking success: bridge cta checkout', msgs.some((m) => m.type === 'cta' && m.action === 'checkout'), JSON.stringify(msgs));
ok('booking success: haptic', msgs.some((m) => m.type === 'haptic' && m.style === 'success'));
eq('booking success: selection kept', await caption(p), '2 места');
await p.close();

p = await open('booking=taken&ms=300');
await tap(p, seat(p, 5)); await tap(p, seat(p, 14)); await settle(p);
await p.getByRole('button', { name: 'Продолжить' }).click();
await p.waitForTimeout(1100);
eq('taken: last seat occupied', await state(p, 14), 'occupied');
eq('taken: first seat kept', await state(p, 5), 'selected');
ok('taken: snackbar', (await snack(p)).some((t) => t.includes('Место 14 уже купили — выберите другое')), JSON.stringify(await snack(p)));
eq('taken: free count dropped', await p.evaluate(() => document.body.innerText.includes('45 из 52')), true);
eq('taken: caption', await caption(p), '1 место');
eq('taken: price', await price(p), '150');
await p.close();

p = await open('booking=fail&ms=300');
await tap(p, seat(p, 5)); await settle(p);
await p.getByRole('button', { name: 'Продолжить' }).click();
await p.waitForTimeout(1100);
ok('fail: snackbar', (await snack(p)).some((t) => t.includes('Не получилось забронировать место') && t.includes('Попробуйте ещё раз')), JSON.stringify(await snack(p)));
eq('fail: selection kept', await state(p, 5), 'selected');
ok('fail: button usable again', !(await buttonDisabled(p)));
await p.close();

// ---- no seats
p = await open('scenario=noseats');
ok('noseats: text', await p.evaluate(() => document.body.innerText.includes('В этом вагоне мест нет')));
ok('noseats: 0 из 52', await p.evaluate(() => document.body.innerText.includes('0 из 52')));
ok('noseats: button', await p.getByRole('button', { name: 'Выбрать другой вагон' }).count() === 1);
eq('noseats: all occupied', await p.evaluate(() => [...document.querySelectorAll('[data-seat]')].every((e) => e.getAttribute('data-state') === 'occupied')), true);
await p.getByRole('button', { name: 'Выбрать другой вагон' }).click();
await p.waitForTimeout(1000);
ok('noseats: switches to Люкс', await p.evaluate(() => document.body.innerText.includes('Вагон 10') && document.body.innerText.includes('37 из 51')));
await p.close();

// ---- loading
p = await open('scenario=loading');
eq('loading: no seat buttons', await p.evaluate(() => document.querySelectorAll('[data-seat]').length), 0);
ok('loading: skeleton group', await p.evaluate(() => document.querySelector('[role="status"][aria-busy="true"]') !== null));
eq('loading: price 0', await price(p), '0');
ok('loading: button disabled', await buttonDisabled(p));
ok('loading: header stays', await p.evaluate(() => document.body.innerText.includes('Вагон 3') && document.body.innerText.includes('Свободно')));
await p.close();
// loading when the car changes (via the debug panel)
p = await open('debug=1');
await p.evaluate(() => {});
await p.goto(`${base}?mode=seats&car=standard`);
await p.getByRole('button', { name: 'Debug' }).click();
await p.getByRole('radio', { name: 'Люкс' }).click();
await p.waitForTimeout(150);
eq('car change: skeleton shows', await p.evaluate(() => document.querySelectorAll('[data-seat]').length), 0);
await p.waitForTimeout(800);
ok('car change: scheme arrives', await p.evaluate(() => document.querySelectorAll('[data-seat]').length === 51));
await p.close();

// ---- scroll: sticky legend hairline, hint, footer clearance
p = await open('');
const hair = () => p.evaluate(() => { const l = [...document.querySelectorAll('div')].find((d) => d.textContent === 'СвободноЗанятоВыбрано' || (d.getAttribute('aria-label') === 'Обозначения')); return +getComputedStyle(l, '::after').opacity; });
// the hint (Figma «Подсказка» 1140:70360) is sticky: 80 under the legend's bottom edge, visible all the way, it never fades
const hint = () => p.evaluate(() => {
  const h = document.querySelector('[data-hint]').getBoundingClientRect();
  const l = document.querySelector('[aria-label="Обозначения"]').getBoundingClientRect();
  const s = document.querySelector('[data-car]').getBoundingClientRect();
  return { opacity: +getComputedStyle(document.querySelector('[data-hint]')).opacity, gap: Math.round(h.top - l.bottom), top: Math.round(h.top), bottom: h.bottom, schemeBottom: s.bottom };
});
eq('scroll: hairline hidden at top', await hair(), 0);
let hn = await hint();
eq('scroll: hint visible at top', hn.opacity, 1);
eq('scroll: hint 80 under the legend at top', hn.gap, 80);
await p.evaluate(() => document.querySelector('[data-scroller]').scrollTo(0, 500));
await p.waitForTimeout(450);
eq('scroll: hairline shown when stuck', await hair(), 1);
hn = await hint();
eq('scroll: hint still visible when scrolled (sticky, no fade)', hn.opacity, 1);
eq('scroll: hint stays 80 under the stuck legend', hn.gap, 80);
const pinnedTop = hn.top;
await p.evaluate(() => document.querySelector('[data-scroller]').scrollTo(0, 700));
await p.waitForTimeout(300);
eq('scroll: hint does not move while the scheme scrolls under it', (await hint()).top, pinnedTop);
const legendTop = await p.evaluate(() => document.querySelector('[aria-label="Обозначения"]').getBoundingClientRect().top);
eq('scroll: legend sticks under the appbar', Math.round(legendTop), 64);
await p.evaluate(() => document.querySelector('[data-scroller]').scrollTo(0, 99999));
await p.waitForTimeout(400);
hn = await hint();
ok('scroll: at the end the hint stays within the scheme (the rail ends with it)', hn.bottom <= hn.schemeBottom + 0.5, JSON.stringify(hn));
await p.evaluate(() => document.querySelector('[data-scroller]').scrollTo(0, 0));
await p.waitForTimeout(350);
hn = await hint();
eq('scroll: back at the top the hint is 80 under the legend again', hn.gap, 80);
eq('scroll: hairline gone at top', await hair(), 0);
await p.evaluate(() => document.querySelector('[data-scroller]').scrollTo(0, 99999));
await p.waitForTimeout(400);
const clear = await p.evaluate(() => {
  const f = document.querySelector('[data-floating-price]').closest('[data-visible]').getBoundingClientRect().top;
  const last = document.querySelector('[data-seat="28"]').getBoundingClientRect().bottom;
  const wc = [...document.querySelectorAll('[role="img"][aria-label="Туалет"]')].pop().getBoundingClientRect().bottom;
  const sc = document.querySelector('[class*="scheme"][data-car]').getBoundingClientRect().bottom;
  return { f, last, wc, sc };
});
ok('footer clears the last seat row', clear.last <= clear.f - 8, JSON.stringify(clear));
ok('footer clears the WC and the scheme end', clear.wc <= clear.f && clear.sc <= clear.f - 8, JSON.stringify(clear));
await p.close();

// ---- a pan over the scheme does not toggle seats
p = await open('');
const box = await seat(p, 3).boundingBox();
await p.mouse.move(box.x + 20, box.y + 20);
await p.mouse.down();
await p.mouse.move(box.x + 20, box.y + 70, { steps: 6 });
await p.mouse.up();
await settle(p);
eq('pan (mouse): seat not toggled', await state(p, 3), 'free');
await p.mouse.move(box.x + 20, box.y + 20);
await p.mouse.down();
await p.mouse.move(box.x + 24, box.y + 22, { steps: 2 });
await p.mouse.up();
await settle(p);
eq('small jitter still a tap', await state(p, 3), 'selected');
await p.mouse.click(box.x + 20, box.y + 20);
await settle(p);
// touch pan through CDP: the page scrolls, nothing toggles
const cdp = await ctx.newCDPSession(p);
const sy0 = await p.evaluate(() => document.querySelector('[data-scroller]').scrollTop);
const b7 = await seat(p, 7).boundingBox();
const x = b7.x + 20;
let y = b7.y + 20;
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
for (let i = 0; i < 10; i++) { y -= 12; await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] }); await p.waitForTimeout(16); }
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await p.waitForTimeout(400);
const sy1 = await p.evaluate(() => document.querySelector('[data-scroller]').scrollTop);
ok('pan (touch): page scrolled', sy1 > sy0 + 20, `${sy0} -> ${sy1}`);
eq('pan (touch): seat 7 not toggled', await state(p, 7), 'free');
await p.close();

// ---- Bottom Sheet
p = await open('');
await p.getByRole('button', { name: /Невозвратный билет/ }).click();
await p.waitForTimeout(600);
const dlg = p.getByRole('dialog');
ok('sheet: opens', await dlg.count() === 1);
const sheetText = await dlg.innerText();
for (const t of ['Невозвратные билеты', 'нельзя вернуть или обменять', 'деньги не вернутся', 'Зато дешевле — 150 ⃀ за место', 'за 48 часов до отправления', 'Так установил перевозчик КТЖ', 'Понятно']) ok(`sheet: text «${t}»`, sheetText.includes(t), sheetText);
await p.getByRole('button', { name: 'Понятно' }).click();
await p.waitForTimeout(700);
ok('sheet: closes', await p.getByRole('dialog').count() === 0);
await p.close();
p = await open('note=0');
eq('note off: no note', await p.getByRole('button', { name: /Невозвратный билет/ }).count(), 0);
await p.close();
p = await open('car=lux');
eq('lux: no note', await p.getByRole('button', { name: /Невозвратный билет/ }).count(), 0);
await p.close();

// ---- reduced motion: no transform feedback
const rctx = await b.newContext({ viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
p = await rctx.newPage();
p.on('pageerror', (e) => errors.push(String(e)));
await p.goto(`${base}?mode=seats&debug=0`);
await p.waitForTimeout(500);
await tap(p, seat(p, 5));
await p.waitForTimeout(100);
const anims = await p.evaluate(() => document.querySelector('[data-seat="5"]').getAnimations({ subtree: true }).filter((a) => a.effect?.getKeyframes?.().some((k) => k.transform)).length);
eq('reduced motion: no pop animation', anims, 0);
eq('reduced motion: selection still works', await state(p, 5), 'selected');
await rctx.close();

// ---- screen-reader names / selected colours
p = await open('');
await tap(p, seat(p, 5)); await settle(p);
const colours = await p.evaluate(() => { const g = (n) => getComputedStyle(document.querySelector(`[data-seat="${n}"] svg`)).color; return { free: g(1), occ: g(9), sel: g(5) }; });
ok('chair colours differ by state', colours.free !== colours.sel && colours.free !== colours.occ && colours.occ !== colours.sel, JSON.stringify(colours));
eq('selected chair is control/bg/accent', colours.sel, 'rgb(39, 135, 251)');
eq('free chair is bg/sunken-strong', colours.free, 'rgb(232, 232, 237)');
eq('occupied chair is control/bg/disabled', colours.occ, 'rgb(245, 245, 247)');
await p.close();

// =====================================================================================================
// Regression checks of the fix round (QA reports: docs/train-seats/qa/ux-report.md, mobile-report.md)
// =====================================================================================================
const dbg = async (p, name) => {
  await p.getByRole('button', { name: 'Debug' }).click();
  await p.getByRole('radio', { name, exact: true }).click();
  await p.keyboard.press('Escape');
};
const selectedCount = (p) => p.evaluate(() => document.querySelectorAll('[data-seat][data-state="selected"],[data-coupe][data-state="selected"]').length);
const activeToasts = (p, t) => p.evaluate((t) => [...document.querySelectorAll('[data-snackbar-host] li')].filter((l) => !l.hasAttribute('data-removed') && l.textContent.includes(t)).length, t);
const stub = (p) => p.addInitScript(() => { window.__msgs = []; window.webkit = { messageHandlers: { mbank: { postMessage: (m) => window.__msgs.push(m) } } }; });
const bridge = (p) => p.evaluate(() => window.__msgs);

// 1. a tap that only stops a scroll does not select (the scroller scrolled within 120 ms before the tap)
p = await open('car=vipcoupe');
{
  const c5 = await coupe(p, 5).boundingBox();
  // a user scroll (a wheel notch): wait for the scroll event itself (it comes a frame later), then tap at once
  const scrolled = p.evaluate(() => new Promise((r) => document.querySelector('[data-scroller]').addEventListener('scroll', r, { once: true })));
  await p.mouse.wheel(0, 3);
  await scrolled;
  await p.mouse.click(c5.x + 100, c5.y + 60);
  await settle(p);
  eq('stop-fling: a tap right after a scroll does not select', await state(p, 5), 'free');
  await p.waitForTimeout(250);
  await p.mouse.click(c5.x + 100, c5.y + 60);
  await settle(p);
  eq('stop-fling: the next tap selects', await state(p, 5), 'selected');
  // real momentum through CDP touch: no momentum tap may change the selection
  const cdp2 = await ctx.newCDPSession(p);
  let changed = 0, moving = 0;
  for (let i = 0; i < 4; i++) {
    await p.evaluate(() => document.querySelector('[data-scroller]').scrollTop = 0);
    await p.waitForTimeout(250);
    const before = await selectedCount(p);
    await cdp2.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 600 }] });
    for (let k = 1; k <= 12; k++) { await cdp2.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y: 600 - k * 14 }] }); await p.waitForTimeout(16); }
    await cdp2.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(60);
    const a = await p.evaluate(() => document.querySelector('[data-scroller]').scrollTop);
    await p.waitForTimeout(30);
    const a2 = await p.evaluate(() => document.querySelector('[data-scroller]').scrollTop);
    const mom = a2 - a > 2;
    await cdp2.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 450 }] });
    await p.waitForTimeout(35);
    await cdp2.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(300);
    if (mom) { moving++; if ((await selectedCount(p)) !== before) changed++; }
  }
  ok('stop-fling: real momentum taps seen', moving >= 1, `momentum taps: ${moving}`);
  eq('stop-fling: no momentum tap changed the selection', changed, 0);
}
await p.close();

// 2. keyboard focus: a focused seat is never behind the footer or under the sticky appbar + legend
p = await open('car=standard');
{
  let bad = [];
  for (let i = 0; i < 70; i++) {
    await p.keyboard.press('Tab');
    await p.waitForTimeout(30);
    const r = await p.evaluate(() => {
      const a = document.activeElement;
      if (!a?.matches?.('[data-seat],[data-coupe]')) return null;
      const b = a.getBoundingClientRect();
      const f = document.querySelector('[data-floating-price]').closest('[data-visible]').getBoundingClientRect().top;
      const l = document.querySelector('[aria-label="Обозначения"]').getBoundingClientRect().bottom;
      return { n: a.getAttribute('data-seat'), bottom: b.bottom, top: b.top, f, l };
    });
    if (r && (r.bottom > r.f + 0.5 || r.top < r.l - 0.5)) bad.push(JSON.stringify(r));
  }
  eq('focus: no seat behind the footer or under the legend', bad.length, 0);
  if (bad.length) console.log(bad.slice(0, 3).join('\n'));
}
await p.close();

// 3. narrow phones: nothing clipped, no horizontal overflow
for (const w of [360, 375]) {
  const nctx = await b.newContext({ viewport: { width: w, height: 800 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  for (const car of ['standard', 'vipcoupe']) {
    const np = await nctx.newPage();
    np.on('pageerror', (e) => errors.push(String(e)));
    await np.goto(`${base}?mode=seats&debug=0&car=${car}`);
    await np.evaluate(() => document.fonts.ready);
    await np.waitForTimeout(500);
    await np.locator(car === 'vipcoupe' ? '[data-coupe="5"]' : '[data-seat="5"]').click({ force: true });
    await np.waitForTimeout(500);
    const m = await np.evaluate((w) => {
      const sc = document.querySelector('[data-scroller]');
      const clipped = [];
      document.querySelectorAll('section[aria-label="Вагон"] p, [data-floating-price] *, button').forEach((e) => {
        const r = e.getBoundingClientRect();
        if (!r.width) return;
        if (r.right > w + 0.5 || r.left < -0.5) clipped.push(`${e.textContent.slice(0, 20)} ${Math.round(r.left)}..${Math.round(r.right)}`);
        if (e.matches('p') && e.scrollWidth > e.clientWidth + 1) clipped.push(`${e.textContent.slice(0, 20)} scrollW ${e.scrollWidth}>${e.clientWidth}`);
      });
      const btn = [...document.querySelectorAll('button')].find((x) => x.textContent === 'Продолжить').getBoundingClientRect();
      const price = document.querySelector('[data-floating-price]').getBoundingClientRect();
      return { doc: document.documentElement.scrollWidth, sc: sc.scrollWidth, clip: sc.clientWidth, clipped, btnRight: btn.right, btnW: btn.width, overlap: price.right > btn.left + 0.5 };
    }, w);
    eq(`${w}px ${car}: no horizontal overflow (document)`, m.doc, w);
    ok(`${w}px ${car}: no horizontal overflow (scroller)`, m.sc <= m.clip, JSON.stringify(m));
    eq(`${w}px ${car}: nothing clipped`, m.clipped.length, 0);
    ok(`${w}px ${car}: footer button inside, not overlapped`, m.btnRight <= w - 15 && !m.overlap && m.btnW >= 118, JSON.stringify(m));
    await np.close();
  }
  await nctx.close();
}
p = await open('car=standard');
{
  const w393 = await p.evaluate(() => [...document.querySelectorAll('button')].find((x) => x.textContent === 'Продолжить').getBoundingClientRect().width);
  eq('393px: the button keeps 148', Math.round(w393), 148);
}
await p.close();

// 4. a pending booking is dropped when the car or the scenario changes (no late snackbar, no bridge message)
for (const booking of ['success', 'taken']) {
  for (const how of ['car', 'scenario']) {
    p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e)));
    await stub(p);
    await p.goto(`${base}?mode=seats&car=lux&booking=${booking}&ms=700`);
    await p.waitForTimeout(500);
    await tap(p, seat(p, 5)); await tap(p, seat(p, 6)); await settle(p);
    await p.getByRole('button', { name: 'Продолжить' }).click();
    await p.waitForTimeout(100);
    if (how === 'car') await dbg(p, 'VIP'); else { await p.getByRole('button', { name: 'Debug' }).click(); await p.getByRole('radio', { name: /Нет мест/ }).click(); await p.keyboard.press('Escape'); }
    await p.waitForTimeout(1200);
    eq(`stale booking (${booking}, ${how}): no snackbar`, (await snack(p)).filter((t) => /забронир|купили/.test(t)).length, 0);
    eq(`stale booking (${booking}, ${how}): no checkout message`, (await bridge(p)).filter((m) => m.type === 'cta').length, 0);
    eq(`stale booking (${booking}, ${how}): button not busy`, await p.evaluate(() => document.querySelector('button[aria-busy="true"]') !== null), false);
    await p.close();
  }
}

// 5. rapid car switches: every switch shows the whole skeleton (~600 ms)
p = await open('debug=1');
await p.goto(`${base}?mode=seats&car=standard`);
await p.waitForTimeout(500);
await dbg(p, 'Люкс');
await p.waitForTimeout(350);
await dbg(p, 'VIP');
const t0 = Date.now();
await p.waitForTimeout(150);
const dl = () => p.evaluate(() => document.querySelectorAll('[data-seat]').length);
eq('skeleton: still shown 150 ms into the second switch', await dl(), 0);
await p.waitForTimeout(200); // ~350 ms after the second switch (the first switch's timer would have ended at ~250), well before 600
eq('skeleton: still shown 350 ms after the second switch', await dl(), 0);
await p.waitForTimeout(600);
eq('skeleton: scheme arrives after ~600 ms', await dl(), 48);
await p.close();

// 6. the note is hidden in the loading and no-seats states
for (const q of ['scenario=loading', 'scenario=noseats']) {
  p = await open(`car=standard&${q}`);
  eq(`note hidden: ${q}`, await p.getByRole('button', { name: /Невозвратный билет/ }).count(), 0);
  await p.close();
}

// 7. snackbars are not stacked: one limit toast, one fail toast
p = await open('car=standard');
await tap(p, seat(p, 5)); await tap(p, seat(p, 6)); await tap(p, seat(p, 7)); await tap(p, seat(p, 8)); await tap(p, seat(p, 3));
for (let i = 0; i < 4; i++) { await seat(p, 4).click({ force: true }); await p.waitForTimeout(350); }
eq('dedupe: one limit toast visible', await activeToasts(p, 'Можно выбрать не больше 5 мест'), 1);
await p.close();
p = await open('booking=fail&ms=150');
await tap(p, seat(p, 5)); await settle(p);
for (let i = 0; i < 3; i++) { await p.getByRole('button', { name: 'Продолжить' }).click(); await p.waitForTimeout(500); }
eq('dedupe: one fail toast visible', await activeToasts(p, 'Не получилось забронировать место'), 1);
await p.close();

// 8. success: seats stay selected and locked, «Продолжить» only re-sends the checkout; a seat tap unlocks
p = await ctx.newPage();
p.on('pageerror', (e) => errors.push(String(e)));
await stub(p);
await p.goto(`${base}?mode=seats&debug=0&booking=success&ms=500`);
await p.waitForTimeout(500);
await tap(p, seat(p, 5)); await tap(p, seat(p, 6)); await settle(p);
await p.getByRole('button', { name: 'Продолжить' }).click();
await p.waitForTimeout(1100);
eq('success: one checkout message', (await bridge(p)).filter((m) => m.type === 'cta').length, 1);
eq('success: seats stay selected', await selectedCount(p), 2);
ok('success: button stays enabled', !(await buttonDisabled(p)));
await p.getByRole('button', { name: 'Продолжить' }).click();
await p.waitForTimeout(500);
eq('success: pressing again re-sends the checkout only', (await bridge(p)).filter((m) => m.type === 'cta').length, 2);
eq('success: no second booking (not busy)', await p.evaluate(() => document.querySelector('button[aria-busy="true"]') !== null), false);
eq('success: still one success toast', await activeToasts(p, 'Места забронированы'), 1);
await tap(p, seat(p, 7)); await settle(p);
eq('success: a seat tap unlocks and selects', await state(p, 7), 'selected');
await p.getByRole('button', { name: 'Продолжить' }).click();
await p.waitForTimeout(60); // the booking takes 500 ms; look while it is in flight
eq('success: after unlock «Продолжить» books again', await p.evaluate(() => document.querySelector('button[aria-busy="true"]') !== null), true);
await p.close();

// 9. no stale pop after a car switch: the seat that was selected before does not animate when the scheme comes back
p = await ctx.newPage();
await p.addInitScript(() => { window.__an = 0; const o = Element.prototype.animate; Element.prototype.animate = function (k, opt) { if (this.closest?.('[data-seat],[data-coupe]')) window.__an++; return o.call(this, k, opt); }; });
await p.goto(`${base}?mode=seats&car=standard`);
await p.waitForTimeout(500);
await tap(p, seat(p, 5)); await settle(p);
await p.evaluate(() => (window.__an = 0));
await dbg(p, 'VIP'); await p.waitForTimeout(900);
await dbg(p, 'Стандарт'); await p.waitForTimeout(900);
eq('no stale pop: no seat animation after the switches', await p.evaluate(() => window.__an), 0);
eq('no stale pop: seat 5 is free', await state(p, 5), 'free');
await p.close();

// 10. «taken» that sells out the car: a different message and the no-seats bar; «другой вагон» is never the same car
p = await open('car=vipcoupe&booking=taken&ms=200');
await tap(p, coupe(p, 5)); await tap(p, coupe(p, 4)); await settle(p);
await p.getByRole('button', { name: 'Продолжить' }).click();
await p.waitForTimeout(900);
ok('taken (not last): «выберите другое»', (await snack(p)).some((t) => t.includes('Купе 4 уже купили — выберите другое')), JSON.stringify(await snack(p)));
await p.getByRole('button', { name: 'Продолжить' }).click();
await p.waitForTimeout(900);
ok('taken (sold out): «свободных купе больше нет»', (await snack(p)).some((t) => t.includes('Купе 5 уже купили — свободных купе больше нет')), JSON.stringify(await snack(p)));
ok('taken (sold out): no-seats bar', await p.evaluate(() => document.body.innerText.includes('В этом вагоне мест нет')));
await p.getByRole('button', { name: 'Выбрать другой вагон' }).click();
await p.waitForTimeout(1000);
ok('other car: VIP-купе is sold out, goes to Стандарт', await p.evaluate(() => document.body.innerText.includes('Вагон 3') && document.body.innerText.includes('Выберите места')));
await p.close();
p = await open('scenario=noseats&car=lux');
await p.getByRole('button', { name: 'Выбрать другой вагон' }).click();
await p.waitForTimeout(1000);
ok('other car: Люкс → VIP, not Люкс', await p.evaluate(() => document.body.innerText.includes('Вагон 12') && document.body.innerText.includes('12 из 48')));
await p.close();

// 11. debug panel: a custom ms shows as an option; an outside tap only closes the panel
p = await open();
await p.goto(`${base}?mode=seats&ms=1500`);
await p.waitForTimeout(500);
await p.getByRole('button', { name: 'Debug' }).click();
eq('debug: ms=1500 is a checked radio', await p.getByRole('radio', { name: '1,5 с' }).getAttribute('aria-checked'), 'true');
const s7 = await seat(p, 7).boundingBox();
await p.touchscreen.tap(s7.x + 20, s7.y + 20);
await p.waitForTimeout(500);
eq('debug: the outside tap closed the panel', await p.getByRole('dialog', { name: 'Debug' }).count(), 0);
eq('debug: the outside tap did not select the seat', await state(p, 7), 'free');
await p.close();

// 12. a11y labels (price in the label, the state is aria-pressed)
p = await open('car=vipcoupe');
eq('a11y: coupe label', await coupe(p, 4).getAttribute('aria-label'), 'Купе 4, 6 000 сом');
eq('a11y: occupied coupe label', await coupe(p, 6).getAttribute('aria-label'), 'Купе 6, занято');
await p.close();

// 13. bridge: the status bar goes dark on mount; root rules against zoom / selection; white above the appbar
p = await ctx.newPage();
await stub(p);
await p.goto(`${base}?mode=seats&debug=0`);
await p.waitForTimeout(500);
ok('statusBar dark on mount', (await bridge(p)).some((m) => m.type === 'statusBar' && m.style === 'dark'), JSON.stringify(await bridge(p)));
const root = await p.evaluate(() => { const r = document.querySelector('[data-scroller]').parentElement; const c = getComputedStyle(r); return { ta: c.touchAction, us: c.userSelect, wu: c.webkitUserSelect, tc: c.webkitTouchCallout, html: getComputedStyle(document.documentElement).backgroundColor }; });
eq('root: touch-action manipulation', root.ta, 'manipulation');
eq('root: user-select none', root.us, 'none');
// (-webkit-touch-callout has no computed value in Chromium; it is set next to the others in the module CSS)
eq('root: html background is the appbar white', root.html, 'rgb(255, 255, 255)');
await p.close();

// 14. press feedback: touch dips after ~50 ms, mouse at once, occupied and locked seats never dip, a booking tap shakes
p = await open('car=standard&booking=success&ms=1500');
const press = (sel, type) => p.evaluate(([sel, type]) => new Promise((res) => {
  const el = document.querySelector(sel); const r = el.getBoundingClientRect();
  const init = { bubbles: true, pointerId: 9, pointerType: type, clientX: r.x + 20, clientY: r.y + 20, button: 0, isPrimary: true };
  el.dispatchEvent(new PointerEvent('pointerdown', init));
  let now = false;
  setTimeout(() => { now = el.hasAttribute('data-pressed'); }, 20); // React commits the state a tick later
  setTimeout(() => { const later = el.hasAttribute('data-pressed'); el.dispatchEvent(new PointerEvent('pointerup', init)); res({ now, later }); }, 120);
}), [sel, type]);
let r1 = await press('[data-seat="7"]', 'touch');
ok('press: touch is not pressed at once, is after the delay', !r1.now && r1.later, JSON.stringify(r1));
await p.waitForTimeout(700);
r1 = await press('[data-seat="8"]', 'mouse');
ok('press: mouse dips at once', r1.now && r1.later, JSON.stringify(r1));
await p.waitForTimeout(700);
r1 = await press('[data-seat="9"]', 'mouse');
ok('press: an occupied seat never dips', !r1.now && !r1.later, JSON.stringify(r1));
await p.waitForTimeout(500);
await tap(p, seat(p, 5)); await settle(p);
await p.getByRole('button', { name: 'Продолжить' }).click();
await p.waitForTimeout(200);
r1 = await press('[data-seat="12"]', 'mouse');
ok('press: a seat during booking does not dip', !r1.now && !r1.later, JSON.stringify(r1));
await p.waitForTimeout(100);
await seat(p, 12).dispatchEvent('pointerdown', { pointerType: 'mouse', button: 0, pointerId: 11, isPrimary: true });
await seat(p, 12).dispatchEvent('pointerup', { pointerType: 'mouse', button: 0, pointerId: 11, isPrimary: true });
await p.waitForTimeout(60);
ok('booking: a tap on a seat shakes (nope), no selection', (await p.evaluate(() => document.querySelector('[data-seat="12"] > span').getAnimations().length)) > 0 && (await state(p, 12)) === 'free');
await p.close();

// 15. the pointer sequence during which the scroller scrolled is not a tap
p = await open('car=standard');
{
  const b3 = await seat(p, 3).boundingBox();
  await p.mouse.move(b3.x + 20, b3.y + 20);
  await p.mouse.down();
  const sc2 = p.evaluate(() => new Promise((r) => document.querySelector('[data-scroller]').addEventListener('scroll', r, { once: true })));
  await p.mouse.wheel(0, 2);
  await sc2;
  await p.waitForTimeout(40);
  await p.mouse.up();
  await settle(p);
  eq('scrolled during the touch: not a tap', await state(p, 3), 'free');
}
await p.close();

// 16. the sheet re-opens when the note is tapped while the sheet is leaving
p = await open('car=standard');
{
  const nb = await p.getByRole('button', { name: /Невозвратный билет/ }).boundingBox();
  await p.touchscreen.tap(nb.x + nb.width / 2, nb.y + nb.height / 2);
  await p.waitForTimeout(800);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(120);
  await p.touchscreen.tap(nb.x + nb.width / 2, nb.y + nb.height / 2);
  await p.waitForTimeout(1000);
  eq('sheet: a tap on the note during the exit re-opens it', await p.getByRole('dialog').count(), 1);
}
await p.close();

// =====================================================================================================
// Round 3
// =====================================================================================================
const footerH = (p) => p.evaluate(() => document.querySelector('[data-floating-price]').closest('[data-visible]').offsetHeight);

// R2-1: the footer keeps one height across states on every width, and a layout-driven scroll never blocks a tap
for (const w of [360, 375, 393]) {
  const wctx = await b.newContext({ viewport: { width: w, height: 852 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  for (const [car, picks] of [['standard', [5, 6, 7, 8, 3]], ['lux', [6, 5, 14, 13, 18]], ['vip', [24, 23, 22, 21, 20]], ['vipcoupe', [5, 4]]]) {
    const wp = await wctx.newPage();
    wp.on('pageerror', (e) => errors.push(String(e)));
    await wp.goto(`${base}?mode=seats&debug=0&car=${car}`);
    await wp.evaluate(() => document.fonts.ready);
    await wp.waitForTimeout(500);
    const hs = new Set([Math.round(await footerH(wp))]);
    for (const n of picks) {
      await wp.locator(car === 'vipcoupe' ? `[data-coupe="${n}"]` : `[data-seat="${n}"]`).click({ force: true });
      await wp.waitForTimeout(450);
      hs.add(Math.round(await footerH(wp)));
    }
    eq(`footer height is constant (${w}px, ${car}): ${[...hs].join(',')}`, hs.size, 1);
    await wp.close();
  }
  // rapid taps at the very end of the scroll: all five register, the page does not move under the finger
  for (const car of ['standard', 'lux']) {
    const wp = await wctx.newPage();
    await wp.goto(`${base}?mode=seats&debug=0&car=${car}`);
    await wp.waitForTimeout(500);
    await wp.evaluate(() => { const s = document.querySelector('[data-scroller]'); s.scrollTop = s.scrollHeight; });
    await wp.waitForTimeout(500);
    const pts = await wp.evaluate(() => [...document.querySelectorAll('[data-seat]')].filter((e) => { const r = e.getBoundingClientRect(); return e.dataset.state === 'free' && r.top > 150 && r.bottom < 740; }).slice(0, 5).map((e) => { const r = e.getBoundingClientRect(); return [e.dataset.seat, r.x + r.width / 2, r.y + r.height / 2]; }));
    const top0 = await wp.evaluate(() => document.querySelector('[data-scroller]').scrollTop);
    for (const q of pts) { await wp.touchscreen.tap(q[1], q[2]); await wp.waitForTimeout(60); }
    await wp.waitForTimeout(500);
    eq(`rapid taps at the end of the scroll (${w}px, ${car}): 5 of 5`, await selectedCount(wp), 5);
    eq(`rapid taps at the end of the scroll (${w}px, ${car}): the page did not move`, await wp.evaluate(() => Math.round(document.querySelector('[data-scroller]').scrollTop)), Math.round(top0));
    await wp.close();
  }
  await wctx.close();
}
// a scroll that is not the user's (scrollBy from code, a clamp) does not make the next tap «stop a fling»
p = await open('car=standard');
{
  const b3 = await seat(p, 3).boundingBox();
  await p.evaluate(() => new Promise((r) => { const sc = document.querySelector('[data-scroller]'); sc.addEventListener('scroll', r, { once: true }); sc.scrollBy(0, 3); }));
  await p.mouse.click(b3.x + 20, b3.y + 17);
  await settle(p);
  eq('layout-driven scroll: the tap right after it selects', await state(p, 3), 'selected');
}
await p.close();

// R2-2: the snackbars of a car leave with it
for (const how of ['car', 'scenario']) {
  p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e)));
  await p.goto(`${base}?mode=seats&car=lux&booking=taken&ms=200`);
  await p.waitForTimeout(500);
  await tap(p, seat(p, 5)); await settle(p);
  await p.getByRole('button', { name: 'Продолжить' }).click();
  await p.waitForTimeout(700);
  eq(`toast before the ${how} change`, await activeToasts(p, 'Место 5 уже купили'), 1);
  if (how === 'car') await dbg(p, 'VIP'); else { await p.getByRole('button', { name: 'Debug' }).click(); await p.getByRole('radio', { name: /Нет мест/ }).click(); await p.keyboard.press('Escape'); }
  await p.waitForTimeout(900);
  eq(`toast is gone after the ${how} change`, await activeToasts(p, 'Место 5 уже купили'), 0);
  await p.close();
}

// R2-3: tap spam on a refused seat gives one steady toast: the same DOM node, never re-entered
p = await open('car=standard');
await tap(p, seat(p, 5)); await tap(p, seat(p, 6)); await tap(p, seat(p, 7)); await tap(p, seat(p, 8)); await tap(p, seat(p, 3));
await p.evaluate(() => { window.__li = new Set(); new MutationObserver(() => document.querySelectorAll('[data-snackbar-host] li').forEach((l) => window.__li.add(l))).observe(document.body, { childList: true, subtree: true }); });
for (let i = 0; i < 20; i++) { await seat(p, 4).click({ force: true }); await p.waitForTimeout(60); }
await p.waitForTimeout(300);
eq('snack spam: exactly one toast element was created', await p.evaluate(() => window.__li.size), 1);
eq('snack spam: one toast visible', await activeToasts(p, 'Можно выбрать не больше 5 мест'), 1);
await p.close();

// =====================================================================================================
// Animation plans 001 / 002 (plans/*.md)
// =====================================================================================================
// 001: the cues run on a linear timeline with their own easing per keyframe
p = await open('car=standard');
{
  const cueInfo = (n) => p.evaluate((n) => {
    const a = document.querySelector(`[data-seat="${n}"] > span`).getAnimations()[0];
    if (!a) return null;
    const kf = a.effect.getKeyframes();
    return { easing: a.effect.getTiming().easing, duration: a.effect.getTiming().duration, kfEasings: kf.map((k) => k.easing), offsets: kf.map((k) => k.offset) };
  }, n);
  await seat(p, 5).click({ force: true });
  const pop = await cueInfo(5);
  ok('pop: animation is running', !!pop);
  eq('pop: timeline easing is linear', pop?.easing, 'linear');
  eq('pop: 200 ms', pop?.duration, 200);
  ok('pop: each segment has its own easing (not linear)', pop && pop.kfEasings.slice(0, -1).every((e) => e.startsWith('cubic-bezier')), JSON.stringify(pop));
  ok('pop: grow and settle use different curves', pop && pop.kfEasings[0] !== pop.kfEasings[1], JSON.stringify(pop));
  await settle(p);
  await seat(p, 9).click({ force: true });
  const nope = await cueInfo(9);
  ok('nope: animation is running', !!nope);
  eq('nope: timeline easing is linear', nope?.easing, 'linear');
  eq('nope: 240 ms', nope?.duration, 240);
  ok('nope: every segment has the in-out easing', nope && nope.kfEasings.slice(0, -1).every((e) => e === nope.kfEasings[0] && e.startsWith('cubic-bezier')), JSON.stringify(nope));
  eq('nope: four swings, evenly spaced (first and last offsets are implicit)', JSON.stringify(nope?.offsets), JSON.stringify([null, 0.2, 0.4, 0.6, 0.8, null]));
}
await p.close();

// 002: the scheme fades in only after a skeleton, and nothing shifts vertically when loading ends on Стандарт with the note on
p = await open('car=standard');
await p.goto(`${base}?mode=seats&car=standard`);
await p.waitForTimeout(600);
{
  const schemeRoot = () => p.evaluate(() => { const e = document.querySelector('[data-car]'); return e ? { top: Math.round(e.getBoundingClientRect().top * 10) / 10, cls: e.className, loading: e.getAttribute('role') === 'status' } : null; });
  const noteTop = () => p.evaluate(() => Math.round(document.querySelector('button[data-note]').getBoundingClientRect().top * 10) / 10);
  const first = await schemeRoot();
  ok('first paint: no fade class on the scheme', first && !/schemeIn/.test(first.cls), JSON.stringify(first));
  const note0 = await noteTop();
  await p.getByRole('button', { name: 'Debug' }).click();
  await p.getByRole('radio', { name: /Загрузка схемы/ }).click();
  await p.waitForTimeout(150);
  const sk = await schemeRoot();
  ok('loading: the skeleton is shown', sk && sk.loading, JSON.stringify(sk));
  eq('loading: the note keeps its slot (same top)', await noteTop(), note0);
  ok('loading: the note is hidden and inert', await p.evaluate(() => { const w = document.querySelector('button[data-note]').parentElement; return getComputedStyle(w).visibility === 'hidden' && w.hasAttribute('inert'); }));
  await p.getByRole('radio', { name: /Обычный/ }).click();
  await p.waitForSelector('[data-seat="5"]');
  const after = await schemeRoot();
  ok('arrival: the scheme has the fade class', after && /schemeIn/.test(after.cls), JSON.stringify(after));
  eq('arrival: the scheme did not move (skeleton top = scheme top)', after.top, sk.top);
  await p.waitForTimeout(400);
  eq('arrival: the note is back in the same place', await noteTop(), note0);
  ok('arrival: the note is visible again', await p.evaluate(() => getComputedStyle(document.querySelector('button[data-note]').parentElement).visibility === 'visible'));
  await p.keyboard.press('Escape');
  await tap(p, seat(p, 5)); await settle(p);
  ok('a seat tap does not re-fade the scheme', !/schemeIn/.test((await schemeRoot()).cls));
}
await p.close();

// =====================================================================================================
// Fix round: retargeted click, momentum window, hint rail, footer button
// =====================================================================================================
// 1. the click of a fling-stop may be delivered to ANOTHER seat: no seat may take it for a keyboard click
p = await open('car=standard');
{
  const userScroll = async () => {
    const scrolled = p.evaluate(() => new Promise((r) => document.querySelector('[data-scroller]').addEventListener('scroll', r, { once: true })));
    await p.mouse.wheel(0, 3);
    await scrolled;
  };
  await userScroll();
  // pointerdown + pointerup on seat 5 (a fling-stop: ignored), the browser's click lands on seat 6, 30 ms later
  await p.evaluate(() => {
    const a = document.querySelector('[data-seat="5"]'); const r = a.getBoundingClientRect();
    const init = { bubbles: true, pointerId: 21, pointerType: 'touch', clientX: r.x + 20, clientY: r.y + 20, button: 0, isPrimary: true };
    a.dispatchEvent(new PointerEvent('pointerdown', init));
    a.dispatchEvent(new PointerEvent('pointerup', init));
    setTimeout(() => document.querySelector('[data-seat="6"]').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })), 30);
  });
  await p.waitForTimeout(300);
  eq('retargeted click: the seat the pointer hit did not toggle', await state(p, 5), 'free');
  eq('retargeted click: the seat the click landed on did not toggle', await state(p, 6), 'free');
  await p.waitForTimeout(700);
  // a lone click (no pointer events at all: keyboard, VoiceOver) still toggles
  await p.evaluate(() => document.querySelector('[data-seat="7"]').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 })));
  await settle(p);
  eq('lone click (no pointer events) still toggles', await state(p, 7), 'selected');
  await p.evaluate(() => document.querySelector('[data-seat="8"]').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })));
  await settle(p);
  eq('lone click with detail 1 (VoiceOver) still toggles', await state(p, 8), 'selected');
}
await p.close();

// 2. the momentum window closes after 250 ms of scroll quiet: a scroll from code 400 ms after a flick does not block a tap
p = await open('car=standard');
{
  const touch = (type) => p.evaluate((type) => document.querySelector('[data-scroller]').dispatchEvent(new TouchEvent(type, { bubbles: true })), type);
  const progScroll = () => p.evaluate(() => new Promise((r) => { const sc = document.querySelector('[data-scroller]'); sc.addEventListener('scroll', r, { once: true }); sc.scrollBy(0, 2); }));
  // a flick: a scroll while the finger is down, then the finger lifts
  await touch('touchstart');
  await progScroll();
  await touch('touchend');
  // control: a scroll right after the lift is still momentum, the tap that follows only stops it
  await progScroll();
  let b3 = await seat(p, 3).boundingBox();
  await p.mouse.click(b3.x + 20, b3.y + 20);
  await settle(p);
  eq('momentum: a scroll right after a flick still guards the tap', await state(p, 3), 'free');
  await p.waitForTimeout(800);
  // after 250+ ms of quiet the window is closed: a layout-driven scroll 400 ms later is not the user's
  await touch('touchstart');
  await progScroll();
  await touch('touchend');
  await p.waitForTimeout(450);
  await progScroll();
  b3 = await seat(p, 3).boundingBox();
  await p.mouse.click(b3.x + 20, b3.y + 20);
  await settle(p);
  eq('momentum: a scroll 450 ms after a flick (window closed) does not block the tap', await state(p, 3), 'selected');
}
await p.close();

// 3. the hint rail: beside the scheme at 360 / 375, at the Figma place at 393, hidden below 360
for (const w of [320, 360, 375, 393]) {
  const hctx = await b.newContext({ viewport: { width: w, height: 852 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const hp = await hctx.newPage();
  hp.on('pageerror', (e) => errors.push(String(e)));
  await hp.goto(`${base}?mode=seats&debug=0&car=standard&note=0`);
  await hp.waitForTimeout(600);
  const m = await hp.evaluate(() => {
    const h = [...document.querySelectorAll('div')].find((d) => d.textContent === 'Двигайте схему, чтобы увидеть весь вагон');
    const text = h.querySelector('span').getBoundingClientRect();
    const sc = document.querySelector('[data-car]').getBoundingClientRect();
    const hr = h.getBoundingClientRect();
    return { display: getComputedStyle(h).display, text: { l: text.left, r: text.right }, scheme: { l: sc.left, r: sc.right }, centre: hr.left + hr.width / 2 };
  });
  if (w < 360) eq(`hint rail hidden at ${w}`, m.display, 'none');
  else if (w < 393) ok(`hint text does not touch the scheme at ${w}: gap ${(m.text.l - m.scheme.r).toFixed(1)}`, m.text.l - m.scheme.r >= 6 && m.text.r <= w, JSON.stringify(m));
  // Figma «Подсказка» 1140:70360: x 347–393 at 393 → centre 370
  else ok(`hint rail centre at 393 is x 370 ± 2 (${m.centre.toFixed(1)})`, Math.abs(m.centre - 370) <= 2, JSON.stringify(m));
  await hctx.close();
}

// 4. the DS keeps the button's width next to a caption: 148, 16 from the right edge, in both captions, at every width
for (const w of [360, 375, 393, 430]) {
  const fctx = await b.newContext({ viewport: { width: w, height: 852 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const fp = await fctx.newPage();
  fp.on('pageerror', (e) => errors.push(String(e)));
  await fp.goto(`${base}?mode=seats&debug=0&car=standard`);
  await fp.waitForTimeout(600);
  const geom = () => fp.evaluate(() => { const bt = [...document.querySelectorAll('button')].find((x) => x.textContent === 'Продолжить').getBoundingClientRect(); return { w: Math.round(bt.width * 10) / 10, right: Math.round(bt.right * 10) / 10 }; });
  const g0 = await geom();
  const h0 = Math.round(await footerH(fp));
  await fp.locator('[data-seat="5"]').click({ force: true });
  await fp.waitForTimeout(500);
  const g1 = await geom();
  const h1 = Math.round(await footerH(fp));
  ok(`footer button is 148 wide (±0.5), empty caption (${w}px): ${g0.w}`, Math.abs(g0.w - 148) <= 0.5);
  ok(`footer button is 148 wide (±0.5), «1 место» (${w}px): ${g1.w}`, Math.abs(g1.w - 148) <= 0.5);
  eq(`footer button is 16 from the right edge (${w}px)`, [g0.right, g1.right].join(','), [w - 16, w - 16].join(','));
  eq(`footer height unchanged by the first selection (${w}px)`, h1, h0);
  await fctx.close();
}

eq('no console errors', errors.length, 0);
if (errors.length) console.log(errors.join('\n'));
console.log(`\n${pass} passed, ${fail} failed`);
await b.close();
process.exit(fail ? 1 : 0);
