import { shadeGeometry } from '../PlaneWindow/Shade';

/*
 * Train window in Figma px (--u, 1.2 css px, as the porthole). Same construction as PlaneWindow:
 * frame, rim, glass at the porthole's offsets, only the glass is bigger and every contour is a
 * rounded rectangle (scripts/train-window.py draws frame.svg, rim.svg and glass-mask.svg).
 * Keep these numbers in sync with that script.
 */
export const GLASS_U = { w: 112, h: 138.667, r: 31 };
const PORTHOLE_GLASS = { w: 70.0864, h: 91.5712 };
const DW = GLASS_U.w - PORTHOLE_GLASS.w;
const DH = GLASS_U.h - PORTHOLE_GLASS.h;

/** Box of the whole window: the porthole's 109.856 × 148 grown by the glass difference. */
export const BOX_U = { w: 109.856 + DW, h: 148 + DH };
export const FRAME_U = { w: 108.547 + DW, h: 144.529 + DH };
export const RIM_U = { w: 84.1197 + DW, h: 111.908 + DH };

const C = 0.5522847;
const f = (v: number) => String(Math.round(v * 10000) / 10000);

/** Rounded rectangle, straight sides (the same path the script writes into the SVGs). */
function roundedRect(x0: number, y0: number, x1: number, y1: number, radius: number) {
  const r = Math.min(radius, (x1 - x0) / 2, (y1 - y0) / 2);
  const k = C * r;
  return (
    `M${f(x0 + r)} ${f(y0)}L${f(x1 - r)} ${f(y0)}C${f(x1 - r + k)} ${f(y0)} ${f(x1)} ${f(y0 + r - k)} ${f(x1)} ${f(y0 + r)}` +
    `L${f(x1)} ${f(y1 - r)}C${f(x1)} ${f(y1 - r + k)} ${f(x1 - r + k)} ${f(y1)} ${f(x1 - r)} ${f(y1)}` +
    `L${f(x0 + r)} ${f(y1)}C${f(x0 + r - k)} ${f(y1)} ${f(x0)} ${f(y1 - r + k)} ${f(x0)} ${f(y1 - r)}` +
    `L${f(x0)} ${f(y0 + r)}C${f(x0)} ${f(y0 + r - k)} ${f(x0 + r - k)} ${f(y0)} ${f(x0 + r)} ${f(y0)}Z`
  );
}

// «Край ободка» and the inset 1.11 inside it, in rim units; radius is concentric with the glass.
const RIM_R = GLASS_U.r + 19.884 - 12.866 - 0.2861;
export const TRAIN_SHADE = shadeGeometry(
  RIM_U.w,
  RIM_U.h,
  roundedRect(0.2861, 0.2861, 83.8336 + DW, 111.622 + DH, RIM_R),
  roundedRect(1.397, 1.406, 82.723 + DW, 110.502 + DH, RIM_R - 1.11),
);

/** How far the closed shade is lowered: the rest position shows 15.7 of it below the rim top. */
export const SHADE_TRAVEL = Math.round((RIM_U.h - 15.7) * 100) / 100;
