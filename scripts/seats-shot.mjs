// Screenshots of every state of the seat screen (`?mode=seats`), compared by eye with docs/train-seats/figma/*.png.
//   node scripts/seats-shot.mjs [outDir] [baseUrl]
// For each state: `<name>.png` = the 393-wide device frame with the status bar mock, the whole page (like the Figma frames),
// `<name>-phone.png` = 393 x 852 @2x viewport as the webview shows it (phone layout, no mock).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const EXE = process.env.CHROMIUM ||
  `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1148/chrome-mac/Chromium.app/Contents/MacOS/Chromium`;
const [out = 'docs/train-seats/shots', base = 'http://localhost:5186/'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: EXE });
const errors = [];

const seat = (n) => `[data-seat="${n}"]`;
const coupe = (n) => `[data-coupe="${n}"]`;
const click = (sel) => async (p) => { await p.locator(sel).scrollIntoViewIfNeeded(); await p.locator(sel).click({ force: true }); };
const clicks = (...sels) => async (p) => { for (const s of sels) { await click(s)(p); await p.waitForTimeout(60); } await p.waitForTimeout(450); };
const scrollTo = (y) => async (p) => { await p.evaluate((y) => document.querySelector('[data-scroller]').scrollTo(0, y), y); await p.waitForTimeout(450); };

const STATES = [
  ['standard', 'car=standard'],
  ['standard-2-seats', 'car=standard', clicks(seat(5), seat(6))],
  ['standard-5-seats-limit', 'car=standard', clicks(seat(5), seat(6), seat(7), seat(8), seat(3), seat(4))],
  ['standard-booking', 'car=standard&note=0&ms=60000', async (p) => { await clicks(seat(5), seat(6), seat(7), seat(8), seat(3))(p); await p.getByRole('button', { name: 'Продолжить' }).click(); await p.waitForTimeout(500); }],
  ['standard-taken', 'car=standard&note=0&booking=taken&ms=200', async (p) => { await clicks(seat(5), seat(6), seat(14))(p); await p.getByRole('button', { name: 'Продолжить' }).click(); await p.waitForTimeout(900); }, 'snack'],
  ['standard-fail', 'car=standard&note=0&booking=fail&ms=200', async (p) => { await clicks(seat(5), seat(6))(p); await p.getByRole('button', { name: 'Продолжить' }).click(); await p.waitForTimeout(900); }, 'snack'],
  ['standard-success', 'car=standard&note=0&booking=success&ms=200', async (p) => { await clicks(seat(5), seat(6))(p); await p.getByRole('button', { name: 'Продолжить' }).click(); await p.waitForTimeout(900); }, 'snack'],
  ['standard-no-seats', 'car=standard&note=0&scenario=noseats'],
  ['standard-loading', 'car=standard&note=0&scenario=loading'],
  ['standard-scrolled', 'car=standard', scrollTo(500), 'phone-only'],
  ['standard-scrolled-end', 'car=standard', scrollTo(99999), 'phone-only'],
  ['lux-2-seats', 'car=lux&note=0', clicks(seat(5), seat(6))],
  ['vip-2-seats', 'car=vip', clicks(seat(21), seat(22))],
  ['vipcoupe-1', 'car=vipcoupe', clicks(coupe(5))],
  ['vipcoupe-2', 'car=vipcoupe', clicks(coupe(5), coupe(4))],
  ['vipcoupe-loading', 'car=vipcoupe&scenario=loading'],
  ['nonrefundable-sheet', 'car=standard', async (p) => { await p.getByRole('button', { name: /Невозвратный билет/ }).click(); await p.waitForTimeout(900); }, 'phone-only'],
];

async function page(ctx, q) {
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await p.goto(`${base}?mode=seats&debug=0&${q}`);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(800);
  return p;
}

const phone = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const desk = await b.newContext({ viewport: { width: 700, height: 1000 }, deviceScaleFactor: 2 });

for (const [name, q, act, mode] of STATES) {
  if (mode !== 'phone-only') {
    const p = await page(desk, q);
    if (act) await act(p);
    await p.evaluate(() => {
      const d = document.querySelector('[class*="deviceTall"]');
      d.style.height = document.querySelector('[data-scroller]').scrollHeight + 'px';
      d.style.borderRadius = '0';
      d.parentElement.style.alignItems = 'start';
    });
    await p.waitForTimeout(300);
    await p.locator('[class*="deviceTall"]').screenshot({ path: `${out}/${name}.png` });
    await p.close();
  }
  if (mode !== 'snack' || true) {
    const p = await page(phone, q);
    if (act) await act(p);
    await p.screenshot({ path: `${out}/${name}-phone.png` });
    await p.close();
  }
}
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
console.log(`${STATES.length} states in ${out}`);
await b.close();
