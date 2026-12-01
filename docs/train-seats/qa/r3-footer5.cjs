const { webkit } = require('playwright-core');
(async () => { const b = await webkit.launch(); const out = [];
 for (const [name, css] of [['shrink1', '@media (max-width:392px){ [data-floating-price][data-caption]{ flex:0 1 auto !important } }'], ['gap16', '@media (max-width:392px){ [data-floating-price][data-caption]{ flex:0 1 auto !important } [class*=footer] [class*=actions]{ gap:16px !important } }']])
 for (const w of [320, 360, 375]) { const ctx = await b.newContext({ viewport: { width: w, height: 780 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }); const p = await ctx.newPage();
  await p.goto('http://localhost:5186/?mode=seats&debug=0&car=standard'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(1200); await p.addStyleTag({ content: css }); await p.waitForTimeout(400);
  out.push([name, w, await p.evaluate(() => { const f = document.querySelector('[class*=footer]'); const r = [...f.querySelectorAll('button')].find(x => /Продолжить/.test(x.textContent)).getBoundingClientRect(); const c = f.querySelector('[data-floating-price]').getBoundingClientRect(); return { btn: [r.left, r.right].map(x => +x.toFixed(1)), price: [c.left, c.right, c.height].map(x => +x.toFixed(1)), footerH: f.offsetHeight, lines: Math.round(c.height) }; })]);
  if (name === 'shrink1' && w === 360) await p.screenshot({ path: 'shots/r3-360-footer-fix.png', clip: { x: 0, y: 680, width: 360, height: 100 } });
  await ctx.close(); }
 console.log(JSON.stringify(out)); await b.close(); })();
