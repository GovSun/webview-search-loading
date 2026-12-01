const { webkit } = require('playwright-core');
(async () => {
  const b = await webkit.launch(); const R = {};
  const mk = (extra = {}) => b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, ...extra });
  const open = async (ctx, q) => { const p = await ctx.newPage(); await p.goto('http://localhost:5186/?mode=seats&debug=0&' + q); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(1200); return p; };
  const frames = async (p, fn) => { await p.evaluate(() => { window.__d = []; window.__t = []; let l = performance.now(); const f = t => { const d = t - l; window.__d.push(d); l = t; window.__raf = requestAnimationFrame(f); }; window.__raf = requestAnimationFrame(f); }); await fn(); const d = await p.evaluate(() => { cancelAnimationFrame(window.__raf); return window.__d; }); const s = [...d].sort((x, y) => x - y); return { n: d.length, p50: +s[s.length >> 1].toFixed(1), p95: +s[Math.floor(s.length * .95)].toFixed(1), max: +s[s.length - 1].toFixed(1), over20: s.filter(x => x > 20).length, big: d.map((x, i) => x > 30 ? [i, Math.round(x)] : null).filter(Boolean) }; };
  for (const rm of ['no-preference', 'reduce']) for (const car of ['lux', 'vip']) for (let run = 0; run < 3; run++) {
    const ctx = await mk({ reducedMotion: rm }); const p = await open(ctx, 'car=' + car);
    const free = await p.evaluate(() => [...document.querySelectorAll('[data-seat]')].filter(e => e.dataset.state === 'free').map(e => e.dataset.seat).slice(0, 5));
    await p.evaluate(n => document.querySelector(`[data-seat="${n}"]`).scrollIntoView({ block: 'center' }), free[0]); await p.waitForTimeout(500);
    // taps only on visible seats, no scrolling between: isolates pop+swap
    const vis = await p.evaluate(() => [...document.querySelectorAll('[data-seat]')].filter(e => { const r = e.getBoundingClientRect(); return e.dataset.state === 'free' && r.top > 140 && r.bottom < 700; }).map(e => e.dataset.seat).slice(0, 5));
    const f = await frames(p, async () => { for (const n of vis) { const bb = await p.locator(`[data-seat="${n}"]`).boundingBox(); await p.touchscreen.tap(bb.x + 22, bb.y + 22); await p.waitForTimeout(60); } await p.waitForTimeout(500); });
    (R[`${rm}/${car}`] ||= []).push(f); await ctx.close();
  }
  // momentum rows, user=false isolated (wait 3.3 s so the earlier momentum window has expired)
  const ctx = await mk(); const p = await open(ctx, '');
  await p.evaluate(() => document.querySelector('[data-seat="5"]').scrollIntoView({ block: 'start' })); await p.waitForTimeout(500);
  const st = n => p.evaluate(n => document.querySelector(`[data-seat="${n}"]`).dataset.state, n);
  R.momentum = [];
  for (const [after, user] of [[0, false], [40, false], [0, true], [40, true], [90, true], [140, true]]) {
    await p.waitForTimeout(3300);
    await p.evaluate(async ([after, user]) => { const sc = document.querySelector('[data-scroller]'); const ev = t => sc.dispatchEvent(new Event(t, { bubbles: true })); sc.scrollTop = 200; await new Promise(r => setTimeout(r, 30)); if (user) ev('touchstart'); for (let i = 0; i < 10; i++) { sc.scrollTop += 8; await new Promise(r => requestAnimationFrame(r)); } if (user) ev('touchend'); for (let i = 0; i < 15; i++) { sc.scrollTop += 2; await new Promise(r => requestAnimationFrame(r)); } window.__ls = performance.now(); window.__up = null; document.addEventListener('pointerup', () => window.__up = performance.now(), { once: true, capture: true }); await new Promise(r => setTimeout(r, after)); }, [after, user]);
    const n = await p.evaluate(() => [...document.querySelectorAll('[data-seat]')].filter(e => { const r = e.getBoundingClientRect(); return e.dataset.state === 'free' && r.top > 150 && r.bottom < 700; })[0].dataset.seat);
    const before = await st(n); const bb = await p.locator(`[data-seat="${n}"]`).boundingBox(); await p.touchscreen.tap(bb.x + 22, bb.y + 22); await p.waitForTimeout(250);
    const gap = await p.evaluate(() => Math.round(window.__up - window.__ls)); const after_ = await st(n);
    R.momentum.push({ userTouch: user, gapSinceLastScrollMs: gap, toggled: before !== after_ }); if (before !== after_) { await p.touchscreen.tap(bb.x + 22, bb.y + 22); }
  }
  // programmatic scroll 1 s after a user scroll (e.g. footer clamp) then a tap: blocked?
  await p.waitForTimeout(500);
  R.layoutScrollAfterUserScroll = await (async () => { await p.evaluate(async () => { const sc = document.querySelector('[data-scroller]'); const ev = t => sc.dispatchEvent(new Event(t, { bubbles: true })); sc.scrollTop = 300; ev('touchstart'); sc.scrollTop = 310; await new Promise(r => setTimeout(r, 40)); ev('touchend'); await new Promise(r => setTimeout(r, 700)); sc.scrollTop = 330; window.__ls = performance.now(); window.__up = null; document.addEventListener('pointerup', () => window.__up = performance.now(), { once: true, capture: true }); await new Promise(r => setTimeout(r, 20)); });
    const n = await p.evaluate(() => [...document.querySelectorAll('[data-seat]')].filter(e => { const r = e.getBoundingClientRect(); return e.dataset.state === 'free' && r.top > 150 && r.bottom < 700; })[0].dataset.seat); const before = await st(n); const bb = await p.locator(`[data-seat="${n}"]`).boundingBox(); await p.touchscreen.tap(bb.x + 22, bb.y + 22); await p.waitForTimeout(250); return { gap: await p.evaluate(() => Math.round(window.__up - window.__ls)), toggled: before !== await st(n) }; })();
  // fade after skeleton, reduced motion: sample the real scheme (has seats)
  await ctx.close();
  for (const rm of ['no-preference', 'reduce']) {
    const c = await mk({ reducedMotion: rm }); const q = await c.newPage(); await q.goto('http://localhost:5186/?mode=seats'); await q.evaluate(() => document.fonts.ready); await q.waitForTimeout(900);
    await q.getByRole('button', { name: 'Debug' }).evaluate(x => x.click()); await q.waitForTimeout(200);
    await q.evaluate(() => { window.__op = []; const t0 = performance.now(); const f = () => { const e = document.querySelector('[data-car]'); if (e && e.querySelector('[data-seat]')) window.__op.push([Math.round(performance.now() - t0), +(+getComputedStyle(e).opacity).toFixed(2)]); if (performance.now() - t0 < 1400) requestAnimationFrame(f); }; [...document.querySelectorAll('[role=radio]')].find(x => /Люкс/.test(x.textContent)).click(); requestAnimationFrame(f); });
    await q.waitForTimeout(1600); R['fade_' + rm] = (await q.evaluate(() => window.__op)).slice(0, 8); await c.close();
  }
  console.log(JSON.stringify(R)); await b.close();
})();
