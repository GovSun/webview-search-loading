import { createRequire } from 'node:module';
const require = createRequire('/Users/izabirov/Documents/MTravel/webview-search-loading/package.json');
export const pw = require('playwright-core');
export const QA = '/Users/izabirov/Documents/MTravel/webview-search-loading/docs/train-seats/qa';
export const BASE = 'http://localhost:5186/?mode=seats';
const CHROME = process.env.HOME + '/Library/Caches/ms-playwright/chromium-1148/chrome-mac/Chromium.app/Contents/MacOS/Chromium';
export async function launch(engine = 'chromium') {
  if (engine === 'webkit') return pw.webkit.launch();
  return pw.chromium.launch({ executablePath: CHROME });
}
export async function phone(browser, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, ...opts });
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  page.logs = logs;
  return { ctx, page };
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function open(page, qs = '') {
  await page.goto(BASE + qs, { waitUntil: 'networkidle' });
  await sleep(900);
}
export async function cdp(page) { return page.context().newCDPSession(page); }
export async function seatBox(page, n) {
  const sel = `[data-seat="${n}"], [data-coupe="${n}"]`;
  await page.evaluate((sel) => {
    const el = document.querySelector(sel); const sc = document.querySelector('[data-scroller]');
    const r = el.getBoundingClientRect();
    if (r.top < 200 || r.bottom > innerHeight - 130) sc.scrollTop += r.top - 400;
  }, sel);
  await sleep(120);
  return page.locator(sel).first().boundingBox();
}
export async function tapSeat(page, n) {
  const b = await seatBox(page, n);
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  const hit = await page.evaluate(([x, y, n]) => !!document.elementFromPoint(x, y)?.closest(`[data-seat="${n}"],[data-coupe="${n}"]`), [x, y, n]);
  if (!hit) console.log('  !! center of', n, 'is not the seat');
  await page.touchscreen.tap(x, y);
  return b;
}
export async function touch(c, type, x, y) {
  await c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
}
export async function pan(c, x, y, dy, steps = 10, hold = 0) {
  await touch(c, 'touchStart', x, y);
  for (let i = 1; i <= steps; i++) { await touch(c, 'touchMove', x, y + (dy * i) / steps); await sleep(16); }
  await touch(c, 'touchEnd');
}
export async function state(page) {
  return page.evaluate(() => {
    const t = (s) => document.querySelector(s)?.textContent?.trim();
    const seats = [...document.querySelectorAll('[data-seat],[data-coupe]')];
    const by = (st) => seats.filter((b) => b.dataset.state === st).map((b) => +(b.dataset.seat || b.dataset.coupe));
    const sc = document.querySelector('[data-scroller]');
    return {
      selected: by('selected'), occupied: by('occupied').length, free: by('free').length, count: seats.length,
      scrollTop: sc.scrollTop, scrollH: sc.scrollHeight,
      title: document.querySelector('h1,[class*=title]')?.textContent,
      body: document.body.innerText.replace(/\n+/g, ' | ').slice(0, 600),
    };
  });
}
export async function footerText(page) {
  return page.evaluate(() => {
    const el = [...document.querySelectorAll('button')].find((b) => /Продолжить|Выбрать другой/.test(b.textContent));
    let f = el; while (f && getComputedStyle(f).position !== 'absolute') f = f.parentElement;
    return { text: f?.innerText.replace(/\n+/g, ' | '), disabled: el?.disabled, ariaDisabled: el?.getAttribute('aria-disabled'), btn: el?.textContent, rect: f?.getBoundingClientRect().toJSON() };
  });
}
