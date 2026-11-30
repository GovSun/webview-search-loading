const { webkit } = require('playwright-core');
(async () => {
  const b = await webkit.launch();
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto('http://localhost:5186/?mode=seats&debug=0'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(900);
  const st = n => p.evaluate(n => document.querySelector(`[data-seat="${n}"]`).dataset.state, n);
  const tapAt = async n => { await p.evaluate(n => document.querySelector(`[data-seat="${n}"]`).scrollIntoView({ block: 'center' }), n); await p.waitForTimeout(400); const bb = await p.locator(`[data-seat="${n}"]`).boundingBox(); await p.touchscreen.tap(bb.x + 20, bb.y + 20); await p.waitForTimeout(350); };
  const o = {};
  o.initial = [await st(5), await st(14)];
  await tapAt(5); o.after5 = await st(5);
  await tapAt(14); o.after14 = await st(14);
  await tapAt(14); o.after14b = await st(14);
  // keyboard
  const key = async (k) => { await p.focus('[data-seat="14"]'); const a = await st(14); await p.keyboard.press(k); await p.waitForTimeout(200); return a + '->' + await st(14); };
  o.enter = await key('Enter'); o.space = await key('Space');
  o.synthClick = await p.evaluate(async () => { const e = document.querySelector('[data-seat="14"]'); const a = e.dataset.state; e.click(); await new Promise(r => setTimeout(r, 200)); return a + '->' + e.dataset.state; });
  // Enter 150 ms after a touch tap
  await p.evaluate(() => document.querySelector('[data-seat="14"]').scrollIntoView({ block: 'center' })); await p.waitForTimeout(400);
  let bb = await p.locator('[data-seat="14"]').boundingBox(); const a0 = await st(14);
  await p.touchscreen.tap(bb.x + 20, bb.y + 20); await p.waitForTimeout(100); o.afterTouch = a0 + '->' + await st(14);
  await p.evaluate(() => document.querySelector('[data-seat="14"]').click()); await p.waitForTimeout(150); o.clickRightAfterTouchTap = await st(14); // swallow already consumed by the real click => toggles
  // pan then click at 100ms and 700ms
  o.pan = await p.evaluate(async () => { const el = document.querySelector('[data-seat="14"]'); const r = el.getBoundingClientRect(); const mk = (t, dy = 0) => new PointerEvent(t, { pointerId: 5, pointerType: 'touch', isPrimary: true, clientX: r.left + 20, clientY: r.top + 20 + dy, bubbles: true, cancelable: true });
    const s0 = el.dataset.state; el.dispatchEvent(mk('pointerdown')); el.dispatchEvent(mk('pointermove', 30)); el.dispatchEvent(mk('pointerup', 30)); await new Promise(r => setTimeout(r, 100)); el.click(); await new Promise(r => setTimeout(r, 100)); const s1 = el.dataset.state; await new Promise(r => setTimeout(r, 600)); el.click(); await new Promise(r => setTimeout(r, 100)); return [s0, s1, el.dataset.state]; });
  // VoiceOver-like: pointerdown/up/click sequence then second activation 300 ms later (double activation)
  o.voSeq = await p.evaluate(async () => { const el = document.querySelector('[data-seat="14"]'); const r = el.getBoundingClientRect(); const mk = t => new PointerEvent(t, { pointerId: 8, pointerType: 'touch', isPrimary: true, clientX: r.left + 20, clientY: r.top + 20, bubbles: true, cancelable: true });
    const res = [el.dataset.state]; for (let i = 0; i < 2; i++) { el.dispatchEvent(mk('pointerdown')); el.dispatchEvent(mk('pointerup')); el.click(); await new Promise(r => setTimeout(r, 250)); res.push(el.dataset.state); } return res; });
  // fling guard on a free seat
  const fl = async wait => { await p.evaluate(() => { const sc = document.querySelector('[data-scroller]'); if (!window.__h) { window.__h = 1; sc.addEventListener('scroll', () => window.__ls = performance.now(), { passive: true }); window.__ev = []; for (const t of ['pointerup']) document.addEventListener(t, e => window.__ev.push(performance.now()), true); } sc.scrollTop = 120 + Math.random() * 20; }); await p.waitForTimeout(wait);
    const n = 20; const bb2 = await p.locator(`[data-seat="${n}"]`).boundingBox(); const was = await st(n); await p.evaluate(() => window.__ev = []); await p.touchscreen.tap(bb2.x + 20, bb2.y + 20); await p.waitForTimeout(300); const gap = await p.evaluate(() => Math.round(window.__ev[0] - window.__ls)); return { gap, was, now: await st(n) }; };
  o.fling = []; for (const w of [0, 50, 120, 250]) o.fling.push(await fl(w));
  o.errs = errs; console.log(JSON.stringify(o)); await b.close();
})();
