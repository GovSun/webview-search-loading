const { webkit } = require('playwright-core');
(async () => {
  const b = await webkit.launch(); const out = {};
  const mkctx = (extra = {}) => b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, ...extra });
  const open = async (ctx, q) => { const p = await ctx.newPage(); p.on('pageerror', e => (out.err ||= []).push(String(e))); await p.addInitScript(() => { window.webkit = { messageHandlers: { mbank: { postMessage: m => (window.__br ||= []).push(JSON.stringify(m)) } } }; });
    await p.goto('http://localhost:5186/?mode=seats&' + q); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(700); return p; };
  const tap = async (p, sel) => { const bb = await p.locator(sel).boundingBox(); await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); };
  const fh = p => p.evaluate(() => Math.round(document.querySelector('[class*=footer]').getBoundingClientRect().height));

  let ctx = await mkctx(); let p = await open(ctx, 'debug=0');
  // sticky hairline after scroll, scroll jump
  await p.evaluate(() => document.querySelector('[data-scroller]').scrollTop = 200); await p.waitForTimeout(300);
  out.stuck = await p.evaluate(() => ({ op: getComputedStyle(document.querySelector('[class*=legend]'), '::after').opacity, legendTop: document.querySelector('[class*=legend]').getBoundingClientRect().top }));
  // 5 seats caption + footer height; vipcoupe 2
  const caps = {};
  for (const n of [1,2,3,4,5]) await tap(p, `[data-seat="${n}"]`).catch(async()=>{ await p.evaluate(n=>document.querySelector(`[data-seat="${n}"]`).scrollIntoView({block:'center'}),n); await tap(p, `[data-seat="${n}"]`); });
  await p.waitForTimeout(500); caps.std5 = await fh(p);
  // limit toast + 6th
  await p.evaluate(() => document.querySelector('[data-seat="6"]').scrollIntoView({ block: 'center' })); await tap(p, '[data-seat="6"]'); await p.waitForTimeout(300);
  out.snack = await p.evaluate(() => [...document.querySelectorAll('[data-snackbar-host] li')].map(l => l.textContent));
  out.haptics = await p.evaluate(() => window.__br);
  // seat hit region: does the number/chair art steal? elementFromPoint on seat 6 corners
  out.hit = await p.evaluate(() => { const s = document.querySelector('[data-seat="6"]'); const r = s.getBoundingClientRect(); return [[1,1],[39,39],[20,20],[-4,20],[44,20]].map(([x,y]) => (document.elementFromPoint(r.left+x, r.top+y)?.closest('[data-seat]')?.dataset.seat) || 'none'); });
  // neighbour gap
  out.gap = await p.evaluate(() => { const a = document.querySelector('[data-seat="5"]').getBoundingClientRect(), c = document.querySelector('[data-seat="6"]').getBoundingClientRect(), d = document.querySelector('[data-seat="3"]').getBoundingClientRect(); return { x: Math.round(c.left - a.right), y: Math.round(a.top - d.bottom) }; });
  // scroll position & atEnd shadow
  await p.evaluate(() => { const s = document.querySelector('[data-scroller]'); s.scrollTop = s.scrollHeight; }); await p.waitForTimeout(300);
  out.end = await p.evaluate(() => { const s = document.querySelector('[data-scroller]'); const last = [...document.querySelectorAll('[data-seat]')].map(e => e.getBoundingClientRect().bottom).sort((a, b) => b - a)[0]; const f = document.querySelector('[class*=footer]').getBoundingClientRect().top; return { lastSeatBottom: Math.round(last), footerTop: Math.round(f), scrollTop: s.scrollTop, max: s.scrollHeight - s.clientHeight, docScroll: document.scrollingElement.scrollHeight }; });
  await ctx.close();

  // stale cue on remount: select 5, change car via debug panel
  ctx = await mkctx(); p = await open(ctx, '');
  await tap(p, '[data-seat="5"]'); await p.waitForTimeout(400);
  const panel = await p.evaluate(() => [...document.querySelectorAll('button')].map(b => b.textContent).filter(t => /Люкс|Стандарт|VIP/.test(t)));
  out.panelBtns = panel;
  await p.getByRole('button', { name: 'Debug' }).evaluate(b => b.click()); await p.waitForTimeout(200); await p.evaluate(() => [...document.querySelectorAll('[role=radio]')].find(b => /Люкс/.test(b.textContent)).click());
  await p.waitForTimeout(1200);
  out.afterCarChange = await p.evaluate(() => { const r = {}; for (const n of [5]) { const e = document.querySelector(`[data-seat="${n}"] span`); r.anims = e ? e.getAnimations().map(a => a.playState) : 'no seat'; } return r; });
  // also: measure animation count right after remount using observer
  await ctx.close();

  // vipcoupe caption width
  ctx = await mkctx(); p = await open(ctx, 'debug=0&car=vipcoupe&scenario=normal');
  await p.evaluate(() => document.querySelector('[data-coupe="4"]').scrollIntoView({ block: 'center' })); await tap(p, '[data-coupe="4"]');
  await p.evaluate(() => document.querySelector('[data-coupe="5"]').scrollIntoView({ block: 'center' })); await tap(p, '[data-coupe="5"]'); await p.waitForTimeout(500);
  out.coupe2 = { footer: await fh(p), cap: await p.evaluate(() => document.querySelector('[data-floating-price]').innerText) };
  await ctx.close();

  // reduced motion
  ctx = await mkctx({ reducedMotion: 'reduce' }); p = await open(ctx, 'debug=0');
  await tap(p, '[data-seat="5"]'); await p.waitForTimeout(100);
  out.reduced = await p.evaluate(() => ({ anims: document.querySelector('[data-seat="5"] span').getAnimations().length, rm: getComputedStyle(document.documentElement).getPropertyValue('--motion-reduce') }));
  await ctx.close();

  // rapid tap during pop: animation restart behaviour
  ctx = await mkctx(); p = await open(ctx, 'debug=0');
  await p.evaluate(() => document.querySelector('[data-seat="9"]').scrollIntoView({ block: 'center' }));
  for (let i = 0; i < 3; i++) { await tap(p, '[data-seat="9"]'); await p.waitForTimeout(60); }
  out.nopeRapid = await p.evaluate(() => document.querySelector('[data-seat="9"] span').getAnimations().length);
  await ctx.close();
  console.log(JSON.stringify({ caps, ...out }, null, 1)); await b.close();
})();
