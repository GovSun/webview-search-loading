import type { Worker } from 'tesseract.js';
import { mrzLines, readMrz, type DocumentData } from './mrz';

/**
 * Recognition on the device: Tesseract (WebAssembly) reads the photo, `readMrz` finds and checks the MRZ.
 * The photo never leaves the phone. The engine (~4 MB, from the jsDelivr CDN) and the MRZ model (1.5 MB, served
 * with the page) are fetched on first use and cached by the browser; `warmUp()` starts that while the user is
 * still aiming. For production host the engine next to the page as well (`workerPath`, `corePath`).
 */
let workerPromise: Promise<Worker> | null = null;

function getWorker(): Promise<Worker> {
  workerPromise ??= (async () => {
    const { createWorker } = await import('tesseract.js');
    // `mrz`: a model trained on OCR-B, the MRZ font (public/ocr/). It knows only A–Z, 0–9 and «<».
    const worker = await createWorker('mrz', 1, { langPath: new URL('ocr/', document.baseURI).href, gzip: false });
    return worker;
  })();
  // a failed download must not poison the next attempt
  workerPromise.catch(() => (workerPromise = null));
  return workerPromise;
}

/** Starts loading the engine and the model. Safe to call many times. */
export function warmUp() {
  getWorker().catch(() => undefined);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image'));
    img.src = src;
  });
}

type Crop = { x: number; y: number; w: number; h: number };

/**
 * A grey, contrast-stretched copy of a part of the photo, turned by 0 / 90 / 180 / 270° and scaled so that its
 * long side is `side` px: MRZ letters need about 20 px of height to be read reliably.
 */
function render(img: HTMLImageElement, crop: Crop, turn: 0 | 90 | 180 | 270, side: number): HTMLCanvasElement {
  const sw = img.naturalWidth * crop.w;
  const sh = img.naturalHeight * crop.h;
  const k = side / Math.max(sw, sh);
  const w = Math.round(sw * k);
  const h = Math.round(sh * k);
  const c = document.createElement('canvas');
  const swap = turn === 90 || turn === 270;
  c.width = swap ? h : w;
  c.height = swap ? w : h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.translate(c.width / 2, c.height / 2);
  g.rotate((turn * Math.PI) / 180);
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, img.naturalWidth * crop.x, img.naturalHeight * crop.y, sw, sh, -w / 2, -h / 2, w, h);

  const data = g.getImageData(0, 0, c.width, c.height);
  const px = data.data;
  const hist = new Uint32Array(256);
  for (let i = 0; i < px.length; i += 4) {
    const v = (px[i] * 77 + px[i + 1] * 150 + px[i + 2] * 29) >> 8;
    px[i] = v;
    hist[v]++;
  }
  // stretch between the 2nd and the 98th percentile
  const total = px.length / 4;
  let lo = 0;
  let hi = 255;
  for (let s = 0; lo < 255 && (s += hist[lo]) < total * 0.02; lo++);
  for (let s = 0; hi > 0 && (s += hist[hi]) < total * 0.02; hi--);
  const span = Math.max(1, hi - lo);
  for (let i = 0; i < px.length; i += 4) {
    const v = Math.max(0, Math.min(255, ((px[i] - lo) * 255) / span));
    px[i] = px[i + 1] = px[i + 2] = v;
  }
  g.putImageData(data, 0, 0);
  return c;
}

const FULL: Crop = { x: 0, y: 0, w: 1, h: 1 };

/** What to try, cheapest and likeliest first. The first attempt that yields a valid MRZ wins. */
const ATTEMPTS: { crop: Crop; turn: 0 | 90 | 180 | 270; side: number; psm: string }[] = [
  { crop: FULL, turn: 0, side: 2000, psm: '6' },
  { crop: { x: 0, y: 0.45, w: 1, h: 0.55 }, turn: 0, side: 2400, psm: '6' }, // the lower part, larger: the MRZ of a page held upright
  { crop: FULL, turn: 0, side: 2800, psm: '11' }, // sparse text: a small document in a big scene
  { crop: FULL, turn: 90, side: 2000, psm: '6' }, // the phone was turned
  { crop: FULL, turn: 270, side: 2000, psm: '6' },
  { crop: FULL, turn: 180, side: 2000, psm: '6' },
];

export type RecognizeResult = { data: DocumentData | null; attempts: number; ms: number };

/** Reads the document on the photo. Resolves with `data: null` when no valid MRZ is found or time runs out. */
export async function recognize(src: string, { timeoutMs = 20000, signal }: { timeoutMs?: number; signal?: AbortSignal } = {}): Promise<RecognizeResult> {
  const started = performance.now();
  const done = (data: DocumentData | null, attempts: number): RecognizeResult => ({ data, attempts, ms: Math.round(performance.now() - started) });
  const [worker, img] = await Promise.all([getWorker(), loadImage(src)]);
  let n = 0;
  for (const a of ATTEMPTS) {
    if (signal?.aborted || performance.now() - started > timeoutMs) break;
    n++;
    await worker.setParameters({ tessedit_pageseg_mode: a.psm as never });
    const { data } = await worker.recognize(render(img, a.crop, a.turn, a.side));
    if (import.meta.env.DEV) console.debug(`[scan] attempt ${n} turn ${a.turn} psm ${a.psm}:`, mrzLines(data.text));
    const found = readMrz(data.text);
    if (found) return done(found, n);
  }
  return done(null, n);
}
