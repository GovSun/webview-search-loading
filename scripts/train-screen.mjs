// The train results screen next to the Figma render (design/train/results-865-116355.png).
//   node scripts/train-screen.mjs      → test-results/train/screen.png (app | Figma | diff)
import { chromium } from 'playwright-core';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';
import fs from 'node:fs';

const EXE =
  process.env.CHROMIUM ||
  `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1148/chrome-mac/Chromium.app/Contents/MacOS/Chromium`;
const BASE = process.env.BASE || 'http://localhost:5173/';
const OUT = 'test-results/train';
fs.mkdirSync(OUT, { recursive: true });

const b = await chromium.launch({ executablePath: EXE });
// A desktop viewport shows the 393 × 852 frame with the status-bar and home-indicator mocks.
const ctx = await b.newContext({ viewport: { width: 700, height: 960 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
const page = await ctx.newPage();
await page.goto(`${BASE}?mode=train`);
await page.waitForSelector('[data-train]');
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(600);
const dev = await page.evaluate(() => {
  const r = document.querySelector('[data-train]').closest('div[class*="device"]').getBoundingClientRect();
  return { x: r.x, y: r.y, width: r.width, height: r.height };
});
const app = PNG.sync.read(await page.screenshot({ clip: dev }));
const ref = PNG.sync.read(fs.readFileSync('design/train/results-865-116355.png'));
// compare the header (top 190 px), where the Figma frame has content
const H = 190;
const diff = new PNG({ width: 393, height: H });
const crop = (p) => { const o = new PNG({ width: 393, height: H }); PNG.bitblt(p, o, 0, 0, 393, H, 0, 0); return o; };
const a = crop(app), r = crop(ref);
const bad = pixelmatch(a.data, r.data, diff.data, 393, H, { threshold: 0.15 });
console.log(`header mismatch: ${((bad / (393 * H)) * 100).toFixed(2)} %`);
const side = new PNG({ width: 393 * 3 + 20, height: 852 });
side.data.fill(255);
PNG.bitblt(app, side, 0, 0, 393, 852, 0, 0);
PNG.bitblt(ref, side, 0, 0, 393, 852, 403, 0);
PNG.bitblt(diff, side, 0, 0, 393, H, 806, 0);
fs.writeFileSync(`${OUT}/screen.png`, PNG.sync.write(side));
await b.close();
