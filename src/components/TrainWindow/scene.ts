/*
 * Scene behind the train window: the Boom Gorge (Chu river, Kyrgyzstan), kept as quiet as the
 * airplane sky. Four layers only:
 *   ridges  far pale range with one snow tip
 *   slopes  the gorge wall: big ochre rock faces, one lit and one shaded side each
 *   water   the Chu: a blue band with a few light streaks
 *   track   our own track under the window: ballast, sleepers, two rails
 *
 * Every layer is a horizontally PERIODIC SVG strip (shapes repeat every `period`), period + glass
 * wide; CSS moves it by exactly one period per loop, so the loop is seamless. Inline SVG, because
 * the fills are CSS variables. Coordinates are scene px (glass 207 × 312, shown × 0.5705), drawn
 * PAD px larger on every side.
 *
 * Speeds follow the airplane clouds (cloudSky.ts: far 12, near 33 glass px/s). One scene px here is
 * 0.39 airplane glass px on screen, so 31 and 84 scene px/s look the same as those clouds.
 */

export const GLASS_W = 207;
export const GLASS_H = 312;
export const PAD = 6;

export type Layer = {
  id: string;
  /** Loop length, px. */
  period: number;
  /** Speed, scene px/s. */
  speed: number;
  /** Vertical extent in glass coordinates. */
  y0: number;
  y1: number;
  markup: string;
  /** Offset used when motion is reduced, so the still frame is composed. */
  still: number;
};

const f = (n: number) => String(Math.round(n * 10) / 10);
const tok = (name: string) => `var(--color-base-${name})`;
const path = (d: string, fill: string, opacity = 1) =>
  `<path d="${d}" style="fill:${fill}${opacity < 1 ? `;opacity:${opacity}` : ''}"/>`;
const tri = (a: [number, number], b: [number, number], c: [number, number]) =>
  `M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}L${f(c[0])} ${f(c[1])}Z`;
const rect = (x: number, y: number, w: number, h: number, r = 0) =>
  r
    ? `M${f(x + r)} ${f(y)}h${f(w - 2 * r)}a${f(r)} ${f(r)} 0 0 1 0 ${f(2 * r)}h${f(-(w - 2 * r))}a${f(r)} ${f(r)} 0 0 1 0 ${f(-2 * r)}z`
    : `M${f(x)} ${f(y)}h${f(w)}v${f(h)}h${f(-w)}z`;

/** Repeats x over every period the strip covers. */
const repeat = (x: number, halfWidth: number, period: number): number[] => {
  const out: number[] = [];
  for (let k = -1; x + k * period - halfWidth < period + GLASS_W + PAD; k++) {
    if (x + k * period + halfWidth > -PAD) out.push(x + k * period);
  }
  return out;
};

type Peak = { x: number; h: number; w: number; snow?: boolean };

/** A range of peaks: each a lit face (left of the ridge line) and a shaded face. */
function range(peaks: Peak[], period: number, base: number, lit: string, shade: string): string {
  let l = '';
  let s = '';
  let snow = '';
  for (const p of peaks) {
    for (const x of repeat(p.x, p.w / 2, period)) {
      const top: [number, number] = [x, base - p.h];
      const foot = x + p.w * 0.14; // where the ridge line reaches the base
      l += tri([x - p.w / 2, base], top, [foot, base]);
      s += tri(top, [x + p.w / 2, base], [foot, base]);
      if (p.snow) {
        const d = 16;
        const k = (p.w / 2 / p.h) * d;
        snow += tri([x - k, top[1] + d], top, [x + k * 0.55, top[1] + d]);
      }
    }
  }
  return path(l, lit) + path(s, shade) + (snow ? path(snow, tok('gray-0')) : '');
}

const HORIZON = 204; // far bank of the river
const WATER_BOTTOM = 258;
const BOTTOM = GLASS_H + PAD;

function ridges(): Layer {
  const period = 360;
  const peaks: Peak[] = [
    { x: 50, h: 96, w: 230 },
    { x: 190, h: 132, w: 250, snow: true },
    { x: 310, h: 84, w: 210 },
  ];
  return {
    id: 'ridges',
    period,
    speed: 14,
    y0: HORIZON - 140,
    y1: HORIZON,
    markup: range(peaks, period, HORIZON, 'var(--train-far-lit)', 'var(--train-far-shade)'),
    still: 120,
  };
}

function slopes(): Layer {
  const period = 520;
  const peaks: Peak[] = [
    { x: 80, h: 104, w: 330 },
    { x: 290, h: 62, w: 270 },
    { x: 440, h: 86, w: 300 },
  ];
  return {
    id: 'slopes',
    period,
    speed: 31,
    y0: HORIZON - 110,
    y1: HORIZON + 2,
    markup: range(peaks, period, HORIZON + 2, 'var(--train-rock-lit)', 'var(--train-rock-shade)'),
    still: 40,
  };
}

function water(): Layer {
  const period = 300;
  const w = period + GLASS_W + 2 * PAD;
  const streaks: [number, number, number][] = [
    [30, 222, 46],
    [150, 236, 30],
    [228, 216, 22],
    [96, 247, 38],
  ];
  let light = '';
  for (const [x, y, len] of streaks) for (const sx of repeat(x, len, period)) light += rect(sx, y, len, 2.4, 1.2);
  return {
    id: 'water',
    period,
    speed: 55,
    y0: HORIZON,
    y1: WATER_BOTTOM + 8,
    markup:
      path(rect(-PAD, HORIZON, w, WATER_BOTTOM + 8 - HORIZON), 'var(--train-water)') +
      path(rect(-PAD, HORIZON, w, 5), tok('black-alpha-8')) +
      path(light, tok('white-alpha-64')) +
      // the near bank: one quiet green line
      path(rect(-PAD, WATER_BOTTOM, w, 8), 'var(--train-bank)'),
    still: 60,
  };
}

function track(): Layer {
  const period = 44; // sleeper spacing
  const w = period + GLASS_W + 2 * PAD;
  const top = WATER_BOTTOM + 8;
  const railA = top + 14;
  const railB = top + 36;
  let sleepers = '';
  for (let x = -PAD - 6; x < w; x += period) sleepers += rect(x, railA - 5, 12, railB - railA + 15, 0);
  const rail = (y: number) => path(rect(-PAD, y, w, 4.5), tok('gray-600')) + path(rect(-PAD, y, w, 1.4), tok('gray-300'));
  return {
    id: 'track',
    period,
    speed: 84,
    y0: top,
    y1: BOTTOM,
    markup: path(rect(-PAD, top, w, BOTTOM - top), tok('gray-250')) + path(sleepers, tok('gray-400')) + rail(railA) + rail(railB),
    still: 10,
  };
}

export function buildScene(): Layer[] {
  return [ridges(), slopes(), water(), track()];
}
