const { webkit } = require('playwright-core');
const W = [360, 375, 393, 430];
const SAFE = ':root{--safe-bottom:34px;--appbar-safe-top:59px}';
(async () => {
  const b = await webkit.launch(); const R = {};
  const mk = (w, extra = {}) => b.newContext({ viewport: { width: w, height: w === 360 ? 780 : w === 375 ? 812 : w === 393 ? 852 : 932 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, ...extra });
  const open = async (ctx, q, safe) => { const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(String(e))); p.on('console', m => m.type() === 'error' && p.errs.push(m.text()));
    await p.addInitScript(() => { window.__br = []; window.webkit = { messageHandlers: { mbank: { postMessage: m => window.__br.push(JSON.stringify(m)) } } }; window.__long = []; try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__long.push(Math.round(e.duration)))).observe({ entryTypes: ['longtask'] }); } catch {} });
    await p.goto('http://localhost:5186/?mode=seats&debug=0&' + q); await p.evaluate(() => document.fonts.ready); if (safe) await p.addStyleTag({ content: SAFE }); await p.waitForTimeout(1200); return p; };
  const st = (p, n) => p.evaluate(n => document.querySelector(`[data-seat="${n}"]`).dataset.state, n);
  const tapXY = async (p, x, y) => { await p.touchscreen.tap(x, y); await p.waitForTimeout(250); };

  // ---- 1. geometry per width
  R.geom = {};
  for (const w of W) {
    const ctx = await mk(w); const p = await open(ctx, '');
    R.geom[w] = await p.evaluate(() => {
      const r = e => { const x = e.getBoundingClientRect(); return { l: +x.left.toFixed(1), r: +x.right.toFixed(1), t: +x.top.toFixed(1), b: +x.bottom.toFixed(1), w: +x.width.toFixed(1), h: +x.height.toFixed(1) }; };
      const sc = document.querySelector('[data-scheme], [data-car]'); const scheme = document.querySelector('[data-car]');
      const hint = document.querySelector('[class*=hint]'); const ht = hint.querySelector('[class*=hintText]');
      const seats = [...document.querySelectorAll('[data-seat]')].map(e => ({ n: +e.dataset.seat, ...r(e) }));
      const s5 = seats.find(s => s.n === 5), s6 = seats.find(s => s.n === 6), s3 = seats.find(s => s.n === 3), s1 = seats.find(s => s.n === 1), s2 = seats.find(s => s.n === 2), s51 = seats.find(s => s.n === 51), s52 = seats.find(s => s.n === 52);
      const scroller = document.querySelector('[data-scroller]'); const wagon = document.querySelector('[class*=wagon]');
      return { scheme: r(scheme), seat: { w: s5.w, h: s5.h }, gapX: +(s6.l - s5.r).toFixed(1), gapY: +(s5.t - s3.b).toFixed(1), pairGap: +(s1.l - s51.r).toFixed(1),
        hint: r(hint), hintText: r(ht), hintVsSchemeRight: +(r(ht).l - r(scheme).r).toFixed(1), hintVsSeatsRight: +(r(ht).l - Math.max(...seats.map(s => s.r))).toFixed(1),
        hScroll: [scroller.scrollWidth, scroller.clientWidth], wagon: r(wagon), docH: document.documentElement.scrollWidth,
        footer: r(document.querySelector('[class*=footer]')) };
    });
    R.geom[w].errs = p.errs; await ctx.close();
  }

  // ---- 2. mis-taps between neighbours (393) + edge distance
  {
    const ctx = await mk(393); const p = await open(ctx, '');
    await p.evaluate(() => document.querySelector('[data-seat="5"]').scrollIntoView({ block: 'center' })); await p.waitForTimeout(500);
    const g = n => p.locator(`[data-seat="${n}"]`).boundingBox();
    const a = await g(5), c = await g(6), d = await g(7), up = await g(3);
    const res = {};
    // tap in the 12px gap centre between 5 and 6 : nothing should toggle
    await tapXY(p, (a.x + a.width + c.x) / 2, a.y + 22); res.gapCentre = [await st(p, 5), await st(p, 6)];
    // tap 1px inside the right edge of 5 and 1px inside the left edge of 6
    await tapXY(p, a.x + a.width - 1, a.y + 22); res.edge5 = [await st(p, 5), await st(p, 6)];
    await tapXY(p, a.x + a.width - 1, a.y + 22); // toggle back
    await tapXY(p, c.x + 1, c.y + 22); res.edge6 = [await st(p, 5), await st(p, 6)];
    await tapXY(p, c.x + 1, c.y + 22);
    // vertical gap centre
    await tapXY(p, a.x + 22, a.y - 4); res.gapY = [await st(p, 3), await st(p, 5)];
    // finger-size touch: a 7 mm finger (≈ 44pt) centred on the gap; which seat is nearer? report distances only
    res.nearestMiss = { gap: +(c.x - (a.x + a.width)).toFixed(1), seatPx: a.width };
    // tap with 4px drift (under slop) toggles
    await p.touchscreen.tap(a.x + 40, a.y + 40); await p.waitForTimeout(250); res.cornerTap = await st(p, 5); await tapXY(p, a.x + 40, a.y + 40);
    R.mistap = res; await ctx.close();
  }

  // ---- 3. safe areas (393, inset top 59 bottom 34)
  {
    const ctx = await mk(393); const p = await open(ctx, '', true);
    R.safe = await p.evaluate(() => { const r = e => { const x = e.getBoundingClientRect(); return { t: +x.top.toFixed(1), b: +x.bottom.toFixed(1), h: +x.height.toFixed(1) }; };
      const sc = document.querySelector('[data-scroller]'); return { bar: r(document.querySelector('[class*=bar]')), legend: r(document.querySelector('[class*=legend]')), footer: r(document.querySelector('[class*=footer]')), footerH: document.querySelector('[class*=screen]').style.getPropertyValue('--footer-h'), button: r([...document.querySelectorAll('button')].find(x => /Продолжить/.test(x.textContent))), vh: innerHeight }; });
    await p.evaluate(() => { const s = document.querySelector('[data-scroller]'); s.scrollTop = s.scrollHeight; }); await p.waitForTimeout(400);
    R.safe.end = await p.evaluate(() => ({ lastSeatBottom: Math.max(...[...document.querySelectorAll('[data-seat],[class*=wc],[class*=service]')].map(e => e.getBoundingClientRect().bottom)), footerTop: document.querySelector('[class*=footer]').getBoundingClientRect().top, schemeBottom: document.querySelector('[data-car]').getBoundingClientRect().bottom }));
    await p.evaluate(() => { document.querySelector('[data-scroller]').scrollTop = 260; }); await p.waitForTimeout(400);
    R.safe.stuck = await p.evaluate(() => ({ legendTop: document.querySelector('[class*=legend]').getBoundingClientRect().top, barBottom: document.querySelector('[class*=bar]').getBoundingClientRect().bottom, hairline: getComputedStyle(document.querySelector('[class*=legend]'), '::after').opacity }));
    await ctx.close();
  }

  // ---- 4. feature support + loading -> scheme fade + CLS + inert
  {
    const ctx = await mk(393); const p = await open(ctx, '');
    R.support = await p.evaluate(() => ({ startingStyle: (() => { try { return CSS.supports('selector(:popover-open)') } catch { return null } })(), startingRule: [...document.styleSheets].some(ss => { try { return [...ss.cssRules].some(r => r.cssText.includes('@starting-style') || (r.cssRules && [...r.cssRules].some(x => x.constructor.name.includes('Starting')))); } catch { return false; } }), inertProp: 'inert' in HTMLElement.prototype, ua: navigator.userAgent.slice(0, 90) }));
    // car switch via debug is off (debug=0): use scenario param pages instead for layout compare
    await ctx.close();
    const c1 = await mk(393); const pl = await open(c1, 'scenario=loading');
    const lay = p0 => p0.evaluate(() => { const r = e => e && +e.getBoundingClientRect().top.toFixed(1); return { scrollH: document.querySelector('[data-scroller]').scrollHeight, note: r(document.querySelector('[class*=noteWrap]')), noteH: document.querySelector('[class*=noteWrap]')?.getBoundingClientRect().height, wrapTop: r(document.querySelector('[class*=schemeWrap]')), wrapH: document.querySelector('[class*=schemeWrap]').getBoundingClientRect().height, noteInert: document.querySelector('[class*=noteWrap]')?.hasAttribute('inert'), noteVis: document.querySelector('[class*=noteWrap]') && getComputedStyle(document.querySelector('[class*=noteWrap]')).visibility, skelW: document.querySelector('[class*=skeleton]')?.getBoundingClientRect().width, skel: document.querySelector('[class*=skeleton]')?.getBoundingClientRect().height }; });
    R.layLoading = await lay(pl); await c1.close();
    const c2 = await mk(393); const pn = await open(c2, ''); R.layNormal = await lay(pn);
    // inert hit-test on hidden note while loading
    const c3 = await mk(393); const p3 = await open(c3, 'scenario=loading');
    R.inertHit = await p3.evaluate(() => { const n = document.querySelector('[class*=noteWrap]'); const r = n.getBoundingClientRect(); return { inertAttr: n.getAttribute('inert'), hitTag: document.elementFromPoint(r.left + 100, r.top + r.height / 2)?.className?.toString().slice(0, 30), focusable: [...n.querySelectorAll('button,[tabindex]')].map(x => (x.focus(), document.activeElement === x)) }; });
    await c2.close(); await c3.close();
  }

  // ---- 5. fade-in on arrival: opacity samples after loading ends (starting-style) + reduced motion
  for (const rm of ['no-preference', 'reduce']) {
    const ctx = await mk(393, { reducedMotion: rm }); const p = await open(ctx, 'car=standard');
    // trigger loading via debug? debug=0. Reload with debug on and switch
    await p.goto('http://localhost:5186/?mode=seats'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(900);
    await p.getByRole('button', { name: 'Debug' }).evaluate(x => x.click()); await p.waitForTimeout(200);
    await p.evaluate(() => { window.__op = []; const t0 = performance.now(); const f = () => { const e = document.querySelector('[data-car]'); window.__op.push([Math.round(performance.now() - t0), e ? +getComputedStyle(e).opacity : null]); if (performance.now() - t0 < 1400) requestAnimationFrame(f); }; [...document.querySelectorAll('[role=radio]')].find(x => /Люкс/.test(x.textContent)).click(); requestAnimationFrame(f); });
    await p.waitForTimeout(1600);
    const op = await p.evaluate(() => window.__op); const firstScheme = op.find(o => o[1] !== null);
    R['fade_' + rm] = { firstSchemeSample: firstScheme, samples: op.filter(o => o[1] !== null).slice(0, 14).map(o => o[1]) };
    await ctx.close();
  }

  // ---- 6. perf: scroll + taps + SwapNumber (lux = +500/seat, vipcoupe = +6000)
  const frames = async (p, fn) => { await p.evaluate(() => { window.__d = []; window.__sw = []; let l = performance.now(); const f = t => { window.__d.push(t - l); l = t; window.__raf = requestAnimationFrame(f); }; window.__raf = requestAnimationFrame(f); }); await fn(); const d = await p.evaluate(() => { cancelAnimationFrame(window.__raf); return window.__d; }); d.sort((x, y) => x - y); return { n: d.length, p50: +d[d.length >> 1].toFixed(1), p95: +d[Math.floor(d.length * .95)].toFixed(1), max: +d[d.length - 1].toFixed(1), over20: d.filter(x => x > 20).length }; };
  R.perf = {};
  for (const car of ['standard', 'lux', 'vipcoupe']) {
    const ctx = await mk(393); const p = await open(ctx, 'car=' + car);
    // instrument: cost of forced layout after each SwapNumber paint (upper bound of work it adds per frame)
    await p.evaluate(() => { const d = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent'); Object.defineProperty(Node.prototype, 'textContent', { ...d, set(v) { d.set.call(this, v); if (this.getAttribute && this.getAttribute('aria-hidden') === 'true' && /digits/.test(this.className)) { const t = performance.now(); void document.body.offsetHeight; (window.__sw ||= []).push(performance.now() - t); } } }); });
    const sel = car === 'vipcoupe' ? '[data-coupe]' : '[data-seat]';
    const free = await p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.dataset.state === 'free').map(e => e.dataset.seat || e.dataset.coupe), sel);
    const key = car === 'vipcoupe' ? 'data-coupe' : 'data-seat';
    R.perf[car] = { scroll: await frames(p, async () => { await p.evaluate(async () => { const sc = document.querySelector('[data-scroller]'); const max = sc.scrollHeight - sc.clientHeight; for (let i = 0; i < 120; i++) { sc.scrollTop = (i % 60) / 60 * max * (i < 60 ? 1 : 1); await new Promise(r => requestAnimationFrame(r)); } }); }) };
    await p.evaluate(() => (window.__sw = []));
    R.perf[car].taps = await frames(p, async () => { for (const n of free.slice(0, 5)) { await p.evaluate(([k, n]) => document.querySelector(`[${k}="${n}"]`).scrollIntoView({ block: 'center' }), [key, n]); await p.waitForTimeout(120); const bb = await p.locator(`[${key}="${n}"]`).boundingBox(); await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.waitForTimeout(90); } await p.waitForTimeout(500); });
    R.perf[car].swapLayoutMs = await p.evaluate(() => { const a = window.__sw || []; a.sort((x, y) => x - y); return { n: a.length, p50: +(a[a.length >> 1] || 0).toFixed(2), max: +(a[a.length - 1] || 0).toFixed(2) }; });
    // pop + press + colour concurrently with a scroll
    R.perf[car].tapDuringScroll = await frames(p, async () => { await p.evaluate(async () => { const sc = document.querySelector('[data-scroller]'); for (let i = 0; i < 40; i++) { sc.scrollTop += 6; await new Promise(r => requestAnimationFrame(r)); } }); });
    R.perf[car].long = await p.evaluate(() => window.__long); R.perf[car].errs = p.errs; await ctx.close();
  }

  // ---- 7. tap during momentum (touch events faked on the scroller)
  {
    const ctx = await mk(393); const p = await open(ctx, '');
    await p.evaluate(() => document.querySelector('[data-seat="5"]').scrollIntoView({ block: 'start' })); await p.waitForTimeout(500);
    const m = {};
    const run = async (label, fn) => { const n = 5; const bb0 = null; };
    // helper: simulate a flick, then tap seat N `after` ms after the last scroll event
    const flick = async (after, userTouch) => {
      await p.evaluate(async ([after, userTouch]) => { const sc = document.querySelector('[data-scroller]'); const ev = t => sc.dispatchEvent(new Event(t, { bubbles: true }));
        sc.scrollTop = 200; await new Promise(r => setTimeout(r, 50));
        if (userTouch) ev('touchstart'); for (let i = 0; i < 10; i++) { sc.scrollTop += 8; await new Promise(r => requestAnimationFrame(r)); } if (userTouch) ev('touchend');
        for (let i = 0; i < 15; i++) { sc.scrollTop += 2; await new Promise(r => requestAnimationFrame(r)); } // momentum tail
        window.__lastScrollWall = performance.now(); sc.dispatchEvent(new Event('scroll')); await new Promise(r => setTimeout(r, after)); }, [after, userTouch]);
    };
    const target = async () => { const free = await p.evaluate(() => { const vis = [...document.querySelectorAll('[data-seat]')].filter(e => { const r = e.getBoundingClientRect(); return e.dataset.state !== 'occupied' && r.top > 150 && r.bottom < 700; }); return vis[0]?.dataset.seat; }); return free; };
    m.rows = [];
    for (const [after, user] of [[10, true], [60, true], [100, true], [200, true], [400, true], [10, false], [60, false]]) {
      await flick(after, user); const n = await target(); const before = await st(p, n); const bb = await p.locator(`[data-seat="${n}"]`).boundingBox(); await p.touchscreen.tap(bb.x + 22, bb.y + 22); await p.waitForTimeout(250); const afterS = await st(p, n);
      m.rows.push({ afterMsPlusPlaywrightLatency: after, userTouch: user, toggled: before !== afterS }); if (before !== afterS) await p.touchscreen.tap(bb.x + 22, bb.y + 22);
      await p.waitForTimeout(3300 * 0); }
    // programmatic layout scroll (no touch) right before the tap must not block
    R.momentum = m; await ctx.close();
  }

  // ---- 8. selection / callout / dblclick
  {
    const ctx = await mk(393); const p = await open(ctx, '');
    R.select = await p.evaluate(() => ['[class*=wagonTitle]', '[class*=colBig]', '[class*=legendItem]', '[class*=hintText]', '[data-floating-price]', '[class*=noteWrap]', '[data-seat="5"]', '[data-car]'].map(sel => { const e = document.querySelector(sel); const c = e && getComputedStyle(e); return e ? [sel, c.webkitUserSelect, c.webkitTouchCallout, c.touchAction] : [sel, 'missing']; }));
    await ctx.close();
  }
  console.log(JSON.stringify(R, null, 1)); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
