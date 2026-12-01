const { webkit } = require('playwright-core');
(async () => {
  const b = await webkit.launch(); const R = {};
  const variants = { all: '', noPop: 'Element.prototype.animate = function(){ return { cancel(){}, finish(){}, onfinish:null } };', noSwap: '', noColor: '' };
  for (const v of ['all', 'noPop', 'noSwapCount', 'noTransitions']) for (let run = 0; run < 4; run++) {
    const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    const p = await ctx.newPage();
    if (v === 'noPop') await p.addInitScript(() => { const o = Element.prototype.animate; Element.prototype.animate = function (k, op) { if (this.parentElement?.dataset?.seat) return { cancel() {}, getAnimations() { return []; } }; return o.call(this, k, op); }; });
    await p.goto('http://localhost:5186/?mode=seats&debug=0&car=lux'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(1000);
    if (v === 'noSwapCount') await p.addStyleTag({ content: ':root{--swap-number-motion-duration:0ms !important}' });
    if (v === 'noTransitions') await p.addStyleTag({ content: '[data-seat] *, [data-seat]{transition:none !important}' });
    await p.evaluate(() => document.querySelector('[data-seat="5"]').scrollIntoView({ block: 'center' })); await p.waitForTimeout(500);
    const vis = await p.evaluate(() => [...document.querySelectorAll('[data-seat]')].filter(e => { const r = e.getBoundingClientRect(); return e.dataset.state === 'free' && r.top > 140 && r.bottom < 700; }).map(e => e.dataset.seat).slice(0, 5));
    await p.evaluate(() => { window.__d = []; let l = performance.now(); const f = t => { window.__d.push(t - l); l = t; window.__raf = requestAnimationFrame(f); }; window.__raf = requestAnimationFrame(f); });
    for (const n of vis) { const bb = await p.locator(`[data-seat="${n}"]`).boundingBox(); await p.touchscreen.tap(bb.x + 22, bb.y + 22); await p.waitForTimeout(60); } await p.waitForTimeout(500);
    const d = await p.evaluate(() => { cancelAnimationFrame(window.__raf); return window.__d; });
    (R[v] ||= []).push({ max: Math.round(Math.max(...d)), over30: d.filter(x => x > 30).length }); await ctx.close();
  }
  console.log(JSON.stringify(R)); await b.close();
})();
