const { webkit } = require('playwright-core');
(async () => { const b = await webkit.launch(); const out = {};
 for (const [w, h] of [[320, 568], [360, 780], [375, 812], [393, 852], [430, 932]]) { const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }); const p = await ctx.newPage();
  for (const q of ['car=standard', 'car=vipcoupe']) { await p.goto('http://localhost:5186/?mode=seats&debug=0&' + q); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(900);
   out[`${w} ${q}`] = await p.evaluate(() => { const f = document.querySelector('[class*=footer]'); const btn = [...f.querySelectorAll('button')].find(x => /Продолжить/.test(x.textContent)); const r = btn.getBoundingClientRect(); const cap = f.querySelector('[data-floating-price]')?.getBoundingClientRect(); const cs = getComputedStyle(f); return { vw: innerWidth, btnL: +r.left.toFixed(1), btnR: +r.right.toFixed(1), btnW: +r.width.toFixed(1), priceR: cap && +cap.right.toFixed(1), padR: cs.paddingRight, padL: cs.paddingLeft, footerW: +f.getBoundingClientRect().width.toFixed(1), overflowX: document.querySelector('[data-scroller]').scrollWidth - innerWidth }; }); }
  await ctx.close(); }
 console.log(JSON.stringify(out, null, 1)); await b.close(); })();
