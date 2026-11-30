// Round 2 exploratory: micro-interactions and timing. Usage: node t20.mjs [width] [engine]
import { launch, phone, open, QA, state, footerText, sleep, cdp, touch, pan } from './lib.mjs';
const W = +(process.argv[2] || 393), ENG = process.argv[3] || 'chromium';
const b = await launch(ENG);
const R = (name, v) => console.log(`[${W}/${ENG}] ${name}:`, typeof v === 'string' ? v : JSON.stringify(v));
const mk = async (q = '') => { const { ctx, page } = await phone(b, { viewport: { width: W, height: 852 } }); const c = ENG === 'chromium' ? await cdp(page) : null; await open(page, q); return { ctx, page, c }; };
const center = async (page, n, scrollTo) => { await page.evaluate(([n, y]) => { const sc = document.querySelector('[data-scroller]'); if (y != null) sc.scrollTop = y; const el = document.querySelector(`[data-seat="${n}"],[data-coupe="${n}"]`); const r = el.getBoundingClientRect(); if (y == null && (r.top < 130 || r.bottom > innerHeight - 140)) sc.scrollTop += r.top - 350; }, [n, scrollTo ?? null]); await sleep(150); const bb = await page.locator(`[data-seat="${n}"],[data-coupe="${n}"]`).first().boundingBox(); return [bb.x + bb.width / 2, bb.y + bb.height / 2]; };
const sel = async (page) => (await state(page)).selected;
const aria = (page, n) => page.evaluate((n) => { const e = document.querySelector(`[data-seat="${n}"]`); return [e.dataset.state, e.getAttribute('aria-pressed')].join('/'); }, n);

// 1. rapid taps on the same seat
{
  const { page } = await mk('&car=standard'); const [x, y] = await center(page, 7);
  const res = [];
  for (const n of [2, 3, 4, 5, 8, 9, 10]) { let k = 0; for (let i = 0; i < n; i++) { await page.touchscreen.tap(x, y); k++; if (i % 2) await sleep(40); } await sleep(350); res.push(`${n} taps -> ${await aria(page, 7)} expect ${n % 2 ? 'selected/true' : 'free/false'}; footer ${(await footerText(page)).text.split(' | ').slice(-2, -1)}`); }
  R('1 rapid taps same seat (no/short gaps)', res);
  R('1 transform stuck after rapid taps', await page.evaluate(() => { const e = document.querySelector('[data-seat="7"]'); return [getComputedStyle(e).transform, getComputedStyle(e.firstElementChild).transform, e.getAnimations({ subtree: true }).length]; }));
  // rapid taps on 5 different seats then 6th
  await page.evaluate(() => document.querySelector('[data-scroller]').scrollTop = 0); await sleep(200);
  const pts = []; for (const n of [1, 2, 3, 4, 5, 6]) pts.push(await center(page, n, 0));
  for (const p of pts) { await page.touchscreen.tap(p[0], p[1]); }
  await sleep(500); R('1b six seats tapped back-to-back (no gap), selected', await sel(page));
}
// 2. tap and hold
if (ENG === 'chromium') {
  const { page, c } = await mk('&car=standard'); const [x, y] = await center(page, 7);
  await page.evaluate(() => { window.__e = []; for (const t of ['contextmenu', 'selectstart', 'pointercancel']) document.addEventListener(t, (e) => window.__e.push(t)); });
  for (const hold of [300, 900, 2000]) {
    await touch(c, 'touchStart', x, y); await sleep(hold - 100);
    const mid = await page.evaluate(() => { const e = document.querySelector('[data-seat="7"]'); return [e.dataset.pressed, getComputedStyle(e).transform]; });
    await sleep(100); await touch(c, 'touchEnd'); await sleep(350);
    R(`2 hold ${hold}ms: pressed/transform during hold ${mid}; after release`, `${await aria(page, 7)}; events ${(await page.evaluate(() => window.__e.splice(0))).join(',') || 'none'}; selection text "${await page.evaluate(() => String(getSelection()))}"`);
  }
  // hold on occupied, hold then slide off seat and release
  const [ox, oy] = await center(page, 9);
  await touch(c, 'touchStart', ox, oy); await sleep(150); const pr = await page.evaluate(() => document.querySelector('[data-seat="9"]').dataset.pressed); await touch(c, 'touchEnd');
  R('2b occupied seat shows pressed look on hold?', String(pr));
  await touch(c, 'touchStart', x, y); await sleep(200); await touch(c, 'touchMove', x + 5, y + 5); await touch(c, 'touchMove', x + 40, y + 5); await sleep(50); await touch(c, 'touchEnd'); await sleep(300);
  R('2c press, slide 40px off, release -> state (should be unchanged from before)', await aria(page, 7));
}
// 3. tap during pop / shake
{
  const { page } = await mk('&car=standard'); const [x, y] = await center(page, 7);
  await page.touchscreen.tap(x, y); await sleep(70); await page.touchscreen.tap(x, y); await sleep(600);
  R('3 select then tap 70ms later (during pop) ->', `${await aria(page, 7)}; transforms ${JSON.stringify(await page.evaluate(() => { const e = document.querySelector('[data-seat="7"]'); return [getComputedStyle(e).transform, getComputedStyle(e.firstElementChild).transform]; }))}`);
  const [ox, oy] = await center(page, 9);
  for (let i = 0; i < 4; i++) { await page.touchscreen.tap(ox, oy); await sleep(90); }
  await sleep(500);
  R('3b 4 taps on occupied during shake: leftover transform', await page.evaluate(() => { const e = document.querySelector('[data-seat="9"]'); return [getComputedStyle(e).transform, getComputedStyle(e.firstElementChild).transform, e.getAnimations({ subtree: true }).length]; }));
}
// 4. tap during booking
{
  const { page } = await mk('&car=standard&booking=success&ms=1500');
  for (const n of [5, 6]) { const [x, y] = await center(page, n, 0); await page.touchscreen.tap(x, y); await sleep(200); }
  const btn = await page.getByRole('button', { name: /Продолжить/ }).boundingBox();
  await page.touchscreen.tap(btn.x + btn.width / 2, btn.y + btn.height / 2); await sleep(200);
  const [x, y] = await center(page, 7, 0); const [x5, y5] = await center(page, 5, 0);
  const pressedDuring = []; await page.touchscreen.tap(x, y); await page.touchscreen.tap(x5, y5); await sleep(100);
  R('4 taps on 7 and 5 during booking -> selected', await sel(page));
  const press = await page.evaluate(() => document.querySelectorAll('[data-pressed]').length); R('4 pressed look during booking', press);
  await page.touchscreen.tap(btn.x + btn.width / 2, btn.y + btn.height / 2); await page.touchscreen.tap(btn.x + btn.width / 2, btn.y + btn.height / 2);
  await sleep(1800);
  R('4 after success: snackbars', await page.evaluate(() => [...document.querySelectorAll('[class*=_snackbar_]')].map(e => e.textContent)));
  // after success: seats locked? tap seat -> unlock
  const [x8, y8] = await center(page, 8, 0); await page.touchscreen.tap(x8, y8); await sleep(400);
  R('4b after success tap seat 8 (should unlock, select) ->', await sel(page));
  const bt = await footerText(page); R('4b footer after unlock', bt.text);
}
// 4c. success then Continue again: no new booking
{
  const { ctx, page } = await phone(b, { viewport: { width: W, height: 852 } });
  await ctx.addInitScript(() => { window.__m = []; window.webkit = { messageHandlers: { mbank: { postMessage: (m) => window.__m.push(JSON.stringify(m)) } } }; });
  await open(page, '&car=standard&booking=success&ms=500');
  const [x, y] = await center(page, 5, 0); await page.touchscreen.tap(x, y); await sleep(200);
  const btn = await page.getByRole('button', { name: /Продолжить/ }).boundingBox(); const tb = () => page.touchscreen.tap(btn.x + btn.width / 2, btn.y + btn.height / 2);
  await tb(); await sleep(100); await tb(); await sleep(900);
  const m1 = (await page.evaluate(() => window.__m)).filter((m) => m.includes('cta')).length;
  await tb(); await sleep(150); const loading = await page.evaluate(() => [...document.querySelectorAll('button')].some((b) => b.getAttribute('aria-busy') === 'true'));
  await sleep(900);
  const m2 = (await page.evaluate(() => window.__m)).filter((m) => m.includes('cta')).length;
  R('4c double-tap Continue -> cta count', m1); R('4c Continue after success: busy spinner? / cta count / snackbars', `${loading} / ${m2} / ${await page.evaluate(() => [...document.querySelectorAll('[class*=_snackbar_]')].length)}`);
}
// 5. scroll starting on a seat: pressed flash + selection
if (ENG === 'chromium') {
  const { page, c } = await mk('&car=standard'); const [x, y] = await center(page, 7, 0);
  await page.evaluate(() => { window.__p = []; const o = new MutationObserver(() => window.__p.push(performance.now())); document.querySelectorAll('[data-seat]').forEach((e) => o.observe(e, { attributes: true, attributeFilter: ['data-pressed'] })); });
  await touch(c, 'touchStart', x, y); for (let k = 1; k <= 10; k++) { await touch(c, 'touchMove', x, y - k * 14); await sleep(8); } await touch(c, 'touchEnd'); await sleep(300);
  R('5 fast scroll starting on seat: pressed mutations / selected', `${await page.evaluate(() => window.__p.length)} / ${await sel(page)}`);
  await page.evaluate(() => { window.__p = []; document.querySelector('[data-scroller]').scrollTop = 0; }); await sleep(300);
  await touch(c, 'touchStart', x, y); for (let k = 1; k <= 10; k++) { await touch(c, 'touchMove', x, y - k * 4); await sleep(30); } await touch(c, 'touchEnd'); await sleep(300);
  R('5b slow drag 40px (~350ms) starting on seat: pressed mutations / selected', `${await page.evaluate(() => window.__p.length)} / ${await sel(page)}`);
}
// 6. flick then tap (several car types), plus a tap soon after the scroll really ended must work
if (ENG === 'chromium') {
  for (const car of ['standard', 'vip', 'vipcoupe']) {
    const { page, c } = await mk('&car=' + car); let bad = 0, mom = 0; const N = 5;
    for (let i = 0; i < N; i++) {
      await page.evaluate(() => document.querySelector('[data-scroller]').scrollTop = 0); await sleep(300);
      const before = (await sel(page)).length;
      await touch(c, 'touchStart', 200, 600); for (let k = 1; k <= 12; k++) { await touch(c, 'touchMove', 200, 600 - k * 14); await sleep(16); } await touch(c, 'touchEnd'); await sleep(60);
      const a = await page.evaluate(() => document.querySelector('[data-scroller]').scrollTop); await sleep(40); const a2 = await page.evaluate(() => document.querySelector('[data-scroller]').scrollTop); if (a2 - a > 2) mom++;
      await touch(c, 'touchStart', 200, 450); await sleep(35); await touch(c, 'touchEnd'); await sleep(500);
      if ((await sel(page)).length !== before) bad++;
    }
    R(`6 flick+tap ${car}: momentum ${mom}/${N}, toggled ${bad}/${N}`, '');
    // tap shortly after scroll settled
    await page.evaluate(() => document.querySelector('[data-scroller]').scrollTop = 0); await sleep(300);
    const bx = await page.locator('[data-seat],[data-coupe]').nth(car === 'vipcoupe' ? 5 : 2).boundingBox();
    const stepRes = [];
    for (const gap of [40, 100, 140, 200, 400]) {
      const sc = await page.evaluate(() => { const s = document.querySelector('[data-scroller]'); s.scrollTop = 200; return s.scrollTop; }); await sleep(gap);
      const t = await page.evaluate(() => { const e = [...document.querySelectorAll('[data-seat],[data-coupe]')].find((e) => { const r = e.getBoundingClientRect(); return r.top > 150 && r.bottom < 740 && e.dataset.state === 'free'; }); const r = e.getBoundingClientRect(); return [e.dataset.seat || e.dataset.coupe, r.x + r.width / 2, r.y + r.height / 2]; });
      const before = (await sel(page)).length; await page.touchscreen.tap(t[1], t[2]); await sleep(300); const after = (await sel(page)).length; stepRes.push(`${gap}ms after programmatic scroll: ${after !== before ? 'toggled' : 'IGNORED'}`);
      if (after !== before) { await page.touchscreen.tap(t[1], t[2]); await sleep(300); }
    }
    R(`6b ${car} taps after a scroll event`, stepRes);
  }
}
// 6c. rapid taps on different seats while at the end of scroll (footer/caption growth could emit scroll events)
{
  const { page } = await mk('&car=lux');
  await page.evaluate(() => { const s = document.querySelector('[data-scroller]'); s.scrollTop = s.scrollHeight; }); await sleep(400);
  const pts = await page.evaluate(() => [...document.querySelectorAll('[data-seat]')].filter((e) => { const r = e.getBoundingClientRect(); return e.dataset.state === 'free' && r.top > 150 && r.bottom < 740; }).slice(0, 5).map((e) => { const r = e.getBoundingClientRect(); return [e.dataset.seat, r.x + r.width / 2, r.y + r.height / 2]; }));
  for (const p of pts) { await page.touchscreen.tap(p[1], p[2]); await sleep(60); }
  await sleep(500); R('6c end-of-scroll, 5 taps 60ms apart on distinct seats: selected / scrollTop', `${await sel(page)} (want ${pts.map((p) => p[0])}) / ${(await state(page)).scrollTop}`);
  await page.screenshot({ path: `${QA}/shots/r2-${W}-${ENG}-end-5sel.png` });
}
// 7. car switching mid-animation
{
  const { page } = await mk('&car=standard');
  const tapEl = async (loc) => { const bb = await loc.boundingBox(); await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); };
  const [x, y] = await center(page, 7, 0); await page.touchscreen.tap(x, y); await sleep(60);
  await tapEl(page.getByText('Debug', { exact: true })); await sleep(150); const dbg = page.locator('[aria-label=Debug][role=dialog]');
  await tapEl(dbg.getByRole('radio', { name: 'Люкс', exact: true })); await sleep(100);
  await tapEl(dbg.getByRole('radio', { name: 'VIP', exact: true })); await sleep(80);
  await tapEl(dbg.getByRole('radio', { name: 'VIP-купе', exact: true })); await sleep(80);
  await tapEl(dbg.getByRole('radio', { name: 'Стандарт', exact: true })); await sleep(1200);
  R('7 Standard>Lux>VIP>Coupe>Standard within 400ms: header / seats / skeleton / selected', `${await page.evaluate(() => document.querySelector('section[aria-label=Вагон]').innerText.replace(/\n+/g, ' | '))} / ${(await state(page)).count} / ${await page.evaluate(() => document.querySelectorAll('[aria-label="Загружаем схему вагона"]').length)} / ${await sel(page)}`);
  // stale snackbar across car change
  await page.keyboard.press('Escape'); await sleep(200);
}
{
  const { page } = await mk('&car=lux&booking=taken&ms=300');
  const tapEl = async (loc) => { const bb = await loc.boundingBox(); await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); };
  const [x, y] = await center(page, 5, 0); await page.touchscreen.tap(x, y); await sleep(200);
  await tapEl(page.getByRole('button', { name: /Продолжить/ })); await sleep(600);
  const sn1 = await page.evaluate(() => [...document.querySelectorAll('[class*=_snackbar_]')].map((e) => e.textContent));
  await tapEl(page.getByText('Debug', { exact: true })); await sleep(150); await tapEl(page.locator('[aria-label=Debug][role=dialog]').getByRole('radio', { name: 'VIP', exact: true })); await sleep(900);
  R('7b snackbar before / after switching car', `${JSON.stringify(sn1)} / ${JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[class*=_snackbar_]')].map((e) => e.textContent)))}`);
}
// 8. sheet open/close spam
{
  const { page } = await mk('&car=standard'); const nb = await page.getByRole('button', { name: /Невозвратный/ }).boundingBox();
  const sheetState = () => page.evaluate(() => ({ dlg: !!document.querySelector('[role=dialog]:not([aria-label=Debug])'), bodyOv: getComputedStyle(document.body).overflow, htmlOv: getComputedStyle(document.documentElement).overflow, scOv: getComputedStyle(document.querySelector('[data-scroller]')).overflowY, inertOrHidden: [...document.querySelectorAll('[aria-hidden=true],[inert]')].filter((e) => e.contains(document.querySelector('[data-scroller]')) || e.matches('main,[data-scroller]')).length, active: document.activeElement?.getAttribute('aria-label') || document.activeElement?.tagName }));
  for (let i = 0; i < 12; i++) { await page.touchscreen.tap(nb.x + nb.width / 2, nb.y + nb.height / 2); await sleep(i % 3 === 0 ? 30 : 120); const ok = page.getByRole('button', { name: 'Понятно' }); if (await ok.count()) { const ob = await ok.boundingBox().catch(() => null); if (ob) await page.touchscreen.tap(ob.x + 30, ob.y + 20); } await sleep(i % 2 ? 60 : 200); }
  await sleep(1200); R('8 after 12 open/close cycles', await sheetState());
  const [x, y] = await center(page, 7, 0); await page.touchscreen.tap(x, y); await sleep(300);
  await page.evaluate(() => document.querySelector('[data-scroller]').scrollTop = 120); await sleep(200);
  R('8 seat tap + scroll still work after spam', `${await sel(page)} scrollTop ${(await state(page)).scrollTop}`);
  // open, backdrop tap spam, esc spam
  await page.touchscreen.tap(nb.x + nb.width / 2, nb.y + nb.height / 2).catch(() => {}); await sleep(100);
  for (let i = 0; i < 5; i++) { await page.touchscreen.tap(200, 100); await page.keyboard.press('Escape'); }
  await sleep(1000); R('8b backdrop+Esc spam', await sheetState());
}
// 9. snackbar spam
{
  const { page } = await mk('&car=standard');
  for (const n of [5, 6, 7, 8, 11]) { const [x, y] = await center(page, n, 0); await page.touchscreen.tap(x, y); await sleep(100); }
  const [x, y] = await center(page, 12, 0);
  for (let i = 0; i < 25; i++) { await page.touchscreen.tap(x, y); await sleep(60); }
  const vis = () => page.evaluate(() => [...document.querySelectorAll('[class*=_snackbar_]')].map((e) => [e.textContent.slice(0, 30), +getComputedStyle(e).opacity, Math.round(e.getBoundingClientRect().top)]));
  R('9 25 limit taps in ~1.5 s: snackbars (text,opacity,top)', await vis());
  await page.screenshot({ path: `${QA}/shots/r2-${W}-${ENG}-snack-spam.png` });
  await sleep(1700); R('9 +1.7s still there?', await vis()); 
  const t0 = Date.now(); while ((await vis()).length && Date.now() - t0 < 9000) await sleep(150);
  R('9 gone after ms from last tap batch', Date.now() - t0);
}
{
  const { page } = await mk('&car=standard&booking=fail&ms=200'); const [x, y] = await center(page, 5, 0); await page.touchscreen.tap(x, y); await sleep(200);
  const btn = await page.getByRole('button', { name: /Продолжить/ }).boundingBox();
  for (let i = 0; i < 6; i++) { await page.touchscreen.tap(btn.x + 30, btn.y + 20); await sleep(380); }
  R('9b six failed bookings: snackbars', await page.evaluate(() => [...document.querySelectorAll('[class*=_snackbar_]')].map((e) => [e.textContent.slice(0, 20), +getComputedStyle(e).opacity])));
}
// 10. footer wrap / sizes at this width
{
  const { page } = await mk('&car=vipcoupe');
  const out = [];
  for (const sel2 of [[], [5], [5, 4]]) { for (const n of sel2) { const [x, y] = await center(page, n); await page.touchscreen.tap(x, y); await sleep(200); } await sleep(300); const f = await footerText(page); out.push(`${sel2.length}: h=${f.rect.height} ${f.text.split(' | ').slice(-2, -1)}`); }
  R('10 vipcoupe footer height by selection', out);
  const lines = await page.evaluate(() => { const e = [...document.querySelectorAll('[data-caption] span')].pop(); const cs = getComputedStyle(e); return { font: cs.font.slice(0, 60), h: e.getBoundingClientRect().height, lh: cs.lineHeight }; }); R('10 caption font', lines);
  await page.screenshot({ path: `${QA}/shots/r2-${W}-${ENG}-coupe-2.png` });
  const w = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cols: [...document.querySelectorAll('[class*=colSmall],[class*=colBig],[class*=wagonTitle],[class*=wagonClass]')].map((e) => e.scrollWidth > e.clientWidth + 1) .some(Boolean) })); R('10 header overflow', w);
}
R('console', (await (async () => 'see below')()));
await b.close();
