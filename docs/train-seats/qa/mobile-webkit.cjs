// WebKit mobile QA: node docs/train-seats/qa/mobile-webkit.cjs  (cwd = webview-search-loading)
const { webkit } = require('playwright-core');
const out = {};
(async () => {
  const b = await webkit.launch();
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => m.type()==='error' && errs.push(m.text()));
  await p.addInitScript(() => {
    window.__log = []; window.__bridge = [];
    window.webkit = { messageHandlers: { mbank: { postMessage: m => window.__bridge.push([performance.now(), JSON.stringify(m)]) } } };
    for (const t of ['pointerdown','pointerup','pointercancel','click','touchstart'])
      document.addEventListener(t, e => window.__log.push([t, Math.round(performance.now()*10)/10, e.target.closest?.('[data-seat]')?.dataset.seat||'']), true);
    window.__long = []; try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__long.push(Math.round(e.duration)))).observe({entryTypes:['longtask']}); } catch {}
  });
  await p.goto('http://localhost:5186/?mode=seats&debug=0'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(800);
  const seat = n => p.locator(`[data-seat="${n}"]`);
  const st = n => p.evaluate(n => document.querySelector(`[data-seat="${n}"]`).dataset.state, n);

  // 1. press feedback timing: tap via touchscreen, compare pointerdown/click and data-pressed
  await p.evaluate(() => { window.__press = []; new MutationObserver(ms => ms.forEach(m => window.__press.push([performance.now(), m.target.dataset.seat, m.target.hasAttribute('data-pressed')]))).observe(document.querySelector('[data-seat="5"]'), {attributes:true, attributeFilter:['data-pressed']}); });
  const bb = await seat(5).boundingBox();
  await p.touchscreen.tap(bb.x+20, bb.y+20); await p.waitForTimeout(400);
  out.tap5 = { state: await st(5), log: await p.evaluate(() => window.__log), press: await p.evaluate(() => window.__press), bridge: await p.evaluate(() => window.__bridge) };

  // 2. computed styles
  out.css = await p.evaluate(() => { const s = document.querySelector('[data-seat="6"]'); const c = getComputedStyle(s); const sc = document.querySelector('[data-scroller]');
    return { touchAction: c.touchAction, callout: c.webkitTouchCallout, userSelect: c.webkitUserSelect, tapHL: c.webkitTapHighlightColor, bodySelect: getComputedStyle(document.body).webkitUserSelect, bodyCallout: getComputedStyle(document.body).webkitTouchCallout, bodyTouch: getComputedStyle(document.body).touchAction,
      vh: innerHeight, scrollerH: sc.clientHeight, scrollH: sc.scrollHeight, viewport: document.querySelector('meta[name=viewport]').content,
      footerH: document.querySelector('[class*=footer]')?.offsetHeight, legendTop: document.querySelector('[role=list]').getBoundingClientRect().top, barBottom: document.querySelector('[class*=bar]').getBoundingClientRect().bottom }; });

  // 3. synthetic pan over seats: real touch events dispatched in page
  // Touch constructor does not exist in desktop WebKit: pan = pointer events (what the page listens to)
  const pan = async (x, y, dy, steps = 12, dt = 16, cancel = false) => p.evaluate(async ([x, y, dy, steps, dt, cancel]) => {
    const el = document.elementFromPoint(x, y);
    const mk = (type, yy) => new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: yy, bubbles: true, cancelable: true });
    el.dispatchEvent(mk('pointerdown', y));
    for (let i = 1; i <= steps; i++) { await new Promise(r => setTimeout(r, dt)); el.dispatchEvent(mk('pointermove', y + dy * i / steps)); }
    el.dispatchEvent(mk(cancel ? 'pointercancel' : 'pointerup', y + dy));
  }, [x, y, dy, steps, dt, cancel]);

  // 4. frame timing during programmatic fling-like scroll + taps
  const frames = async (fn) => { await p.evaluate(() => { window.__d = []; let l = performance.now(); const f = t => { window.__d.push(t - l); l = t; window.__raf = requestAnimationFrame(f); }; window.__raf = requestAnimationFrame(f); }); await fn(); const d = await p.evaluate(() => { cancelAnimationFrame(window.__raf); return window.__d; }); d.sort((a,b)=>a-b); return { n: d.length, p50: +d[d.length>>1]?.toFixed(1), p95: +d[Math.floor(d.length*.95)]?.toFixed(1), max: +d[d.length-1]?.toFixed(1), over20: d.filter(x=>x>20).length }; };
  out.scrollFrames = await frames(async () => { await p.evaluate(async () => { const sc = document.querySelector('[data-scroller]'); for (let i = 0; i < 90; i++) { sc.scrollTop += 12; await new Promise(r => requestAnimationFrame(r)); } }); });
  await p.evaluate(() => document.querySelector('[data-scroller]').scrollTop = 0); await p.waitForTimeout(300);
  out.hintAfterScroll = await p.evaluate(() => getComputedStyle(document.querySelector('[class*=hint]')).opacity);
  out.stuckAfterScroll = await p.evaluate(() => getComputedStyle(document.querySelector('[class*=legend]'), '::after').opacity);

  // 5. rapid taps same seat + render counts (via React commit proxy: count mutations of data-state/aria on all seats)
  await p.evaluate(() => document.querySelector('[data-scroller]').scrollTop = 300); await p.waitForTimeout(200);
  const b7 = await seat(7).boundingBox();
  out.rapidTaps = await frames(async () => { for (let i = 0; i < 6; i++) { await p.touchscreen.tap(b7.x+20, b7.y+20); await p.waitForTimeout(40); } await p.waitForTimeout(300); });
  out.state7AfterEven = await st(7);

  // 6. mutation count on all seats when one is tapped (re-render proxy)
  const b9 = await seat(11).boundingBox();
  const mut = await p.evaluate(() => { window.__m = 0; window.__mo = new MutationObserver(ms => window.__m += ms.length); window.__mo.observe(document.querySelector('[data-scroller]'), { subtree: true, attributes: true, childList: true, characterData: true }); return 0; });
  await p.touchscreen.tap(b9.x+20, b9.y+20); await p.waitForTimeout(500);
  out.mutationsPerTap = await p.evaluate(() => { const n = window.__m; window.__mo.disconnect(); return n; });

  // 7. pan starting on seat, then touchend: must not toggle
  const b13 = await seat(13).boundingBox();
  const before = await st(13);
  await pan(b13.x+20, b13.y+20, -120);
  await p.waitForTimeout(400);
  out.panToggled = before !== await st(13);
  out.panLog = (await p.evaluate(() => window.__log)).slice(-8);

  // 8. cue re-fire on remount: select 20, switch car via debug panel? use URL flow instead: check stale cue
  out.errors = errs; out.long = await p.evaluate(() => window.__long);
  await p.screenshot({ path: 'docs/train-seats/qa/shots/webkit-seats.png' });
  console.log(JSON.stringify(out, null, 1));
  await b.close();
})();
