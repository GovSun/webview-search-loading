/**
 * How a photo of any proportion sits on the «Сканируем документ» screen.
 *
 * Figma has two boxes: landscape 300 × 226 (4:3, top 224) and portrait 280 × 400 (7:10, top 158) on a 393 × 852 frame.
 * Everything else is fitted between them: the box keeps the photo's own ratio, clamped to [7:10 … 4:3], and the photo
 * covers it. So a 4:3 and a 3:4 shot land exactly on the mock-ups, a square one gets a square box, and only extreme
 * shapes (a panorama, a long screenshot) are cropped — from the centre, where the document is.
 */
export const BOX = { maxW: 300, maxH: 400, minRatio: 280 / 400, maxRatio: 300 / 226, slotTop: 158 } as const;

export type Fit = { width: number; height: number; top: number; orientation: 'landscape' | 'portrait' | 'square'; cropped: boolean };

export function fitPhoto(naturalW: number, naturalH: number, scale = 1): Fit {
  const raw = naturalW > 0 && naturalH > 0 ? naturalW / naturalH : BOX.maxRatio;
  const ratio = Math.min(BOX.maxRatio, Math.max(BOX.minRatio, raw));
  // portrait boxes are 280 wide in Figma, landscape ones 300: interpolate the width cap between the two ratios
  const t = (ratio - BOX.minRatio) / (BOX.maxRatio - BOX.minRatio);
  const capW = 280 + 20 * t;
  let width = capW;
  let height = width / ratio;
  if (height > BOX.maxH) {
    height = BOX.maxH;
    width = height * ratio;
  }
  // Figma: a 400-high box starts at 158, a 226-high one at 224 — a shorter photo sits a bit above the middle of the slot
  const top = BOX.slotTop + (BOX.maxH - height) * (66 / 174);
  return {
    width: Math.round(width * scale),
    height: Math.round(height * scale),
    top: Math.round(top * scale),
    orientation: raw > 1.05 ? 'landscape' : raw < 0.95 ? 'portrait' : 'square',
    cropped: Math.abs(raw - ratio) > 0.01,
  };
}
