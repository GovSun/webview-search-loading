const { webkit } = require('playwright-core');
(async () => {
  const b = await webkit.launch();
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  await p.addInitScript(() => { window.__an = []; const o = Element.prototype.animate; Element.prototype.animate = function (k) { window.__an.push([this.parentElement?.dataset?.seat || '', k.length]); return o.apply(this, arguments); }; });
  await p.goto('http://localhost:5186/?mode=seats'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(900);
  await p.evaluate(() => document.querySelector('[data-seat="11"]').scrollIntoView({ block: 'center' })); await p.waitForTimeout(600);
  await p.evaluate(() => { window.__log = []; window.__mo = new MutationObserver(ms => ms.forEach(m => window.__log.push(m.type + ':' + (m.attributeName || '') + ':' + (m.target.dataset?.seat || m.target.nodeName)))); window.__mo.observe(document.querySelector('#root'), { subtree: true, attributes: true, childList: true, characterData: true }); });
  const bb = await p.locator('[data-seat="11"]').boundingBox(); await p.touchscreen.tap(bb.x + 20, bb.y + 20); await p.waitForTimeout(700);
  console.log(await p.evaluate(() => [document.querySelector('[data-seat="11"]').dataset.state, window.__log.length, window.__log.join(' | ')]));
  await p.evaluate(() => (window.__an = []));
  await p.getByRole('button', { name: 'Debug' }).evaluate(b => b.click()); await p.waitForTimeout(200);
  for (const re of ['Люкс', 'Стандарт']) { await p.evaluate(re => [...document.querySelectorAll('[role=radio]')].find(b => new RegExp(re).test(b.textContent)).click(), re); await p.waitForTimeout(1000); }
  console.log(await p.evaluate(() => [document.querySelector('[data-seat="11"]')?.dataset.state, JSON.stringify(window.__an)]));
  await b.close();
})();
