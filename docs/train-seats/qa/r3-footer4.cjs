const { webkit } = require('playwright-core');
(async () => { const b = await webkit.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }); const p = await ctx.newPage();
 await p.goto('http://localhost:5186/?mode=seats&debug=0'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(1200);
 console.log(JSON.stringify(await p.evaluate(() => { const out = []; let e = document.querySelector('[data-floating-price]'); for (let i = 0; i < 4 && e; i++, e = e.parentElement) { const c = getComputedStyle(e); const r = e.getBoundingClientRect(); out.push({ tag: e.tagName, cls: String(e.className).slice(0, 40), flex: c.flex, minW: c.minWidth, w: +r.width.toFixed(1), l: r.left, r: r.right }); } return out; })));
 await b.close(); })();
