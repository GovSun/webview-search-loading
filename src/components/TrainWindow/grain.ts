/**
 * Paper grain, drawn once: a 128 px tile of light and dark specks with random strength, rendered on
 * a canvas and handed to CSS as a data-URI PNG (no file in the bundle). Plain alpha, no blend modes,
 * so it costs nothing to composite over the moving scene.
 */
let cached: string | null | undefined;

export function grainUrl(): string | null {
  if (cached !== undefined) return cached;
  cached = null;
  try {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return cached;
    const img = ctx.createImageData(size, size);
    let a = 0x9e3779b9;
    const rnd = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    for (let i = 0; i < size * size; i++) {
      const light = rnd() < 0.5;
      const v = light ? 255 : 27; // DS white and black/950
      img.data[i * 4] = v;
      img.data[i * 4 + 1] = v;
      img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = Math.round(Math.pow(rnd(), 1.6) * 255);
    }
    ctx.putImageData(img, 0, 0);
    cached = `url(${canvas.toDataURL('image/png')})`;
  } catch {
    cached = null;
  }
  return cached;
}
