/*
 * Procedural scene behind the train window: the Boom Gorge (Chu river, Kyrgyzstan).
 *
 * Every layer is a horizontally PERIODIC SVG strip: all silhouettes are functions of x modulo the
 * layer period, and every item that reaches over the seam is drawn on both sides of it. The strip is
 * period + glass width wide; CSS moves it by exactly one period per loop, so the loop is seamless.
 * Output is markup (a string of <path> per tone), rendered once inside an inline <svg>. Inline, not
 * a data-URI background, because the fills are DS variables (`var(--color-base-*)`) and a
 * background image cannot read CSS variables.
 *
 * Coordinates are glass pixels (0,0 = glass top-left, 252 × 312). The scene is drawn PAD px larger on
 * every side so the car's sway never shows an edge.
 *
 * Winding: every polygon is clockwise on screen and every ellipse uses sweep 1 (clockwise), so
 * overlapping sub-paths of one tone never cancel under the non-zero rule.
 */

export const GLASS_W = 252;
export const GLASS_H = 312;
export const PAD = 6;

export type Layer = {
  id: string;
  /** Loop length, px. */
  period: number;
  /** Speed at the design width, px/s. */
  speed: number;
  /** Vertical extent in glass coordinates. */
  y0: number;
  y1: number;
  markup: string;
  /** Offset used when motion is reduced, so the still frame is composed. */
  still: number;
  /** Opacity pulse for shimmering layers. */
  pulse?: { dur: number; delay: number };
};

// ---------------------------------------------------------------- helpers

function rngFrom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rng = () => number;
const between = (r: Rng, a: number, b: number) => a + (b - a) * r();
const mod = (n: number, m: number) => ((n % m) + m) % m;
const f = (n: number) => String(Math.round(n * 10) / 10);

const ell = (cx: number, cy: number, rx: number, ry: number) =>
  `M${f(cx - rx)} ${f(cy)}a${f(rx)} ${f(ry)} 0 1 1 ${f(2 * rx)} 0a${f(rx)} ${f(ry)} 0 1 1 ${f(-2 * rx)} 0z`;

const poly = (pts: ReadonlyArray<readonly [number, number]>) =>
  `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`;

const rect = (x: number, y: number, w: number, h: number) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);

/** Rounded rectangle, clockwise. */
const rrect = (x: number, y: number, w: number, h: number, r: number) =>
  `M${f(x + r)} ${f(y)}H${f(x + w - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + w)} ${f(y + r)}V${f(y + h - r)}` +
  `A${f(r)} ${f(r)} 0 0 1 ${f(x + w - r)} ${f(y + h)}H${f(x + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x)} ${f(y + h - r)}` +
  `V${f(y + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(y)}Z`;

const tok = (name: string) => `var(--color-base-${name})`;
const ROCK = {
  light: 'var(--train-rock-light)',
  mid: 'var(--train-rock-mid)',
  dark: 'var(--train-rock-dark)',
  scree: 'var(--train-rock-scree)',
};

/** One strip: tone buckets drawn in declaration order, each bucket one <path>. */
class Strip {
  readonly lo = -PAD;
  readonly hi: number;
  private readonly buckets = new Map<string, { style: string; d: string[]; group: boolean }>();
  private defs = '';

  constructor(readonly period: number) {
    this.hi = period + GLASS_W + PAD;
  }

  /**
   * Declares a tone. A `group` tone holds separate elements (each its own gradient box, for
   * soft-edged shapes); the others merge every shape into one <path>.
   */
  tone(key: string, style: string, group = false) {
    if (!this.buckets.has(key)) this.buckets.set(key, { style, d: [], group });
  }

  def(markup: string) {
    this.defs += markup;
  }

  /** A path that is already placed in strip coordinates (spans the whole strip). */
  raw(key: string, d: string) {
    this.buckets.get(key)!.d.push(d);
  }

  /**
   * An item whose base position lies in [0, period): drawn once for every period copy that
   * touches the strip, so what leaves on one side of the seam enters on the other.
   * `xa`/`xb` bound the item in base coordinates; `build(dx)` returns its path shifted by dx.
   */
  item(key: string, xa: number, xb: number, build: (dx: number) => string) {
    const bucket = this.buckets.get(key)!;
    for (const k of [-1, 0, 1]) {
      const dx = k * this.period;
      if (xb + dx > this.lo && xa + dx < this.hi) bucket.d.push(build(dx));
    }
  }

  markup(): string {
    let out = this.defs ? `<defs>${this.defs}</defs>` : '';
    for (const { style, d, group } of this.buckets.values()) {
      if (!d.length) continue;
      out += group ? `<g>${d.join('')}</g>` : `<path style="${style}" d="${d.join('')}"/>`;
    }
    return out;
  }
}

/** A soft-edged column: its own element, so the gradient spans just this shape. */
const column = (x: number, y: number, w: number, h: number, gradient: string) =>
  `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" style="fill:url(#${gradient})"/>`;

const fill = (color: string, opacity = 1) => `fill:${color}${opacity < 1 ? `;opacity:${opacity}` : ''}`;
const stroke = (color: string, w: number, opacity = 1) =>
  `fill:none;stroke:${color};stroke-width:${w};stroke-linecap:round${opacity < 1 ? `;opacity:${opacity}` : ''}`;
const stop = (offset: number, color: string, opacity = 1) =>
  `<stop offset="${offset}" style="stop-color:${color};stop-opacity:${opacity}"/>`;

// ---------------------------------------------------------------- mountains

type Range = {
  count: number;
  /** Peak and valley vertices for index i (any integer; wraps with the period). */
  peak: (i: number) => [number, number];
  valley: (i: number) => [number, number];
};

/**
 * A periodic range: `count` peaks of uneven height and spacing, a valley before each one. Peak i sits
 * between valley i and valley i + 1; everything wraps by the period.
 */
function range(r: Rng, period: number, count: number, peakY: [number, number], valleyY: [number, number]): Range {
  const slot = period / count;
  const xp = Array.from({ length: count }, (_, i) => (i + 0.5 + between(r, -0.28, 0.28)) * slot);
  const yp = Array.from({ length: count }, () => between(r, peakY[0], peakY[1]));
  const xvBase = Array.from({ length: count }, (_, i) => (xp[mod(i - 1, count)]! + (i === 0 ? -period : 0) + xp[i]!) / 2);
  const xv = xvBase.map((x) => x + between(r, -slot * 0.12, slot * 0.12));
  const yv = Array.from({ length: count }, () => between(r, valleyY[0], valleyY[1]));
  const wrap = (arr: number[], i: number) => arr[mod(i, count)]! + Math.floor(i / count) * period;
  return {
    count,
    peak: (i) => [wrap(xp, i), yp[mod(i, count)]!],
    valley: (i) => [wrap(xv, i), yv[mod(i, count)]!],
  };
}

/** The silhouette of a range: valleys and peaks with a slightly rounded tip, across the strip. */
function silhouette(st: Strip, key: string, rg: Range, base: number) {
  const pts: Array<[number, number]> = [];
  const first = -2;
  let i = first;
  for (; rg.valley(i)[0] < st.hi + 40; i++) {
    pts.push(rg.valley(i));
    const [x, y] = rg.peak(i);
    pts.push([x - 3, y + 2.4], [x, y], [x + 3, y + 2.4]);
  }
  pts.push(rg.valley(i));
  const a = pts[0]!;
  const z = pts[pts.length - 1]!;
  st.raw(key, poly([[a[0], base], ...pts, [z[0], base]]));
}

/** Flank x at height y between a valley and the apex. */
const flankX = (v: [number, number], a: [number, number], y: number) => v[0] + ((a[0] - v[0]) * (v[1] - y)) / (v[1] - a[1]);

type Faces = { shade: string; facetLit?: string; facetShade?: string; snow?: { lit: string; shade: string; below: number } };

/**
 * Light from the upper left: every peak is split by a ridge line from its apex to the foot, the left
 * part keeps the lit tone of the silhouette, the right part is the shadow face. 1-2 narrow facet
 * wedges break each face up; high peaks get a snow cap in the same two tones.
 */
function faces(st: Strip, r: Rng, rg: Range, base: number, tones: Faces) {
  for (let i = 0; i < rg.count; i++) {
    const vl = rg.valley(i);
    const [ax, ay] = rg.peak(i);
    const vr = rg.valley(i + 1);
    const d = between(r, 3, 12);
    const apex: [number, number] = [ax, ay];
    // shadow face
    st.item(tones.shade, vl[0], vr[0], (dx) =>
      poly([[ax + dx, ay], [ax + 3 + dx, ay + 2.4], [vr[0] + dx, vr[1]], [vr[0] + dx, base], [ax + d + dx, base]]),
    );
    // facet lines: a narrow wedge hanging from the left flank, one from the right flank
    if (tones.facetLit) {
      const t = between(r, 0.3, 0.6);
      const sy = vl[1] + (ay - vl[1]) * t;
      const sx = flankX(vl, apex, sy);
      const len = between(r, 26, 58);
      const ex = sx + (ax + d - sx) * between(r, 0.35, 0.6);
      st.item(tones.facetLit, sx - 4, ex + 4, (dx) => poly([[sx + dx, sy], [sx + 5 + dx, sy - 3], [ex + dx, sy + len]]));
    }
    if (tones.facetShade) {
      const t = between(r, 0.25, 0.55);
      const sy = vr[1] + (ay - vr[1]) * t;
      const sx = vr[0] + (ax - vr[0]) * ((vr[1] - sy) / (vr[1] - ay));
      const len = between(r, 22, 50);
      st.item(tones.facetShade, sx - 6, sx + 14, (dx) => poly([[sx + dx, sy], [sx + 6 + dx, sy + 2], [sx + 3 + dx, sy + len]]));
    }
    if (tones.snow && ay < tones.snow.below) {
      const h = between(r, 12, 20);
      const yb = ay + h;
      const xl = flankX(vl, apex, yb);
      const xr = vr[0] + (ax - vr[0]) * ((vr[1] - yb) / (vr[1] - ay));
      const xm = ax + d * (h / (base - ay));
      const zig = (a: number, b: number): Array<[number, number]> => {
        const n = 3;
        return Array.from({ length: n + 1 }, (_, k) => [a + ((b - a) * k) / n, yb - (k % 2 === 0 ? 0 : h * 0.3)] as [number, number]);
      };
      st.item(tones.snow.lit, xl, xm, (dx) =>
        poly([[ax + dx, ay], [xm + dx, yb], ...zig(xm, xl).map(([x, y]) => [x + dx, y] as [number, number])]),
      );
      st.item(tones.snow.shade, xm, xr, (dx) =>
        poly([[ax + dx, ay], [xr + dx, yb], ...zig(xr, xm).map(([x, y]) => [x + dx, y] as [number, number])]),
      );
    }
  }
}

// ---------------------------------------------------------------- layers

function clouds(): Layer {
  const P = 720;
  const r = rngFrom(11);
  const st = new Strip(P);
  st.tone('body', fill(tok('white-alpha-90')));
  st.tone('under', fill(tok('blue-100'), 0.95));
  const list = [
    { x: 96, y: 64, w: 92 },
    { x: 330, y: 40, w: 70 },
    { x: 560, y: 80, w: 112 },
  ];
  for (const c of list) {
    const x = c.x + between(r, -14, 14);
    const { y, w } = c;
    st.item('body', x - w / 2, x + w / 2, (dx) =>
      [
        rrect(x - w / 2 + dx, y - 9, w, 9, 4.5),
        ell(x - 0.22 * w + dx, y - 10, 0.15 * w, 0.15 * w),
        ell(x + 0.03 * w + dx, y - 16, 0.2 * w, 0.2 * w),
        ell(x + 0.28 * w + dx, y - 10, 0.13 * w, 0.13 * w),
      ].join(''),
    );
    st.item('under', x - w / 2, x + w / 2, (dx) => rrect(x - w / 2 + 2 + dx, y - 4.5, w - 4, 4.5, 2.2));
  }
  return { id: 'clouds', period: P, speed: 4, y0: 10, y1: 100, markup: st.markup(), still: 40 };
}


function ridges(): Layer {
  // Far range: cool grey-blue with snow caps. Peaks reach 25-35 % of the glass height.
  const P = 960;
  const r = rngFrom(23);
  const st = new Strip(P);
  const base = 214;
  st.tone('lit', fill(tok('gray-250')));
  st.tone('shade', fill(tok('gray-400'), 0.9));
  st.tone('facetLit', fill(tok('gray-300'), 0.8));
  st.tone('facetShade', fill(tok('gray-500'), 0.35));
  st.tone('snowLit', fill(tok('white')));
  st.tone('snowShade', fill(tok('blue-100')));
  st.tone('haze', fill(tok('blue-100'), 0.3));
  const rg = range(r, P, 5, [80, 110], [132, 156]);
  silhouette(st, 'lit', rg, base);
  faces(st, r, rg, base, { shade: 'shade', facetLit: 'facetLit', facetShade: 'facetShade', snow: { lit: 'snowLit', shade: 'snowShade', below: 108 } });
  silhouette(st, 'haze', rg, base);
  return { id: 'ridges', period: P, speed: 8, y0: 74, y1: base, markup: st.markup(), still: 120 };
}

function middle(): Layer {
  // Middle range: warm rock, light from the upper left.
  const P = 1200;
  const r = rngFrom(31);
  const st = new Strip(P);
  const base = 204;
  st.tone('lit', fill(ROCK.light));
  st.tone('shade', fill(ROCK.mid));
  st.tone('facetLit', fill(ROCK.mid, 0.55));
  st.tone('facetShade', fill(ROCK.dark, 0.45));
  st.tone('haze', fill(tok('blue-100'), 0.26));
  const rg = range(r, P, 6, [98, 138], [150, 176]);
  silhouette(st, 'lit', rg, base);
  faces(st, r, rg, base, { shade: 'shade', facetLit: 'facetLit', facetShade: 'facetShade' });
  silhouette(st, 'haze', rg, base);
  return { id: 'slopes-far', period: P, speed: 15, y0: 92, y1: base, markup: st.markup(), still: 260 };
}

function nearSlope(): Layer {
  // Near slope, rock-mid / dark, with scree fans and scrub at its foot.
  const P = 1008;
  const r = rngFrom(37);
  const st = new Strip(P);
  const base = WATER_TOP + 6;
  st.def(`<linearGradient id="trd" x1="0" y1="0" x2="0" y2="1">${stop(0, tok('black-alpha-2'), 0)}${stop(1, tok('black-alpha-24'))}</linearGradient>`);
  st.tone('lit', fill(ROCK.mid));
  st.tone('shade', fill(ROCK.dark));
  st.tone('facetLit', fill(ROCK.light, 0.35));
  st.tone('facetShade', fill(tok('black-alpha-20')));
  st.tone('scree', fill(ROCK.scree, 0.8));
  st.tone('screeShade', fill(ROCK.mid, 0.6));
  st.tone('scrubA', fill(tok('teal-600'), 0.6));
  st.tone('scrubB', fill(tok('green-700'), 0.6));
  st.tone('scrubLit', fill(tok('green-400'), 0.3));
  st.tone('depth', 'fill:url(#trd)');
  st.tone('foot', fill(tok('teal-600'), 0.75));
  const rg = range(r, P, 5, [128, 160], [172, 184]);
  silhouette(st, 'lit', rg, base);
  faces(st, r, rg, base, { shade: 'shade', facetLit: 'facetLit', facetShade: 'facetShade' });
  // A few scree fans (apex up, spilling to the water) with a shaded half.
  for (let x = r() * 150; x < P; x += between(r, 150, 260)) {
    const h = between(r, 20, 36);
    const hw = between(r, 24, 40);
    st.item('scree', x - hw, x + hw, (dx) => poly([[x + dx, base - h], [x + hw + dx, base + 2], [x - hw + dx, base + 2]]));
    st.item('screeShade', x - hw, x + hw, (dx) => poly([[x + dx, base - h], [x + hw + dx, base + 2], [x + hw * 0.15 + dx, base + 2]]));
  }
  // Olive scrub patches at the base of the slope.
  for (let x = r() * 40; x < P; x += between(r, 40, 85)) {
    const cy = base - between(r, 4, 26);
    const parts = Array.from({ length: 4 }, () => [x + between(r, -14, 14), cy + between(r, -5, 5), between(r, 5, 10), between(r, 3.5, 6.5)] as const);
    const key = r() < 0.55 ? 'scrubA' : 'scrubB';
    st.item(key, x - 26, x + 26, (dx) => parts.map(([cx, cy2, rx, ry]) => ell(cx + dx, cy2, rx, ry)).join(''));
    st.item('scrubLit', x - 26, x + 26, (dx) => parts.map(([cx, cy2, rx, ry]) => ell(cx + dx - rx * 0.25, cy2 - ry * 0.4, rx * 0.55, ry * 0.5)).join(''));
  }
  for (let x = 0; x < P; x += between(r, 9, 16)) {
    const rx = between(r, 7, 12);
    st.item('foot', x - rx, x + rx, (dx) => ell(x + dx, base - 1, rx, between(r, 3.5, 6)));
  }
  st.raw('depth', rect(st.lo, base - 50, st.hi - st.lo, 54));
  return { id: 'slopes-near', period: P, speed: 24, y0: 122, y1: base + 4, markup: st.markup(), still: 330 };
}

// The river: a narrow mountain river seen from above, 48 px of 312 (15 %).
const WATER_TOP = 190;
const WATER_BOTTOM = 238;

function water(): Layer {
  const P = 900;
  const r = rngFrom(41);
  const st = new Strip(P);
  st.def(
    `<linearGradient id="trw" x1="0" y1="0" x2="0" y2="1">${stop(0, tok('cyan-500'))}${stop(1, tok('teal-600'), 0.85)}</linearGradient>` +
      `<linearGradient id="trm" x1="0" y1="0" x2="0" y2="1">${stop(0, tok('white-alpha-50'))}${stop(0.6, tok('white-alpha-24'))}${stop(1, tok('white-alpha-12'))}</linearGradient>` +
      `<linearGradient id="trs" x1="0" y1="0" x2="0" y2="1">${stop(0, tok('black-alpha-50'))}${stop(1, tok('black-alpha-2'), 0)}</linearGradient>`,
  );
  st.tone('body', 'fill:url(#trw)');
  st.tone('milk', 'fill:url(#trm)');
  st.tone('bankShade', 'fill:url(#trs)');
  st.tone('light', fill(tok('white-alpha-24')));
  st.tone('deep', fill(tok('teal-600'), 0.3));
  st.tone('wash', fill(tok('white-alpha-64')), false);
  st.tone('boulder', fill(tok('gray-700')));
  st.tone('boulderLit', fill(tok('gray-500')));
  st.tone('crescent', stroke(tok('white-alpha-90'), 1.5));

  const top = (x: number) => WATER_TOP + Math.sin((x / P) * Math.PI * 2 * 5 + 1) * 1.2 + Math.sin((x / P) * Math.PI * 2 * 11) * 0.7;
  const pts: Array<[number, number]> = [[st.lo, WATER_BOTTOM + 4]];
  for (let x = st.lo; x <= st.hi; x += 6) pts.push([x, top(x)]);
  pts.push([st.hi, WATER_BOTTOM + 4]);
  const body = poly(pts);
  st.raw('body', body);
  st.raw('milk', body);
  // Dark strip along the far bank: the cliff's shadow on the water.
  st.raw('bankShade', poly([[st.lo, WATER_TOP - 4], [st.hi, WATER_TOP - 4], [st.hi, WATER_TOP + 14], [st.lo, WATER_TOP + 14]]));
  // Long soft streaks of current.
  for (let n = 0; n < 30; n++) {
    const y = between(r, WATER_TOP + 8, WATER_BOTTOM - 3);
    const t = (y - WATER_TOP) / (WATER_BOTTOM - WATER_TOP);
    const rx = between(r, 14, 44) * (0.6 + t * 0.7);
    const ry = between(r, 1, 2.2) * (0.6 + t);
    const x = r() * P;
    st.item(r() < 0.65 ? 'light' : 'deep', x - rx, x + rx, (dx) => ell(x + dx, y, rx, ry));
  }
  // A few small half-submerged boulders; foam curls round their upstream (right) side.
  for (const [x, y, rx] of [[150, 214, 6], [430, 226, 7.5], [690, 208, 5], [830, 222, 6]] as const) {
    const ry = rx * 0.65;
    const dome = (cx: number) => `M${f(cx - rx)} ${f(y)}A${f(rx)} ${f(ry)} 0 0 1 ${f(cx + rx)} ${f(y)}Z`;
    st.item('boulder', x - rx, x + rx, (dx) => dome(x + dx));
    st.item('boulderLit', x - rx, x + rx * 0.2, (dx) => `M${f(x - rx * 0.7 + dx)} ${f(y - 0.5)}A${f(rx * 0.7)} ${f(ry * 0.8)} 0 0 1 ${f(x + dx)} ${f(y - ry * 0.8)}L${f(x - rx * 0.1 + dx)} ${f(y - 0.5)}Z`);
    st.item('crescent', x - rx, x + rx + 6, (dx) => `M${f(x + rx * 0.1 + dx)} ${f(y - ry - 1.6)}A${f(rx + 2.4)} ${f(ry + 2.2)} 0 0 1 ${f(x + rx + 2.6 + dx)} ${f(y + 0.4)}`);
    st.item('wash', x - rx - 3, x + rx + 8, (dx) => `M${f(x - rx - 3 + dx)} ${f(y + 0.6)}Q${f(x + dx)} ${f(y - 1.2)} ${f(x + rx + 8 + dx)} ${f(y + 0.6)}Q${f(x + dx)} ${f(y + 2.4)} ${f(x - rx - 3 + dx)} ${f(y + 0.6)}Z`);
  }
  return { id: 'water', period: P, speed: 45, y0: WATER_TOP - 6, y1: WATER_BOTTOM + 4, markup: st.markup(), still: 60 };
}

function foam(): Layer {
  // Rapids: elongated white streaks of three lengths, flowing faster than the banks.
  const P = 780;
  const r = rngFrom(53);
  const st = new Strip(P);
  st.tone('soft', fill(tok('white-alpha-64')));
  st.tone('strong', fill(tok('white-alpha-90')));
  const lens = (x: number, y: number, len: number, h: number) =>
    `M${f(x)} ${f(y)}Q${f(x + len / 2)} ${f(y - h)} ${f(x + len)} ${f(y)}Q${f(x + len / 2)} ${f(y + h * 0.5)} ${f(x)} ${f(y)}Z`;
  const LENGTHS = [16, 34, 62];
  for (let n = 0; n < 44; n++) {
    const y = WATER_TOP + 9 + (WATER_BOTTOM - WATER_TOP - 13) * Math.pow(r(), 0.9);
    const t = (y - WATER_TOP) / (WATER_BOTTOM - WATER_TOP);
    const len = LENGTHS[Math.floor(r() * 3)]! * (0.75 + t * 0.4);
    const h = between(r, 1.4, 2.4) * (0.7 + t * 0.6);
    const x = r() * P;
    st.item(len > 30 && r() < 0.6 ? 'strong' : 'soft', x, x + len, (dx) => lens(x + dx, y, len, h));
  }
  return { id: 'foam', period: P, speed: 62, y0: WATER_TOP, y1: WATER_BOTTOM, markup: st.markup(), still: 180 };
}

function glints(id: string, seed: number, P: number, speed: number, pulse: { dur: number; delay: number }): Layer {
  const r = rngFrom(seed);
  const st = new Strip(P);
  st.tone('g', fill(tok('white-alpha-75')));
  st.tone('g2', fill(tok('white-alpha-50')));
  for (let n = 0; n < 30; n++) {
    const y = between(r, WATER_TOP + 10, WATER_BOTTOM - 6);
    const t = (y - WATER_TOP) / (WATER_BOTTOM - WATER_TOP);
    const w = between(r, 4, 10) * (0.6 + t);
    const x = r() * P;
    st.item(r() < 0.5 ? 'g' : 'g2', x, x + w, (dx) => rrect(x + dx, y, w, 1.6, 0.8));
  }
  return { id, period: P, speed, y0: WATER_TOP, y1: WATER_BOTTOM, markup: st.markup(), still: 90, pulse };
}


function nearBank(): Layer {
  // A thin guard rail, a slim quiet road, and a grassy embankment with scrub.
  const P = 720;
  const r = rngFrom(67);
  const st = new Strip(P);
  const BOTTOM = GLASS_H + PAD;
  const RAIL = WATER_BOTTOM - 6; // posts stand here
  const ROAD = RAIL + 12;
  st.def(`<linearGradient id="trg" x1="0" y1="0" x2="0" y2="1">${stop(0, tok('green-700'), 0)}${stop(1, tok('teal-600'), 0.92)}</linearGradient>`);
  st.tone('shrubA', fill(tok('teal-600'), 0.85));
  st.tone('shrubB', fill(tok('green-700'), 0.8));
  st.tone('post', fill(tok('gray-500')));
  st.tone('rail', fill(tok('gray-250')));
  st.tone('railShade', fill(tok('gray-400')));
  st.tone('railLit', fill(tok('white-alpha-75')));
  st.tone('road', fill(tok('gray-400')));
  st.tone('roadEdge', fill(tok('white-alpha-24')));
  st.tone('dash', fill(tok('white-alpha-50')));
  st.tone('grass', fill(tok('green-700')));
  st.tone('grassLit', fill(tok('green-400'), 0.55));
  st.tone('grassDeep', 'fill:url(#trg)');
  st.tone('tuft', fill(tok('green-400'), 0.7));
  st.tone('tuftDark', fill(tok('teal-600'), 0.8));
  st.tone('scrubDark', fill(tok('teal-600'), 0.9));
  st.tone('scrubMid', fill(tok('green-700')));
  st.tone('scrubLit', fill(tok('green-400'), 0.7));
  st.tone('pebble', fill(ROCK.scree, 0.85));

  // Greenery on the water side of the barrier.
  for (let x = 0; x < P; x += between(r, 12, 24)) {
    const rx = between(r, 6, 12);
    const ry = between(r, 3, 6);
    const cy = RAIL + 1 - between(r, 0, 2);
    st.item(r() < 0.5 ? 'shrubA' : 'shrubB', x - rx, x + rx, (dx) => ell(x + dx, cy, rx, ry));
  }
  // Thin guard-rail: slim posts every 45 px (16 per loop) and a narrow W-beam.
  for (let i = 0; i < P / 45; i++) {
    const x = 10 + i * 45;
    st.item('post', x, x + 2.4, (dx) => rect(x + dx, RAIL, 2.4, 11));
  }
  st.raw('rail', rect(st.lo, RAIL + 0.5, st.hi - st.lo, 4.5));
  st.raw('railShade', rect(st.lo, RAIL + 3.4, st.hi - st.lo, 1.6));
  st.raw('railLit', rect(st.lo, RAIL + 0.5, st.hi - st.lo, 1));
  // Slim, quiet road.
  st.raw('road', rect(st.lo, ROAD, st.hi - st.lo, 13));
  st.raw('roadEdge', rect(st.lo, ROAD + 1.2, st.hi - st.lo, 1));
  for (let x = 0; x < P; x += 48) st.item('dash', x, x + 18, (dx) => rect(x + dx, ROAD + 6.4, 18, 1.2));

  // Grassy embankment: a wavy edge with a lit band, darker greens below.
  const EDGE = ROAD + 12;
  const edge = (x: number) => EDGE + Math.sin((x / P) * Math.PI * 2 * 7) * 2.2 + Math.sin((x / P) * Math.PI * 2 * 17 + 1) * 1.3;
  const body: Array<[number, number]> = [[st.lo, BOTTOM]];
  const lit: Array<[number, number]> = [];
  for (let x = st.lo; x <= st.hi; x += 6) {
    body.push([x, edge(x)]);
    lit.push([x, edge(x)]);
  }
  body.push([st.hi, BOTTOM]);
  st.raw('grass', poly(body));
  st.raw('grassLit', poly([...lit, ...[...lit].reverse().map(([x, y]) => [x, y + 7] as [number, number])]));
  st.raw('grassDeep', rect(st.lo, EDGE + 2, st.hi - st.lo, BOTTOM - EDGE - 2));
  // Grass tufts along the edge.
  for (let x = 0; x < P; x += between(r, 7, 14)) {
    const h = between(r, 2, 5);
    const w = between(r, 2, 3.4);
    const y = edge(x) + 1;
    st.item(r() < 0.65 ? 'tuft' : 'tuftDark', x - w, x + w, (dx) => poly([[x + dx, y - h], [x + w + dx, y + 1], [x - w + dx, y + 1]]));
  }
  // Scrub: dark base, mid dome, lit top.
  for (let x = r() * 40; x < P; x += between(r, 60, 120)) {
    const w = between(r, 12, 22);
    const cy = between(r, EDGE + 12, EDGE + 30);
    const parts = Array.from({ length: 4 }, (_, k) => [x + (k - 1.5) * w * 0.5 + between(r, -2, 2), cy - (k === 1 || k === 2 ? 4 : 0), w * 0.5, w * 0.38] as const);
    st.item('scrubDark', x - w * 1.4, x + w * 1.4, (dx) => parts.map(([cx, cy2, rx, ry]) => ell(cx + dx, cy2 + 2, rx, ry)).join(''));
    st.item('scrubMid', x - w * 1.4, x + w * 1.4, (dx) => parts.map(([cx, cy2, rx, ry]) => ell(cx + dx, cy2, rx * 0.9, ry * 0.9)).join(''));
    st.item('scrubLit', x - w * 1.4, x + w * 1.4, (dx) => parts.map(([cx, cy2, rx, ry]) => ell(cx + dx - rx * 0.2, cy2 - ry * 0.45, rx * 0.5, ry * 0.4)).join(''));
  }
  // A few pebbles only.
  for (let n = 0; n < 12; n++) {
    const x = r() * P;
    const y = between(r, EDGE + 16, BOTTOM - 3);
    const rx = between(r, 1.2, 2.6);
    st.item('pebble', x - rx, x + rx, (dx) => ell(x + dx, y, rx, rx * 0.55));
  }
  return { id: 'bank', period: P, speed: 90, y0: RAIL - 6, y1: BOTTOM, markup: st.markup(), still: 150 };
}

function foreground(): Layer {
  const P = 2560;
  const r = rngFrom(79);
  const st = new Strip(P);
  const TOP = -PAD;
  const BOTTOM = GLASS_H + PAD;

  // Pole spacing is irregular: four spans of 480-800 px (1.5-2.5 s at 320 px/s) that sum to a loop.
  let spans: number[] = [];
  do {
    const a = between(r, 480, 800);
    const b = between(r, 480, 800);
    const c = between(r, 480, 800);
    spans = [a, b, c, P - a - b - c];
  } while (spans.some((s) => s < 480 || s > 800));
  const poles: number[] = [];
  let at = 60;
  for (const s of spans) {
    poles.push(at);
    at += s;
  }

  st.def(
    // Horizontal smear for a pole racing past: soft edges, solid core.
    `<linearGradient id="trp" x1="0" y1="0" x2="1" y2="0">${stop(0, tok('gray-900'), 0)}${stop(0.28, tok('gray-900'), 0.5)}${stop(0.5, tok('gray-900'), 0.96)}${stop(0.72, tok('gray-900'), 0.5)}${stop(1, tok('gray-900'), 0)}</linearGradient>` +
      `<linearGradient id="trc" x1="0" y1="0" x2="1" y2="0">${stop(0, tok('black-alpha-2'), 0)}${stop(0.5, tok('black-alpha-20'))}${stop(1, tok('black-alpha-2'), 0)}</linearGradient>`,
  );
  st.tone('cast', '', true);
  st.tone('bushWide', fill(tok('green-700'), 0.2));
  st.tone('bushMid', fill(tok('teal-600'), 0.4));
  st.tone('bushCore', fill(tok('teal-600'), 0.88));
  st.tone('bushDark', fill(tok('gray-900'), 0.34));
  st.tone('wire', stroke(tok('gray-900'), 1.3, 0.5));
  st.tone('pole', '', true);

  // Light dips for a moment as a mast passes: its soft shadow crosses the glass.
  for (const x of poles) {
    st.item('cast', x - 44, x + 44, (dx) => column(x - 44 + dx, TOP, 88, BOTTOM - TOP, 'trc'));
  }
  // Bushes beside the track, smeared by pre-drawn wide, faint copies.
  for (let n = 0; n < 7; n++) {
    let x = r() * P;
    // keep clear of the masts
    for (const p of poles) if (Math.abs(x - p) < 56) x = p + 56 + r() * 40;
    x = mod(x, P);
    const rx = between(r, 20, 36);
    const ry = between(r, 16, 30);
    const cy = BOTTOM - ry * 0.35;
    const wide = [0, 1, 2].map((k) => [x + (k - 1) * rx * 0.7, cy - (k === 1 ? ry * 0.3 : 0), rx * 0.8, ry * 0.8] as const);
    for (const [key, grow] of [['bushWide', 1.55], ['bushMid', 1.22], ['bushCore', 1]] as const) {
      st.item(key, x - rx * 2.2, x + rx * 2.2, (dx) => wide.map(([cx, cy2, a, b]) => ell(cx + dx, cy2, a * grow, b)).join(''));
    }
    st.item('bushDark', x - rx * 2.2, x + rx * 2.2, (dx) => wide.map(([cx, cy2, a, b]) => ell(cx + dx, cy2 + b * 0.5, a * 0.9, b * 0.5)).join(''));
  }
  // Catenary: a sagging messenger wire and a straighter contact wire between masts.
  poles.forEach((x, i) => {
    const nx = i + 1 < poles.length ? poles[i + 1]! : poles[0]! + P;
    const mid = (x + nx) / 2;
    st.item('wire', x - 24, nx, (dx) =>
      `M${f(x - 22 + dx)} 34Q${f(mid - 22 + dx)} 70 ${f(nx - 22 + dx)} 34M${f(x + dx)} 62Q${f(mid + dx)} 74 ${f(nx + dx)} 62`,
    );
  });
  // Masts: a smeared column and a cross-arm.
  for (const x of poles) {
    st.item('pole', x - 36, x + 12, (dx) => column(x - 11 + dx, TOP, 22, BOTTOM - TOP, 'trp') + column(x - 40 + dx, 30, 46, 7, 'trp'));
  }
  return { id: 'foreground', period: P, speed: 320, y0: TOP, y1: BOTTOM, markup: st.markup(), still: (poles[1] ?? 0) - 40 };
}

/** The whole scene, back to front. Deterministic: same markup on every call. */

/** The whole scene, back to front. Deterministic: same markup on every call. */
export function buildScene(): Layer[] {
  return [
    clouds(),
    ridges(),
    middle(),
    nearSlope(),
    water(),
    foam(),
    glints('glints-a', 91, 840, 52, { dur: 2.4, delay: 0 }),
    glints('glints-b', 97, 660, 58, { dur: 3.1, delay: -1.3 }),
    nearBank(),
    foreground(),
  ];
}
