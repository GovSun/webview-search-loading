const { webkit } = require('playwright-core');
(async () => {
  const b = await webkit.launch();
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  await p.addInitScript(() => { window.__an = []; const o = Element.prototype.animate; Element.prototype.animate = function (k, opt) { window.__an.push([Math.round(performance.now()), this.parentElement?.dataset?.seat || this.parentElement?.dataset?.coupe || this.className.slice(0, 20), k.length]); return o.call(this, k, opt); }; });
  await p.goto('http://localhost:5186/?mode=seats'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(700);
  const bb = await p.locator('[data-seat="5"]').boundingBox(); await p.touchscreen.tap(bb.x + 20, bb.y + 20); await p.waitForTimeout(500);
  await p.evaluate(() => (window.__an = []));
  await p.getByRole('button', { name: 'Debug' }).evaluate(b => b.click()); await p.waitForTimeout(200);
  await p.evaluate(() => [...document.querySelectorAll('[role=radio]')].find(b => /VIP-купе|VIP$/.test(b.textContent.trim()) ).click());
  await p.waitForTimeout(1000);
  await p.evaluate(() => [...document.querySelectorAll('[role=radio]')].find(b => /Стандарт/.test(b.textContent)).click());
  await p.waitForTimeout(1000);
  console.log('animations after car switches (should be none):', JSON.stringify(await p.evaluate(() => window.__an)));
  console.log('seat5 state', await p.evaluate(() => document.querySelector('[data-seat="5"]')?.dataset.state));
  // footer height vs scroll at end: shrink jump
  await b.close();
})();
