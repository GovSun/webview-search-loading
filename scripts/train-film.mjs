// Train-window loader: stills, filmstrips and checks.
//
//   npm run dev            (another terminal; http://localhost:5173/)   or   BASE=http://localhost:4173/ (vite preview)
//   node scripts/train-film.mjs
//
// Writes to test-results/train/:
//   train.still.png        full screen, 393 × 852 @2x, iPhone-like emulation
//   train.open.png         the shade closed (t = 0.15 s), half way (0.75 s) and open (1.4 s), side by side
//   train.film.png         8 frames of the window, 250 ms apart (animations are paused and seeked to
//                          t0 + k·250 ms, so the spacing is exact and the pictures are reproducible)
// and checks, with a non-zero exit code on failure:
//   - the loop runs: the layers move, the window does not
//   - main thread: no long tasks (PerformanceObserver) and the rAF cadence while animating
//   - all animations pause on visibilitychange (and resume), and when the window leaves the screen
//   - prefers-reduced-motion: no animations at all, the scene stands still
import { chromium } from 'playwright-core';
import { PNG } from 'pngjs';
import fs from 'node:fs';

const EXE =
  process.env.CHROMIUM ||
  `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1148/chrome-mac/Chromium.app/Contents/MacOS/Chromium`;
const BASE = process.env.BASE || 'http://localhost:5173/';
const OUT = 'test-results/train';
const FRAMES = 8;
const STEP = 250; // ms
const T0 = 2000; // ms into the loop for frame 0
const SAMPLE_MS = 6000;

fs.mkdirSync(OUT, { recursive: true });
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures.push(what);
};

const browser = await chromium.launch({ executablePath: EXE });
const device = { viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

/** Halve a 2x capture to 1x with a 2 × 2 box filter. */
function half(png) {
  const w = png.width >> 1;
  const h = png.height >> 1;
  const out = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      for (let c = 0; c < 4; c++) {
        let sum = 0;
        for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]])
          sum += png.data[(((2 * y + dy) * png.width) + 2 * x + dx) * 4 + c];
        out.data[(y * w + x) * 4 + c] = Math.round(sum / 4);
      }
  return out;
}

async function open(ctxOpts = {}) {
  const ctx = await browser.newContext({ ...device, ...ctxOpts });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => failures.push(`page error: ${e.message}`));
  await page.goto(`${BASE}?mode=train`);
  await page.waitForSelector('[data-train] svg[data-layer="foreground"]');
  await page.evaluate(() => document.fonts.ready);
  return { ctx, page };
}

const layerX = (page, id) =>
  page.evaluate((id) => new DOMMatrix(getComputedStyle(document.querySelector(`[data-layer="${id}"]`)).transform).m41, id);
const wallBox = (page) => page.evaluate(() => {
  const r = document.querySelector('[data-train]').getBoundingClientRect();
  return { x: r.x, y: r.y };
});

// ---- still, shade opening and filmstrip
{
  const { ctx, page } = await open();
  await page.waitForTimeout(1600);
  const seek = async (t) => {
    await page.evaluate((t) => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = t; }), t);
    await page.waitForTimeout(80);
  };
  const clip = await page.evaluate(() => {
    const r = document.querySelector('[data-part="window"]').getBoundingClientRect();
    return { x: r.x - 14, y: r.y - 10, width: r.width + 28, height: r.height + 20 };
  });
  const strip = (frames, name) => {
    const gap = 6;
    const { width: fw, height: fh } = frames[0];
    const out = new PNG({ width: frames.length * fw + (frames.length - 1) * gap, height: fh });
    out.data.fill(255);
    frames.forEach((fr, k) => PNG.bitblt(fr, out, 0, 0, fw, fh, k * (fw + gap), 0));
    fs.writeFileSync(`${OUT}/${name}`, PNG.sync.write(out));
  };

  await seek(T0);
  await page.screenshot({ path: `${OUT}/train.still.png` });
  const frames = [];
  for (let k = 0; k < FRAMES; k++) {
    await seek(T0 + k * STEP);
    frames.push(half(PNG.sync.read(await page.screenshot({ clip }))));
  }
  strip(frames, 'train.film.png');

  // The shade: closed for the first 0.3 s, lifts over 0.9 s, stays slightly lowered. Only the shade
  // animations are seeked; the scene stays at T0.
  const shadeAt = async (t) => {
    await page.evaluate((t) => document.getAnimations().forEach((a) => {
      if ((a.animationName || '').includes('shade')) a.currentTime = t;
    }), t);
    await page.waitForTimeout(80);
    return half(PNG.sync.read(await page.screenshot({ clip })));
  };
  strip([await shadeAt(150), await shadeAt(750), await shadeAt(1400)], 'train.open.png');
  console.log(`wrote ${OUT}/train.still.png, train.open.png and train.film.png (${FRAMES} frames, ${STEP} ms apart)`);
  await ctx.close();
}

// ---- motion and main-thread health, the loader
{
  const { ctx, page } = await open();
  await page.evaluate(() => {
    window.__long = [];
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push(e.duration))).observe({ entryTypes: ['longtask'] });
    window.__dt = [];
    let last = performance.now();
    const tick = (n) => { window.__dt.push(n - last); last = n; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  const before = { fg: await layerX(page, 'foreground'), near: await layerX(page, 'bank'), water: await layerX(page, 'water') };
  const wb0 = await wallBox(page);
  await page.waitForTimeout(SAMPLE_MS);
  const after = { fg: await layerX(page, 'foreground'), near: await layerX(page, 'bank'), water: await layerX(page, 'water') };
  const wb1 = await wallBox(page);
  const { long, dt } = await page.evaluate(() => ({ long: window.__long, dt: window.__dt.slice(2) }));
  const sorted = [...dt].sort((a, b) => a - b);
  const pct = (p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
  const slow = dt.filter((d) => d > 25).length;
  const anims = await page.evaluate(() => document.getAnimations().length);
  console.log(`animations running: ${anims}`);
  console.log(`rAF over ${SAMPLE_MS} ms: ${dt.length} frames, median ${pct(0.5).toFixed(1)} ms, p95 ${pct(0.95).toFixed(1)} ms, max ${sorted.at(-1).toFixed(1)} ms, > 25 ms: ${slow}`);
  console.log(`long tasks (> 50 ms): ${long.length}${long.length ? ` (${long.map((d) => d.toFixed(0)).join(', ')} ms)` : ''}`);
  check(before.fg !== after.fg && before.near !== after.near && before.water !== after.water, 'layers move over time');
  check(wb0.x === wb1.x && wb0.y === wb1.y, 'window stays put');
  check(long.length === 0, 'no long tasks while animating');
  check(slow <= Math.ceil(dt.length * 0.02), 'rAF cadence: at most 2 % of frames over 25 ms');

  // Hidden tab: the document reports hidden, every animation must pause, and run again afterwards.
  const state = () => page.evaluate(() => {
    const layers = [...document.querySelectorAll('[data-layer]')];
    return {
      paused: layers.every((l) => getComputedStyle(l).animationPlayState.split(',').every((s) => s.trim() === 'paused')),
      running: layers.every((l) => getComputedStyle(l).animationPlayState.split(',').every((s) => s.trim() === 'running')),
      attr: document.querySelector('[data-train]').dataset.paused,
    };
  });
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(150); // let the pause reach the compositor
  const hidden = await state();
  const h0 = await layerX(page, 'foreground');
  await page.waitForTimeout(400);
  const h1 = await layerX(page, 'foreground');
  check(hidden.paused && hidden.attr === 'true', 'visibilitychange (hidden): all layer animations paused');
  check(h0 === h1, 'paused scene does not move');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const shown = await state();
  const s0 = await layerX(page, 'foreground');
  await page.waitForTimeout(300);
  check(shown.running && (await layerX(page, 'foreground')) !== s0, 'visibilitychange (visible): animations resume');

  // Off-screen: IntersectionObserver reports the window gone.
  await page.evaluate(() => { document.querySelector('[data-train]').style.display = 'none'; });
  await page.waitForTimeout(300);
  check((await page.evaluate(() => document.querySelector('[data-train]').dataset.paused)) === 'true', 'window off-screen: animations paused');
  await ctx.close();
}

// ---- reduced motion
{
  const { ctx, page } = await open({ reducedMotion: 'reduce' });
  await page.waitForTimeout(500);
  const n = await page.evaluate(() => document.getAnimations().length);
  const a = await layerX(page, 'foreground');
  await page.waitForTimeout(500);
  check(n === 0 && a === (await layerX(page, 'foreground')), `prefers-reduced-motion: no animations (${n}), scene static`);
  await page.screenshot({ path: `${OUT}/train.reduced.png` });
  await ctx.close();
}

await browser.close();
if (failures.length) {
  console.error(`\n${failures.length} failed:\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log('\nall checks passed');
