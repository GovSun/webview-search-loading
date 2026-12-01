const { webkit } = require('playwright-core');
(async () => { const b = await webkit.launch(); const out = [];
 for (const w of [360, 375]) { const ctx = await b.newContext({ viewport: { width: w, height: 780 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }); const p = await ctx.newPage();
  await p.goto('http://localhost:5186/?mode=seats&debug=0&car=standard'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(1500);
  const m = async label => out.push([w, label, await p.evaluate(() => { const f = document.querySelector('[class*=footer]'); const r = [...f.querySelectorAll('button')].find(x => /Продолжить/.test(x.textContent)).getBoundingClientRect(); const c = f.querySelector('[data-floating-price]'); const cr = c.getBoundingClientRect(); return { btn: [+r.left.toFixed(1), +r.right.toFixed(1)], price: [+cr.left.toFixed(1), +cr.right.toFixed(1)], footerH: f.offsetHeight, text: c.innerText.replace(/\n/g, ' | ') }; })]);
  await m('empty');
  for (const n of [5, 6]) { await p.evaluate(n => document.querySelector(`[data-seat="${n}"]`).scrollIntoView({ block: 'center' }), n); await p.waitForTimeout(400); const bb = await p.locator(`[data-seat="${n}"]`).boundingBox(); await p.touchscreen.tap(bb.x + 22, bb.y + 22); await p.waitForTimeout(400); }
  await m('2 seats'); await p.waitForTimeout(600); await m('2 seats later');
  await ctx.close(); }
 console.log(JSON.stringify(out)); await b.close(); })();
