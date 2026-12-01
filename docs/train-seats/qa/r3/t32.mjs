import { launch, phone, open, QA, sleep, tapSeat } from '../lib.mjs';
const W = +(process.argv[2] || 393); const RM = process.argv[3] === 'reduce' ? 'reduce' : 'no-preference';
const b = await launch(process.env.ENG || 'chromium'); const { page } = await phone(b, { viewport: { width: W, height: 852 }, reducedMotion: RM });
const tapEl = async (loc) => { const bb = await loc.boundingBox(); await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); await sleep(60); };
const probe = () => { window.__f = []; let on = true; window.__stop = () => (on = false); const loop = (t) => { const sc = document.querySelector('[data-car]'); const sk = document.querySelector('[aria-label="Загружаем схему вагона"]'); const note = document.querySelector('button[data-note]'); const nw = note && note.closest('[class*=noteWrap]'); const first = document.querySelector('[data-seat],[data-coupe]'); const r = (e) => e ? +e.getBoundingClientRect().top.toFixed(1) : null; window.__f.push({ t: Math.round(t), scheme: sc ? +getComputedStyle(sc).opacity : null, schemeTop: r(sc), skel: !!sk, skelTop: r(sk), skelOp: sk ? +getComputedStyle(sk).opacity : null, noteOp: nw ? +getComputedStyle(nw).opacity : null, noteTop: r(note), seatTop: r(first), anims: sc ? sc.getAnimations().length : 0, hdr: document.querySelector('section[aria-label=Вагон]')?.innerText.split('\n')[0] }); if (on) requestAnimationFrame(loop); }; requestAnimationFrame(loop); };
const summarize = (name, f) => { let prev = ''; const lines = []; for (const x of f) { const k = JSON.stringify([x.skel, x.scheme === null ? null : +x.scheme.toFixed(1), x.schemeTop, x.skelTop, x.noteOp === null ? null : +x.noteOp.toFixed(1), x.noteTop, x.hdr]); if (k !== prev) { lines.push(`${x.t - f[0].t}ms skel=${x.skel} schemeOp=${x.scheme === null ? '-' : x.scheme.toFixed(2)} schemeTop=${x.schemeTop} skelTop=${x.skelTop} noteOp=${x.noteOp === null ? '-' : x.noteOp.toFixed(2)} noteTop=${x.noteTop} hdr=${x.hdr}`); prev = k; } } console.log(`[${W}/${RM}] ${name}\n   ` + (lines.length > 26 ? [...lines.slice(0, 12), '…', ...lines.slice(-12)] : lines).join('\n   ')); };
await open(page, '&car=standard');
await tapEl(page.getByText('Debug', { exact: true })); await sleep(250); const dbg = page.locator('[aria-label=Debug][role=dialog]');
for (const to of ['Люкс', 'VIP-купе', 'Стандарт']) {
  await page.evaluate(probe); await sleep(60);
  await tapEl(dbg.getByRole('radio', { name: to, exact: true })); await sleep(1300);
  await page.evaluate(() => window.__stop()); summarize(`switch -> ${to}`, await page.evaluate(() => window.__f));
}
// opacity animations during taps (no refade) 
await page.keyboard.press('Escape'); await sleep(300);
await page.evaluate(probe); await sleep(50);
for (const n of [5, 6, 7]) { await tapSeat(page, n); await sleep(300); }
await page.evaluate(() => window.__stop()); const f = await page.evaluate(() => window.__f);
console.log(`[${W}/${RM}] taps: scheme opacity min/max`, Math.min(...f.map((x) => x.scheme)), Math.max(...f.map((x) => x.scheme)), 'max animations on scheme', Math.max(...f.map((x) => x.anims)));
// scenario loading -> normal
await page.evaluate(() => (document.querySelector('[data-scroller]').scrollTop = 0));
await tapEl(page.getByText('Debug', { exact: true })); await sleep(250);
await tapEl(dbg.getByRole('radio', { name: /Загрузка/ })); await sleep(400);
await page.evaluate(probe); await sleep(50); await tapEl(dbg.getByRole('radio', { name: /Обычный/ })); await sleep(800); await page.evaluate(() => window.__stop());
summarize('scenario loading -> normal', await page.evaluate(() => window.__f));
console.log('logs', page.logs);
await b.close();
