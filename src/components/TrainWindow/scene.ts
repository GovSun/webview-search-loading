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

// ---------------------------------------------------------------- skylines

type Skyline = { vals: number[]; step: number; n: number };

/** Periodic crag profile: random anchors every `every` samples, linear between, plus jitter. */
function skyline(r: Rng, period: number, step: number, every: number, yLo: number, yHi: number, rough: number): Skyline {
  const n = period / step;
  const anchors = Array.from({ length: n / every }, () => yLo + (yHi - yLo) * Math.pow(r(), 1.15));
  const vals = Array.from({ length: n }, (_, i) => {
    const a = Math.floor(i / every);
    const t = (i % every) / every;
    const y0 = anchors[a % anchors.length]!;
    const y1 = anchors[(a + 1) % anchors.length]!;
    return y0 + (y1 - y0) * t + (r() - 0.5) * rough;
  });
  return { vals, step, n };
}

const yAt = (s: Skyline, x: number) => {
  const t = x / s.step;
  const i = Math.floor(t);
  const a = s.vals[mod(i, s.n)]!;
  const b = s.vals[mod(i + 1, s.n)]!;
  return a + (b - a) * (t - i);
};

/** The whole mass under the skyline, across the strip. */
function mass(strip: Strip, key: string, s: Skyline, base: number) {
  const i0 = Math.floor(strip.lo / s.step) - 1;
  const i1 = Math.ceil(strip.hi / s.step) + 1;
  const pts: Array<[number, number]> = [[i0 * s.step, base]];
  for (let i = i0; i <= i1; i++) pts.push([i * s.step, s.vals[mod(i, s.n)]!]);
  pts.push([i1 * s.step, base]);
  strip.raw(key, poly(pts));
}

/** Peaks with the right-hand flank down to the next valley, as a polygon (the shaded face). */
function peaks(s: Skyline) {
  const out: Array<{ i: number; j: number }> = [];
  for (let i = 0; i < s.n; i++) {
    const y = s.vals[i]!;
    if (!(y < s.vals[mod(i - 1, s.n)]! && y <= s.vals[mod(i + 1, s.n)]!)) continue;
    let j = i + 1;
    while (j - i < s.n && s.vals[mod(j + 1, s.n)]! >= s.vals[mod(j, s.n)]!) j++;
    out.push({ i, j });
  }
  return out;
}

function shadowFaces(strip: Strip, key: string, r: Rng, s: Skyline, base: number) {
  for (const { i, j } of peaks(s)) {
    const drift = between(r, 4, 14);
    const pts: Array<[number, number]> = [];
    for (let k = i; k <= j; k++) pts.push([k * s.step, s.vals[mod(k, s.n)]!]);
    const xa = i * s.step;
    const xb = j * s.step;
    strip.item(key, xa, xb, (dx) =>
      poly([...pts.map(([x, y]) => [x + dx, y] as [number, number]), [xb + dx, base], [xa + drift + dx, base]]),
    );
  }
}

/** Dark couloirs hanging from the skyline. */
function crevices(strip: Strip, key: string, r: Rng, s: Skyline, every: number, len: [number, number]) {
  for (let x = r() * every; x < strip.period; x += every * between(r, 0.6, 1.5)) {
    const ys = yAt(s, x) + 5;
    const w = between(r, 4, 9);
    const l = between(r, len[0], len[1]);
    const tilt = between(r, -9, 9);
    strip.item(key, x - w - 12, x + w + 12, (dx) =>
      poly([
        [x - w / 2 + dx, ys],
        [x + w / 2 + dx, ys],
        [x + tilt + 0.6 + dx, ys + l],
        [x + tilt - 0.6 + dx, ys + l],
      ]),
    );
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
  const P = 960;
  const r = rngFrom(23);
  const st = new Strip(P);
  const base = 200;
  st.tone('backLit', fill(tok('gray-250')));
  st.tone('backShade', fill(tok('gray-300')));
  st.tone('snow', fill(tok('white-alpha-90')));
  st.tone('backHaze', fill(tok('blue-100'), 0.35));
  st.tone('frontLit', fill(tok('gray-400')));
  st.tone('frontShade', fill(tok('gray-500'), 0.8));
  st.tone('frontHaze', fill(tok('blue-100'), 0.3));

  const back = skyline(r, P, 32, 3, 92, 134, 8);
  mass(st, 'backLit', back, base);
  shadowFaces(st, 'backShade', r, back, base);
  // Snow caps on the highest peaks: a wedge from the summit with a ragged lower edge.
  for (const { i } of peaks(back)) {
    const y = back.vals[i]!;
    if (y > 112) continue;
    const x = i * back.step;
    const h = between(r, 11, 17);
    const wl = Math.min(back.step, (h * back.step) / Math.max(back.vals[mod(i - 1, back.n)]! - y, 4));
    const wr = Math.min(back.step, (h * back.step) / Math.max(back.vals[mod(i + 1, back.n)]! - y, 4));
    st.item('snow', x - wl, x + wr, (dx) =>
      poly([
        [x + dx, y],
        [x + wr + dx, y + h],
        [x + wr * 0.55 + dx, y + h * 0.62],
        [x + wr * 0.2 + dx, y + h * 0.95],
        [x - wl * 0.3 + dx, y + h * 0.6],
        [x - wl + dx, y + h],
      ]),
    );
  }
  mass(st, 'backHaze', back, base);

  const front = skyline(r, P, 32, 5, 118, 156, 6);
  mass(st, 'frontLit', front, base);
  shadowFaces(st, 'frontShade', r, front, base);
  mass(st, 'frontHaze', front, base);
  return { id: 'ridges', period: P, speed: 8, y0: 86, y1: base, markup: st.markup(), still: 120 };
}

type SlopeOpts = {
  id: string;
  seed: number;
  period: number;
  step: number;
  every: number;
  yLo: number;
  yHi: number;
  base: number;
  speed: number;
  haze: number;
  detail: boolean;
  still: number;
};

function slopes(o: SlopeOpts): Layer {
  const r = rngFrom(o.seed);
  const st = new Strip(o.period);
  // The lower slope sits in the gorge's shade: a soft darkening towards the water.
  st.def(`<linearGradient id="trd" x1="0" y1="0" x2="0" y2="1">${stop(0, tok('black-alpha-2'), 0)}${stop(1, tok('black-alpha-24'))}</linearGradient>`);
  st.tone('lit', fill(ROCK.light));
  st.tone('shade', fill(ROCK.mid));
  st.tone('crev', fill(ROCK.dark, 0.5));
  st.tone('scree', fill(ROCK.scree, 0.85));
  st.tone('screeShade', fill(ROCK.mid, 0.55));
  st.tone('scrubA', fill(tok('teal-600'), 0.62));
  st.tone('scrubB', fill(tok('green-700'), 0.58));
  st.tone('haze', fill(tok('blue-100'), o.haze));
  st.tone('depth', 'fill:url(#trd)');
  st.tone('foot', fill(tok('teal-600'), 0.8));

  const sk = skyline(r, o.period, o.step, o.every, o.yLo, o.yHi, 9);
  mass(st, 'lit', sk, o.base + 4);
  shadowFaces(st, 'shade', r, sk, o.base + 4);
  crevices(st, 'crev', r, sk, o.detail ? 34 : 56, o.detail ? [26, 78] : [20, 50]);
  if (o.detail) {
    // Scree fans spilling to the water, with a dark gully down the middle.
    for (let x = r() * 90; x < o.period; x += between(r, 70, 150)) {
      const h = between(r, 22, 44);
      const hw = between(r, 26, 46);
      st.item('scree', x - hw, x + hw, (dx) =>
        poly([[x + dx, o.base - h], [x + hw + dx, o.base + 2], [x - hw + dx, o.base + 2]]),
      );
      st.item('screeShade', x - hw, x + hw, (dx) =>
        poly([[x + dx, o.base - h], [x + hw + dx, o.base + 2], [x + hw * 0.1 + dx, o.base + 2]]),
      );
    }
    // Sparse scrub clinging to the lower slope.
    for (let x = r() * 60; x < o.period; x += between(r, 55, 120)) {
      const cy = o.base - between(r, 8, 52);
      const key = r() < 0.55 ? 'scrubA' : 'scrubB';
      const parts: Array<[number, number, number, number]> = Array.from({ length: 4 }, () => [
        x + between(r, -13, 13),
        cy + between(r, -6, 6),
        between(r, 4, 9),
        between(r, 3, 6),
      ]);
      st.item(key, x - 24, x + 24, (dx) => parts.map(([cx, cy2, rx, ry]) => ell(cx + dx, cy2, rx, ry)).join(''));
    }
  }
  // Bank-side bushes along the foot of the slope.
  for (let x = 0; x < o.period; x += between(r, 9, 17)) {
    const rx = between(r, 7, 13);
    const ry = between(r, 4, 7);
    st.item('foot', x - rx, x + rx, (dx) => ell(x + dx, o.base - 1, rx, ry));
  }
  mass(st, 'haze', sk, o.base + 4);
  st.raw('depth', rect(st.lo, o.base - 60, st.hi - st.lo, 64));
  return { id: o.id, period: o.period, speed: o.speed, y0: o.yLo - 6, y1: o.base + 4, markup: st.markup(), still: o.still };
}

const WATER_TOP = 188;
const WATER_BOTTOM = 252;

function water(): Layer {
  const P = 900;
  const r = rngFrom(41);
  const st = new Strip(P);
  st.def(
    `<linearGradient id="trw" x1="0" y1="0" x2="0" y2="1">${stop(0, tok('cyan-500'))}${stop(1, tok('teal-600'), 0.9)}</linearGradient>` +
      `<linearGradient id="trm" x1="0" y1="0" x2="0" y2="1">${stop(0, tok('white-alpha-50'))}${stop(0.55, tok('white-alpha-12'))}${stop(1, tok('white-alpha-2'))}</linearGradient>` +
      `<linearGradient id="trs" x1="0" y1="0" x2="0" y2="1">${stop(0, tok('black-alpha-32'))}${stop(1, tok('black-alpha-2'))}</linearGradient>`,
  );
  st.tone('body', 'fill:url(#trw)');
  st.tone('milk', 'fill:url(#trm)');
  st.tone('bankShade', 'fill:url(#trs)');
  st.tone('light', fill(tok('white-alpha-24')));
  st.tone('deep', fill(tok('teal-600'), 0.32));
  st.tone('halo', fill(tok('white-alpha-64')));
  st.tone('boulder', fill(ROCK.dark));
  st.tone('boulderLit', fill(ROCK.mid));

  // Banks are a wavy line on the far side; the body reaches under the near bank layer.
  const top = (x: number) => WATER_TOP + Math.sin((x / P) * Math.PI * 2 * 5 + 1) * 1.6 + Math.sin((x / P) * Math.PI * 2 * 11) * 0.9;
  const pts: Array<[number, number]> = [[st.lo, WATER_BOTTOM + 4]];
  for (let x = st.lo; x <= st.hi; x += 6) pts.push([x, top(x)]);
  pts.push([st.hi, WATER_BOTTOM + 4]);
  const body = poly(pts);
  st.raw('body', body);
  st.raw('milk', body);
  st.raw('bankShade', poly([[st.lo, WATER_TOP - 4], [st.hi, WATER_TOP - 4], [st.hi, WATER_TOP + 13], [st.lo, WATER_TOP + 13]]));

  // Long streaks of current; nearer ones are longer and thicker.
  for (let n = 0; n < 46; n++) {
    const y = between(r, WATER_TOP + 8, WATER_BOTTOM - 4);
    const t = (y - WATER_TOP) / (WATER_BOTTOM - WATER_TOP);
    const rx = between(r, 14, 46) * (0.55 + t);
    const ry = between(r, 1.2, 2.6) * (0.6 + t * 1.1);
    const x = r() * P;
    st.item(r() < 0.6 ? 'light' : 'deep', x - rx, x + rx, (dx) => ell(x + dx, y, rx, ry));
  }
  // Boulders with a foam collar.
  for (const [x, y, rx] of [
    [130, 214, 11],
    [330, 232, 14],
    [520, 206, 8],
    [700, 238, 12],
    [820, 220, 9],
  ] as const) {
    const ry = rx * 0.5;
    st.item('halo', x - rx * 2, x + rx * 2.6, (dx) => ell(x + dx + rx * 0.5, y + 1.5, rx * 2, ry * 1.7));
    st.item('boulder', x - rx, x + rx, (dx) => ell(x + dx, y, rx, ry));
    st.item('boulderLit', x - rx, x + rx, (dx) => ell(x + dx - rx * 0.2, y - ry * 0.3, rx * 0.6, ry * 0.5));
  }
  return { id: 'water', period: P, speed: 45, y0: WATER_TOP - 6, y1: WATER_BOTTOM + 4, markup: st.markup(), still: 60 };
}

function foam(): Layer {
  const P = 780;
  const r = rngFrom(53);
  const st = new Strip(P);
  st.tone('soft', fill(tok('white-alpha-64')));
  st.tone('strong', fill(tok('white-alpha-90')));
  const lens = (x: number, y: number, len: number, h: number) =>
    `M${f(x)} ${f(y)}Q${f(x + len / 2)} ${f(y - h)} ${f(x + len)} ${f(y)}Q${f(x + len / 2)} ${f(y + h * 0.45)} ${f(x)} ${f(y)}Z`;
  for (let n = 0; n < 54; n++) {
    const y = WATER_TOP + 8 + 56 * Math.pow(r(), 0.85);
    const t = (y - WATER_TOP) / (WATER_BOTTOM - WATER_TOP);
    const len = between(r, 12, 36) * (0.55 + t);
    const h = between(r, 1.6, 3.4) * (0.6 + t);
    const x = r() * P;
    st.item(t > 0.5 && r() < 0.6 ? 'strong' : 'soft', x, x + len, (dx) => lens(x + dx, y, len, h));
  }
  // White-water: clusters of overlapping crests near the bank.
  for (const x of [90, 300, 470, 640]) {
    const y = between(r, 224, 244);
    const crests = Array.from({ length: 6 }, (_, k) => ({ dx: k * 11, dy: (k % 3) * 3.4 - 3, len: between(r, 22, 40), h: between(r, 3.5, 5.5) }));
    st.item('strong', x - 30, x + 80, (dx) => crests.map((c) => lens(x + c.dx + dx, y + c.dy, c.len, c.h)).join(''));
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
  const P = 720;
  const r = rngFrom(67);
  const st = new Strip(P);
  const BOTTOM = GLASS_H + PAD;
  st.tone('shrubA', fill(tok('teal-600'), 0.85));
  st.tone('shrubB', fill(tok('green-700'), 0.8));
  st.tone('post', fill(tok('gray-500')));
  st.tone('postLit', fill(tok('gray-300')));
  st.tone('rail', fill(tok('gray-250')));
  st.tone('railShade', fill(tok('gray-400')));
  st.tone('railLit', fill(tok('white-alpha-90')));
  st.tone('road', fill(tok('gray-700')));
  st.tone('roadEdge', fill(tok('white-alpha-50')));
  st.tone('dash', fill(tok('white-alpha-75')));
  st.tone('gravel', fill(ROCK.mid));
  st.tone('stoneLit', fill(ROCK.scree, 0.9));
  st.tone('stoneDark', fill(ROCK.dark, 0.7));
  st.tone('bushA', fill(tok('green-700')));
  st.tone('bushB', fill(tok('teal-600')));
  st.tone('bushDark', fill(tok('gray-900'), 0.28));

  // Greenery on the water side of the barrier.
  for (let x = 0; x < P; x += between(r, 10, 22)) {
    const rx = between(r, 7, 14);
    const ry = between(r, 4, 8);
    const cy = 240 - between(r, 0, 3);
    st.item(r() < 0.5 ? 'shrubA' : 'shrubB', x - rx, x + rx, (dx) => ell(x + dx, cy, rx, ry));
  }
  // Guard-rail: posts every 45 px (16 per loop), a W-beam on top of them.
  for (let i = 0; i < P / 45; i++) {
    const x = 10 + i * 45;
    st.item('post', x, x + 4, (dx) => rect(x + dx, 236, 4, 19));
    st.item('postLit', x, x + 1.4, (dx) => rect(x + dx, 236, 1.4, 19));
  }
  st.raw('rail', rect(st.lo, 237, st.hi - st.lo, 9));
  st.raw('railShade', rect(st.lo, 242.5, st.hi - st.lo, 3.5));
  st.raw('railLit', rect(st.lo, 237, st.hi - st.lo, 1.6));
  // Road, its edge line and the dashed centre line.
  st.raw('road', rect(st.lo, 254, st.hi - st.lo, 23));
  st.raw('roadEdge', rect(st.lo, 256, st.hi - st.lo, 1.5));
  for (let x = 0; x < P; x += 48) st.item('dash', x, x + 22, (dx) => rect(x + dx, 266, 22, 1.8));
  // Gravel shoulder with stones.
  st.raw('gravel', rect(st.lo, 277, st.hi - st.lo, BOTTOM - 277));
  for (let n = 0; n < 90; n++) {
    const x = r() * P;
    const y = between(r, 280, BOTTOM - 2);
    const rx = between(r, 1.4, 3.6);
    st.item(r() < 0.5 ? 'stoneLit' : 'stoneDark', x - rx, x + rx, (dx) => ell(x + dx, y, rx, rx * 0.55));
  }
  // Small bushes on the shoulder.
  for (const x of [70, 210, 330, 470, 600]) {
    const w = between(r, 14, 22);
    const cy = between(r, 286, 296);
    const parts = Array.from({ length: 3 }, (_, k) => [x + (k - 1) * w * 0.55, cy - (k === 1 ? 5 : 0), w * 0.6, w * 0.42] as const);
    st.item(r() < 0.5 ? 'bushA' : 'bushB', x - w * 1.3, x + w * 1.3, (dx) => parts.map(([cx, cy2, rx, ry]) => ell(cx + dx, cy2, rx, ry)).join(''));
    st.item('bushDark', x - w * 1.3, x + w * 1.3, (dx) => parts.map(([cx, cy2, rx, ry]) => ell(cx + dx, cy2 + ry * 0.45, rx * 0.9, ry * 0.5)).join(''));
  }
  return { id: 'bank', period: P, speed: 90, y0: 226, y1: BOTTOM, markup: st.markup(), still: 150 };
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
export function buildScene(): Layer[] {
  return [
    clouds(),
    ridges(),
    slopes({ id: 'slopes-far', seed: 31, period: 1200, step: 40, every: 3, yLo: 44, yHi: 112, base: 186, speed: 15, haze: 0.34, detail: false, still: 260 }),
    slopes({ id: 'slopes-near', seed: 37, period: 1008, step: 36, every: 4, yLo: 74, yHi: 134, base: 192, speed: 24, haze: 0, detail: true, still: 330 }),
    water(),
    foam(),
    glints('glints-a', 91, 840, 52, { dur: 2.4, delay: 0 }),
    glints('glints-b', 97, 660, 58, { dur: 3.1, delay: -1.3 }),
    nearBank(),
    foreground(),
  ];
}
