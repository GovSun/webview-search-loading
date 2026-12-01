const { webkit } = require('playwright-core');
(async () => { const b = await webkit.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }); const p = await ctx.newPage();
 for (const car of ['standard', 'vipcoupe']) { await p.goto('http://localhost:5186/?mode=seats&debug=0&car=' + car); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(1200); await p.screenshot({ path: `shots/r3-360-${car}.png` }); }
 await b.close(); })();
