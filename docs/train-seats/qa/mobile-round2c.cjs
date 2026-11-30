const { webkit } = require('playwright-core');
(async () => {
  const b = await webkit.launch();
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.addInitScript(() => { window.__br = []; window.webkit = { messageHandlers: { mbank: { postMessage: m => window.__br.push(JSON.stringify(m)) } } }; window.__an = []; const o = Element.prototype.animate; Element.prototype.animate = function (k, op) { window.__an.push([Math.round(performance.now()), this.parentElement?.dataset?.seat || '', k.length]); return o.call(this, k, op); };
    window.__long = []; try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__long.push(Math.round(e.duration)))).observe({ entryTypes: ['longtask'] }); } catch {} });
  await p.goto('http://localhost:5186/?mode=seats&ms=3000'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(900);
  const o = {};
  const tapAt = async n => { await p.evaluate(n => document.querySelector(`[data-seat="${n}"]`).scrollIntoView({ block: 'center' }), n); await p.waitForTimeout(400); const bb = await p.locator(`[data-seat="${n}"]`).boundingBox(); await p.touchscreen.tap(bb.x + 20, bb.y + 20); await p.waitForTimeout(350); };
  const dbg = async re => { await p.getByRole('button', { name: 'Debug' }).evaluate(b => b.click()); await p.waitForTimeout(200); await p.evaluate(re => [...document.querySelectorAll('[role=radio]')].find(b => new RegExp(re).test(b.textContent)).click(), re); await p.waitForTimeout(150); await p.keyboard.press('Escape'); };
  // mutations per tap
  await p.evaluate(() => document.querySelector('[data-seat="11"]').scrollIntoView({ block: 'center' })); await p.waitForTimeout(500);
  await p.evaluate(() => { window.__m = 0; window.__mo = new MutationObserver(ms => window.__m += ms.length); window.__mo.observe(document.querySelector('[data-scroller]'), { subtree: true, attributes: true, childList: true, characterData: true }); });
  const bb = await p.locator('[data-seat="11"]').boundingBox(); await p.touchscreen.tap(bb.x + 20, bb.y + 20); await p.waitForTimeout(600);
  o.mutationsPerTap = await p.evaluate(() => window.__m);
  // cue replay after car switch
  await p.evaluate(() => (window.__an = []));
  await dbg('Люкс'); await p.waitForTimeout(1000); await dbg('Стандарт'); await p.waitForTimeout(1000);
  o.cueReplays = await p.evaluate(() => window.__an.filter(a => a[1]));
  // booking cancel on car change
  await p.evaluate(() => (window.__br = []));
  await tapAt(5); await p.getByRole('button', { name: 'Продолжить' }).evaluate(b => b.click()); await p.waitForTimeout(500);
  await dbg('Люкс'); await p.waitForTimeout(3600);
  o.afterCancel = await p.evaluate(() => ({ bridge: window.__br.filter(m => !/haptic/.test(m)), snack: [...document.querySelectorAll('[data-snackbar-host] li')].map(l => l.textContent), btnLoading: !!document.querySelector('button[aria-busy=true]') }));
  // booking success then second press
  await dbg('Стандарт'); await p.waitForTimeout(900); await tapAt(5);
  await p.getByRole('button', { name: 'Продолжить' }).evaluate(b => b.click()); await p.waitForTimeout(3400);
  const n1 = await p.evaluate(() => window.__br.filter(m => /cta/.test(m)).length);
  await p.getByRole('button', { name: 'Продолжить' }).evaluate(b => b.click()); await p.waitForTimeout(300);
  o.ctaAfterSuccess = [n1, await p.evaluate(() => window.__br.filter(m => /cta/.test(m)).length), await p.evaluate(() => [...document.querySelectorAll('[data-snackbar-host] li')].length)];
  o.long = await p.evaluate(() => window.__long); o.errs = errs;
  console.log(JSON.stringify(o)); await b.close();
})();
