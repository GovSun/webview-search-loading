// Screenshots of every state of the passport scan (`?mode=scan`) at 393 x 852, the Figma frame.
//   node scripts/scan-shot.mjs [outDir] [baseUrl]
// States: camera, torch on, scanning (landscape / portrait / square / panorama), error, data sheet.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const EXE = process.env.CHROMIUM ||
  `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1148/chrome-mac/Chromium.app/Contents/MacOS/Chromium`;
const [out = 'design/scan/shots', base = 'http://localhost:5186/'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: EXE });
const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const errors = [];
async function open(q) {
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await p.goto(`${base}?mode=scan&demo=1&${q}`);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForSelector('button[aria-label="Сфотографировать"]');
  await p.waitForTimeout(700);
  return p;
}
const shoot = (p) => p.click('button[aria-label="Сфотографировать"]');

let p = await open('ms=60000');
await p.screenshot({ path: `${out}/1-camera.png` });
await p.click('button[aria-label="Фонарик"]');
await p.waitForTimeout(400);
await p.screenshot({ path: `${out}/2-torch.png` });
await p.close();

for (const [name, q] of [['3-scan-landscape', 'ms=60000'], ['4-scan-portrait', 'ms=60000&sample=portrait']]) {
  p = await open(q);
  await shoot(p);
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${out}/${name}.png` });
  await p.close();
}

// any proportion from the gallery: generated files of the given size
for (const [name, w, h] of [['5-scan-square', 900, 900], ['6-scan-panorama', 2400, 800], ['7-scan-tall', 700, 2000]]) {
  p = await open('ms=60000');
  const buf = await p.evaluate(async ([w, h]) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#9fb4c8'); gr.addColorStop(1, '#5b6b7c');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e9edf2'; g.fillRect(w * 0.2, h * 0.2, w * 0.6, h * 0.6);
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  }, [w, h]);
  await p.setInputFiles('input[type=file]', { name: 'doc.png', mimeType: 'image/png', buffer: Buffer.from(buf) });
  await p.waitForTimeout(1500);
  const box = await p.evaluate(() => { const r = document.querySelector('img[alt="Снимок документа"]').parentElement.getBoundingClientRect(); return [r.width, r.height, r.top].map(Math.round); });
  console.log(name, `${w}x${h} -> box`, box.join(' x '));
  await p.screenshot({ path: `${out}/${name}.png` });
  await p.close();
}

p = await open('ms=900&result=error&sample=portrait');
await shoot(p);
await p.waitForTimeout(2200);
await p.screenshot({ path: `${out}/8-error.png` });
await p.close();

p = await open('ms=900');
await shoot(p);
await p.waitForTimeout(2600);
await p.screenshot({ path: `${out}/9-result.png` });
await p.close();

console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
await b.close();
