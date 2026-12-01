import { launch, phone, open, state, sleep, cdp, touch } from '../lib.mjs';
const W = +(process.argv[2] || 360);
const b = await launch(); const { page } = await phone(b, { viewport: { width: W, height: 852 } }); const c = await cdp(page);
await open(page, '&car=standard&debug=0');
await page.evaluate(() => { window.__l = []; const P = (k, x) => window.__l.push([k, Math.round(performance.now()), x]); const sc = document.querySelector('[data-scroller]'); sc.addEventListener('scroll', () => P('scroll', Math.round(sc.scrollTop))); for (const t of ['pointerdown', 'pointerup', 'pointercancel', 'click', 'touchstart', 'touchend']) document.addEventListener(t, (e) => P(t, e.target.closest?.('[data-seat]')?.dataset.seat || '-'), true); new MutationObserver((ms) => ms.forEach((m) => P('STATE', m.target.dataset.seat + '=' + m.target.dataset.state))).observe(document.querySelector('[data-car]'), { attributes: true, attributeFilter: ['data-state'], subtree: true }); });
let n = 0;
for (let i = 0; i < 45 && n < 3; i++) {
  await page.evaluate(() => { document.querySelector('[data-scroller]').scrollTop = 0; window.__l.length = 0; }); await sleep(350);
  const before = (await state(page)).selected.length;
  await touch(c, 'touchStart', 200, 600); for (let k = 1; k <= 12; k++) { await touch(c, 'touchMove', 200, 600 - k * 14); await sleep(16); } await touch(c, 'touchEnd');
  await sleep(70);
  await touch(c, 'touchStart', 120, 450); await sleep(35); await touch(c, 'touchEnd'); await sleep(450);
  const Lx = await page.evaluate(() => window.__l.slice()); const pu = Lx.filter((e) => e[0] === 'pointerup').pop(), ck = Lx.filter((e) => e[0] === 'click').pop(); const retarget = pu && ck && pu[2] !== ck[2]; if (retarget) console.log('  !! click target', ck[2], 'differs from pointerup target', pu[2]); if ((await state(page)).selected.length !== before && retarget) { n++; const L = await page.evaluate(() => window.__l.slice()); const t0 = L[0][1]; console.log('toggled trial', i, '\n  ' + L.filter((e) => e[0] !== 'scroll' || true).slice(-22).map((e) => `${e[0]}@${e[1] - t0}${e[2] !== '-' && e[0] !== 'scroll' ? '(' + e[2] + ')' : e[0] === 'scroll' ? ':' + e[2] : ''}`).join(' ')); }
}
console.log('done', n);
await b.close();
