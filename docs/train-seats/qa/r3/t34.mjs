import { launch, phone, open, state, sleep, cdp, touch } from '../lib.mjs';
const W = +(process.argv[2] || 360);
const b = await launch(); const { page } = await phone(b, { viewport: { width: W, height: 852 } }); const c = await cdp(page);
await open(page, '&car=standard&debug=0');
await page.evaluate(() => { window.__l = []; const sc = document.querySelector('[data-scroller]'); sc.addEventListener('scroll', () => window.__l.push(['s', performance.now(), sc.scrollTop])); for (const t of ['pointerdown', 'pointerup', 'pointercancel']) document.addEventListener(t, (e) => window.__l.push([t === 'pointerdown' ? 'pd' : t === 'pointerup' ? 'pu' : 'pc', performance.now(), e.target.closest?.('[data-seat]')?.dataset.seat || '-']), true); });
let toggled = 0, N = 16, rows = [];
for (let i = 0; i < N; i++) {
  await page.evaluate(() => { document.querySelector('[data-scroller]').scrollTop = 0; window.__l.length = 0; }); await sleep(350);
  const before = (await state(page)).selected.length;
  await touch(c, 'touchStart', 200, 600); for (let k = 1; k <= 12; k++) { await touch(c, 'touchMove', 200, 600 - k * 14); await sleep(16); } await touch(c, 'touchEnd');
  await sleep(70);
  await touch(c, 'touchStart', 120, 450); await sleep(35); await touch(c, 'touchEnd'); await sleep(450);
  const after = (await state(page)).selected.length; if (after !== before) toggled++;
  const L = await page.evaluate(() => window.__l.slice()); const down = L.filter((e) => e[0] === 'pd').pop(); const up = L.filter((e) => e[0] === 'pu').pop();
  const scrolls = L.filter((e) => e[0] === 's'); const lastBeforeDown = down ? scrolls.filter((e) => e[1] < down[1]).pop() : null;
  const lastBeforeUp = up ? scrolls.filter((e) => e[1] < up[1]).pop() : null;
  if (after !== before) rows.push('   TIMELINE ' + L.filter((e)=>e[0]!=='s' || true).map((e)=>e[0]+'@'+Math.round(e[1]-L[0][1])+(e[0]==='s'?':'+Math.round(e[2]):'')).slice(-14).join(' '));
  rows.push(`trial ${i}: toggled=${after !== before} | tap target seat ${down && down[2]} | last scroll event before pointerdown: ${lastBeforeDown ? (down[1] - lastBeforeDown[1]).toFixed(0) + 'ms (top ' + Math.round(lastBeforeDown[2]) + ')' : 'none'} | before pointerup: ${lastBeforeUp ? (up[1] - lastBeforeUp[1]).toFixed(0) + 'ms' : 'none'} | max scrollTop reached ${Math.round(Math.max(...scrolls.map((e) => e[2]), 0))}`);
}
console.log(W, rows.join('\n   '), '\n toggled', toggled, '/', N);
await b.close();
