// Screenshot of the airplane screen at 360x800 in reduced-motion (a deterministic still frame).
//   node scripts/shot-plane.mjs <out.png> [url]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const EXE = process.env.CHROMIUM ||
  `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1148/chrome-mac/Chromium.app/Contents/MacOS/Chromium`;
const [out, url = 'http://localhost:5173/'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: EXE });
const ctx = await b.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
const p = await ctx.newPage();
await p.goto(url);
await p.waitForSelector('canvas[data-ready="true"]');
await p.evaluate(() => document.fonts.ready);
await p.waitForTimeout(800);
await p.screenshot({ path: out });
await b.close();
