const { webkit } = require('playwright-core');
(async () => {
  const b = await webkit.launch(); const out = {};
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.addInitScript(() => {
    window.__br = []; window.webkit = { messageHandlers: { mbank: { postMessage: m => window.__br.push([Math.round(performance.now()), JSON.stringify(m)]) } } };
    window.__long = []; try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__long.push(Math.round(e.duration)))).observe({ entryTypes: ['longtask'] }); } catch {}
    window.__an = []; const o = Element.prototype.animate; Element.prototype.animate = function (k, op) { window.__an.push([Math.round(performance.now()), this.parentElement?.dataset?.seat || '', k.length]); return o.call(this, k, op); };
    window.__ev = []; for (const t of ['pointerdown', 'pointerup', 'click']) document.addEventListener(t, e => window.__ev.push([t, performance.now(), e.target.closest?.('[data-seat]')?.dataset.seat || '']), true);
  });
  await p.goto('http://localhost:5186/?mode=seats'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(900);
  const st = n => p.evaluate(n => document.querySelector(`[data-seat="${n}"]`).dataset.state, n);
  const box = n => p.locator(`[data-seat="${n}"]`).boundingBox();
  const tapAt = async n => { const bb = await box(n); await p.touchscreen.tap(bb.x + 20, bb.y + 20); };
  out.bridgeOnLoad = await p.evaluate(() => window.__br);
  out.htmlBg = await p.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  out.css = await p.evaluate(() => { const c = getComputedStyle(document.querySelector('[class*=screen]')); const w = document.querySelector('[class*=wagon]'); const cw = getComputedStyle(w); return { screen: [c.touchAction, c.webkitUserSelect, c.webkitTouchCallout], wagon: [cw.touchAction, cw.webkitUserSelect, cw.webkitTouchCallout] }; });

  // A. press latency, real tap
  await p.evaluate(() => { window.__pr = []; new MutationObserver(ms => ms.forEach(m => window.__pr.push([performance.now(), m.target.hasAttribute('data-pressed')]))).observe(document.querySelector('[data-seat="5"]'), { attributes: true, attributeFilter: ['data-pressed'] }); window.__ev = []; });
  await tapAt(5); await p.waitForTimeout(400);
  out.realTap = await p.evaluate(() => ({ ev: window.__ev.map(e => [e[0], Math.round(e[1])]), pr: window.__pr.map(e => [Math.round(e[0]), e[1]]), br: window.__br.slice(-1) }));
  // A2. held pointer taps (pointer events with hold times) to see when press shows
  const hold = (n, ms, type = 'touch') => p.evaluate(async ([n, ms, type]) => { const el = document.querySelector(`[data-seat="${n}"]`); const r = el.getBoundingClientRect(); const mk = t => new PointerEvent(t, { pointerId: 3, pointerType: type, isPrimary: true, clientX: r.left + 20, clientY: r.top + 20, bubbles: true, cancelable: true });
    const t0 = performance.now(); let shown = null; const mo = new MutationObserver(() => { if (el.hasAttribute('data-pressed') && shown === null) shown = performance.now() - t0; }); mo.observe(el, { attributes: true });
    el.dispatchEvent(mk('pointerdown')); await new Promise(r => setTimeout(r, ms)); const scaleAtUp = getComputedStyle(el).transform; el.dispatchEvent(mk('pointerup')); await new Promise(r => setTimeout(r, 20)); mo.disconnect(); return { shownAfter: shown && Math.round(shown), scaleAtUp }; }, [n, ms, type]);
  out.hold = {}; for (const ms of [30, 60, 100, 150]) { out.hold['touch' + ms] = await hold(20 + ms / 10 | 0, ms); await p.waitForTimeout(300); }
  out.hold.mouse100 = await hold(30, 100, 'mouse');
  // occupied never dips
  out.occupiedPress = await p.evaluate(async () => { const el = document.querySelector('[data-seat="9"]'); const r = el.getBoundingClientRect(); const mk = t => new PointerEvent(t, { pointerId: 4, pointerType: 'mouse', button: 0, isPrimary: true, clientX: r.left + 20, clientY: r.top + 20, bubbles: true }); el.dispatchEvent(mk('pointerdown')); await new Promise(r => setTimeout(r, 200)); const v = el.hasAttribute('data-pressed'); el.dispatchEvent(mk('pointerup')); return v; });

  // B. mutations per tap
  await p.evaluate(() => { window.__m = 0; window.__mo = new MutationObserver(ms => window.__m += ms.length); window.__mo.observe(document.querySelector('[data-scroller]'), { subtree: true, attributes: true, childList: true, characterData: true }); });
  await p.waitForTimeout(400); await p.evaluate(() => window.__m = 0); await tapAt(11); await p.waitForTimeout(500);
  out.mutationsPerTap = await p.evaluate(() => window.__m);

  // C. keyboard / synthetic click
  const act = async (label, fn) => { const before = await st(14); await fn(); await p.waitForTimeout(150); const after = await st(14); return `${before}->${after}`; };
  await p.evaluate(() => document.querySelector('[data-seat="14"]').scrollIntoView({ block: 'center' })); await p.waitForTimeout(500);
  out.kbd = {};
  out.kbd.enter = await act('enter', async () => { await p.focus('[data-seat="14"]'); await p.keyboard.press('Enter'); });
  out.kbd.space = await act('space', async () => { await p.keyboard.press('Space'); });
  out.kbd.syntheticClick = await act('click', async () => { await p.evaluate(() => document.querySelector('[data-seat="14"]').click()); });
  await p.waitForTimeout(100);
  // restore to free
  if ((await st(14)) !== 'free') await p.evaluate(() => document.querySelector('[data-seat="14"]').click());
  await p.waitForTimeout(600);
  // C2. click 200ms after a pointer tap (kbd right after touch) -> swallowed?  and 600ms
  const bb14 = await box(14);
  await p.touchscreen.tap(bb14.x + 20, bb14.y + 20); await p.waitForTimeout(500); // selected, its own click already consumed
  out.afterTap = await st(14);
  await p.evaluate(() => document.querySelector('[data-seat="14"]').click()); await p.waitForTimeout(150);
  out.clickAt500ish = await st(14); // expect free (toggled) since swallow was consumed by the real click
  // C3. pan ending on a seat then keyboard click within 500 ms
  const swallowTest = await p.evaluate(async () => { const el = document.querySelector('[data-seat="14"]'); const r = el.getBoundingClientRect(); const mk = (t, dy = 0) => new PointerEvent(t, { pointerId: 5, pointerType: 'touch', isPrimary: true, clientX: r.left + 20, clientY: r.top + 20 + dy, bubbles: true, cancelable: true });
    const s0 = el.dataset.state; el.dispatchEvent(mk('pointerdown')); el.dispatchEvent(mk('pointermove', 30)); el.dispatchEvent(mk('pointerup', 30)); await new Promise(r => setTimeout(r, 100)); el.click(); await new Promise(r => setTimeout(r, 100)); const s1 = el.dataset.state; await new Promise(r => setTimeout(r, 600)); el.click(); await new Promise(r => setTimeout(r, 100)); return [s0, s1, el.dataset.state]; });
  out.clickAfterPan = swallowTest; // [start, after click@100ms, after click@700ms]

  // E. fling guard: scroll, then tap at various delays after last scroll event
  const flingTap = async (wait) => { await p.evaluate(() => { const sc = document.querySelector('[data-scroller]'); sc.scrollTop = 150; window.__lastScroll = null; sc.addEventListener('scroll', () => window.__lastScroll = performance.now(), { passive: true }); sc.scrollTop = 160; }); await p.waitForTimeout(wait);
    const n = 15; await p.evaluate(n => document.querySelector(`[data-seat="${n}"]`).dataset.state, n); const bbx = await box(n); const was = await st(n); await p.evaluate(() => window.__ev = []); await p.touchscreen.tap(bbx.x + 20, bbx.y + 20); await p.waitForTimeout(300);
    const gap = await p.evaluate(() => { const up = window.__ev.find(e => e[0] === 'pointerup'); return up && window.__lastScroll ? Math.round(up[1] - window.__lastScroll) : null; }); const now = await st(n); return { gapMs: gap, was, now }; };
  out.fling = []; for (const w of [0, 60, 150, 300]) out.fling.push(await flingTap(w));
  // restore 15 state irrelevant

  // F. programmatic scroll during a touch (e.g. scroll anchoring): tap + scrollBy within hold
  out.scrollDuringTouch = await p.evaluate(async () => { const el = document.querySelector('[data-seat="16"]'); const r = el.getBoundingClientRect(); const mk = t => new PointerEvent(t, { pointerId: 6, pointerType: 'touch', isPrimary: true, clientX: r.left + 20, clientY: r.top + 20, bubbles: true, cancelable: true }); const s0 = el.dataset.state; await new Promise(r => setTimeout(r, 300)); el.dispatchEvent(mk('pointerdown')); await new Promise(r => setTimeout(r, 30)); document.querySelector('[data-scroller]').scrollTop += 1; await new Promise(r => setTimeout(r, 40)); el.dispatchEvent(mk('pointerup')); await new Promise(r => setTimeout(r, 100)); return [s0, el.dataset.state]; });

  // G. frames: scroll + taps
  const frames = async fn => { await p.evaluate(() => { window.__d = []; let l = performance.now(); const f = t => { window.__d.push(t - l); l = t; window.__raf = requestAnimationFrame(f); }; window.__raf = requestAnimationFrame(f); }); await fn(); const d = await p.evaluate(() => { cancelAnimationFrame(window.__raf); return window.__d; }); d.sort((a, b) => a - b); return { n: d.length, p50: +d[d.length >> 1].toFixed(1), p95: +d[Math.floor(d.length * .95)].toFixed(1), max: +d[d.length - 1].toFixed(1), over20: d.filter(x => x > 20).length }; };
  await p.evaluate(() => document.querySelector('[data-scroller]').scrollTop = 0); await p.waitForTimeout(400);
  out.scrollFrames = await frames(async () => { await p.evaluate(async () => { const sc = document.querySelector('[data-scroller]'); for (let i = 0; i < 90; i++) { sc.scrollTop += 12; await new Promise(r => requestAnimationFrame(r)); } }); });
  await p.waitForTimeout(400);
  const b7 = await box(31);
  out.tapFrames = await frames(async () => { for (let i = 0; i < 6; i++) { await p.touchscreen.tap(b7.x + 20, b7.y + 20); await p.waitForTimeout(90); } await p.waitForTimeout(300); });
  out.stuckAfterScroll = await p.evaluate(() => ({ op: getComputedStyle(document.querySelector('[class*=legend]'), '::after').opacity, hint: getComputedStyle(document.querySelector('[class*=hint]')).opacity }));
  out.footerH = await p.evaluate(() => document.querySelector('[class*=screen]').style.getPropertyValue('--footer-h') + ' / ' + document.querySelector('[class*=footer]').offsetHeight);

  // H. cue remount via debug panel
  await p.evaluate(() => document.querySelector('[data-scroller]').scrollTop = 0); await p.waitForTimeout(200);
  await tapAt(5).catch(() => {}); await p.waitForTimeout(300); await p.evaluate(() => (window.__an = []));
  await p.getByRole('button', { name: 'Debug' }).evaluate(b => b.click()); await p.waitForTimeout(200);
  await p.evaluate(() => [...document.querySelectorAll('[role=radio]')].find(b => /Люкс/.test(b.textContent)).click()); await p.waitForTimeout(1000);
  await p.evaluate(() => [...document.querySelectorAll('[role=radio]')].find(b => /Стандарт/.test(b.textContent)).click()); await p.waitForTimeout(1000);
  out.cueReplays = await p.evaluate(() => window.__an.filter(a => a[1]));
  out.long = await p.evaluate(() => window.__long); out.errors = errs;
  console.log(JSON.stringify(out, null, 1)); await b.close();
})();
