// End-to-end check of the on-device recognition (`?mode=scan`): synthetic documents with the ICAO 9303 specimen
// MRZ go through the gallery input, the data sheet (or the error state) is read back.
//   node scripts/scan-ocr.mjs [baseUrl]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const EXE = process.env.CHROMIUM ||
  `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1148/chrome-mac/Chromium.app/Contents/MacOS/Chromium`;
const base = process.argv[2] || 'http://localhost:5186/';

const TD3 = ['P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<', 'L898902C36UTO7408122F1204159ZE184226B<<<<<10'];
const TD1 = ['I<UTOD231458907<<<<<<<<<<<<<<<', '7408122F1204159UTO<<<<<<<<<<<6', 'ERIKSSON<<ANNA<MARIA<<<<<<<<<<'];
const CASES = [
  { name: 'passport, upright, 3000x2100', lines: TD3, w: 3000, h: 2100, page: 0.8, turn: 0, expect: 'ERIKSSON ANNA MARIA' },
  { name: 'passport, small in the scene', lines: TD3, w: 4000, h: 3000, page: 0.42, turn: 0, expect: 'ERIKSSON ANNA MARIA' },
  { name: 'passport, phone turned 90°', lines: TD3, w: 2100, h: 3000, page: 1.1, turn: 90, expect: 'ERIKSSON ANNA MARIA' },
  { name: 'ID card back (3 lines)', lines: TD1, w: 2400, h: 1600, page: 0.8, turn: 0, expect: 'ERIKSSON ANNA MARIA' },
  { name: 'no document', lines: [], w: 2000, h: 1500, page: 0.8, turn: 0, expect: null },
];

const b = await chromium.launch({ executablePath: EXE });
const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
let failed = 0;
for (const c of CASES) {
  const p = await ctx.newPage();
  if (process.env.VERBOSE) p.on('console', (m) => m.text().startsWith('[scan]') && console.log('     ', m.text().slice(0, 260)));
  await p.goto(`${base}?mode=scan&demo=1&ms=300`);
  await p.waitForSelector('button[aria-label="Сфотографировать"]');
  const bytes = await p.evaluate(async (c) => {
    const cv = document.createElement('canvas');
    cv.width = c.w; cv.height = c.h;
    const g = cv.getContext('2d');
    const bg = g.createLinearGradient(0, 0, c.w, c.h);
    bg.addColorStop(0, '#5a4a3c'); bg.addColorStop(1, '#2b2f36');
    g.fillStyle = bg; g.fillRect(0, 0, c.w, c.h);
    // the data page: 125 x 88 mm
    const pw = c.w * c.page, ph = pw * 88 / 125;
    g.translate(c.w / 2, c.h / 2);
    g.rotate((c.turn * Math.PI) / 180);
    g.rotate(0.012); // nobody holds it perfectly straight
    g.fillStyle = '#e9e6dc'; g.fillRect(-pw / 2, -ph / 2, pw, ph);
    g.fillStyle = '#8a8f98'; g.fillRect(-pw / 2 + pw * 0.05, -ph / 2 + ph * 0.18, pw * 0.26, ph * 0.5); // the portrait
    g.fillStyle = '#2a2a2a';
    g.font = `${ph * 0.035}px Helvetica, Arial, sans-serif`;
    ['Surname / Nom', 'ERIKSSON', 'Given names / Prenoms', 'ANNA MARIA', 'Nationality', 'UTOPIAN', 'Date of birth  12 AUG 1974'].forEach((t, i) =>
      g.fillText(t, -pw / 2 + pw * 0.36, -ph / 2 + ph * (0.2 + i * 0.07)));
    // the MRZ: monospace, 44 characters across ~92 % of the page
    const n = c.lines[0]?.length || 44;
    const size = (pw * 0.92) / n / 0.6;
    g.font = `bold ${size}px "Courier New", Courier, monospace`;
    c.lines.forEach((l, i) => g.fillText(l, -pw / 2 + pw * 0.04, ph / 2 - ph * 0.05 - (c.lines.length - 1 - i) * size * 1.25));
    const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.85));
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  }, c);
  const t0 = Date.now();
  await p.setInputFiles('input[type=file]', { name: 'doc.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(bytes) });
  const outcome = await Promise.race([
    p.waitForSelector('role=dialog[name="Данные документа"]', { timeout: 90000 }).then(() => 'result'),
    p.waitForSelector('role=alert', { timeout: 90000 }).then(() => 'error'),
  ]).catch(() => 'timeout');
  let got = null;
  if (outcome === 'result') {
    await p.waitForTimeout(600);
    got = await p.evaluate(() => document.querySelector('[role=dialog][aria-label="Данные документа"]').innerText.replace(/\n+/g, ' | '));
  }
  const pass = c.expect ? outcome === 'result' && got.includes(c.expect) : outcome === 'error';
  if (!pass) failed++;
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${c.name}  ->  ${outcome} in ${((Date.now() - t0) / 1000).toFixed(1)} s${got ? '\n      ' + got : ''}`);
  await p.close();
}
await b.close();
process.exit(failed ? 1 : 0);
