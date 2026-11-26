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
 * Coordinates are scene pixels (0,0 = glass top-left, 207 × 312, the portrait glass at 1 / 0.5705); the component scales the whole scene to the glass. The scene is drawn PAD px larger on
 * every side, so no edge ever shows at the glass border.
 *
 * Winding: every polygon is clockwise on screen and every ellipse uses sweep 1 (clockwise), so
 * overlapping sub-paths of one tone never cancel under the non-zero rule.
 */

export const GLASS_W = 207;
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


/** Rounded rectangle, clockwise. */
const rrect = (x: number, y: number, w: number, h: number, r: number) =>
  `M${f(x + r)} ${f(y)}H${f(x + w - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + w)} ${f(y + r)}V${f(y + h - r)}` +
  `A${f(r)} ${f(r)} 0 0 1 ${f(x + w - r)} ${f(y + h)}H${f(x + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x)} ${f(y + h - r)}` +
  `V${f(y + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(y)}Z`;

const tok = (name: string) => `var(--color-base-${name})`;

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
  peak: (i: number) => [number, number];
  valley: (i: number) => [number, number];
};

/** A periodic range: `count` peaks of uneven height and spacing, a valley before each; all wrap by the period. */
function range(r: Rng, period: number, count: number, peakY: [number, number], valleyY: [number, number]): Range {
  const slot = period / count;
  const xp = Array.from({ length: count }, (_, i) => (i + 0.5 + between(r, -0.26, 0.26)) * slot);
  const yp = Array.from({ length: count }, () => between(r, peakY[0], peakY[1]));
  const xv = Array.from({ length: count }, (_, i) => (xp[mod(i - 1, count)]! + (i === 0 ? -period : 0) + xp[i]!) / 2 + between(r, -slot * 0.1, slot * 0.1));
  const yv = Array.from({ length: count }, () => between(r, valleyY[0], valleyY[1]));
  const wrap = (arr: number[], i: number) => arr[mod(i, count)]! + Math.floor(i / count) * period;
  return {
    count,
    peak: (i) => [wrap(xp, i), yp[mod(i, count)]!],
    valley: (i) => [wrap(xv, i), yv[mod(i, count)]!],
  };
}

type Pt = [number, number];

/** A soft peak: the flanks meet in a quadratic curve instead of a point. Returns samples from left to right. */
function tip(rg: Range, i: number, radius: number) {
  const vl = rg.valley(i);
  const a = rg.peak(i);
  const vr = rg.valley(i + 1);
  const toward = (v: Pt) => {
    const len = Math.hypot(v[0] - a[0], v[1] - a[1]);
    const t = Math.min(radius / len, 0.4);
    return [a[0] + (v[0] - a[0]) * t, a[1] + (v[1] - a[1]) * t] as Pt;
  };
  const p1 = toward(vl);
  const p2 = toward(vr);
  const at = (t: number): Pt => [
    (1 - t) * (1 - t) * p1[0] + 2 * (1 - t) * t * a[0] + t * t * p2[0],
    (1 - t) * (1 - t) * p1[1] + 2 * (1 - t) * t * a[1] + t * t * p2[1],
  ];
  const samples = Array.from({ length: 7 }, (_, k) => at(k / 6));
  return { vl, a, vr, p1, p2, samples };
}

function silhouette(st: Strip, key: string, rg: Range, base: number, radius: number) {
  const pts: Pt[] = [];
  let i = -2;
  for (; rg.valley(i)[0] < st.hi + 40; i++) {
    pts.push(rg.valley(i), ...tip(rg, i, radius).samples);
  }
  pts.push(rg.valley(i));
  st.raw(key, poly([[pts[0]![0], base], ...pts, [pts[pts.length - 1]![0], base]]));
}

/**
 * Light from the upper left: the whole range is drawn in the shadow tone, then each peak's left part
 * (to a ridge line running from the tip to the foot) in the lit tone. One split per peak.
 * `snow`: a small cap on the tip, for peaks higher than `snowBelow`.
 */
function litFaces(st: Strip, r: Rng, rg: Range, base: number, radius: number, lit: string, snow?: { key: string; below: number }) {
  for (let i = 0; i < rg.count; i++) {
    const t = tip(rg, i, radius);
    const d = between(r, 4, 12);
    const left = t.samples.slice(0, 4); // up to the apex (t = 0.5)
    st.item(lit, t.vl[0], t.a[0] + d, (dx) =>
      poly([t.vl, ...left, [t.a[0] + d, base], [t.vl[0], base]].map(([x, y]) => [x! + dx, y!] as Pt)),
    );
    if (snow && t.a[1] < snow.below) {
      const yb = Math.max(t.p1[1], t.p2[1]) + between(r, 6, 11);
      const xl = t.vl[0] + ((t.a[0] - t.vl[0]) * (t.vl[1] - yb)) / (t.vl[1] - t.a[1]);
      const xr = t.vr[0] + ((t.a[0] - t.vr[0]) * (t.vr[1] - yb)) / (t.vr[1] - t.a[1]);
      const cap: Pt[] = [[xl, yb], ...t.samples, [xr, yb], [xr - (xr - xl) * 0.28, yb - 3.5], [(xl + xr) / 2, yb + 1.5], [xl + (xr - xl) * 0.28, yb - 3.5]];
      st.item(snow.key, xl, xr, (dx) => poly(cap.map(([x, y]) => [x + dx, y] as Pt)));
    }
  }
}

// ---------------------------------------------------------------- layers

function clouds(): Layer {
  // Two small, simple clouds: a flat base and three soft bumps.
  const P = 720;
  const r = rngFrom(11);
  const st = new Strip(P);
  st.tone('body', fill(tok('gray-0')));
  for (const c of [{ x: 130, y: 100, w: 96 }, { x: 470, y: 48, w: 74 }]) {
    const x = c.x + between(r, -14, 14);
    const { y, w } = c;
    st.item('body', x - w / 2, x + w / 2, (dx) =>
      [
        rrect(x - w / 2 + dx, y - 10, w, 10, 5),
        ell(x - 0.2 * w + dx, y - 11, 0.15 * w, 0.15 * w),
        ell(x + 0.05 * w + dx, y - 17, 0.2 * w, 0.2 * w),
        ell(x + 0.29 * w + dx, y - 10, 0.12 * w, 0.12 * w),
      ].join(''),
    );
  }
  return { id: 'clouds', period: P, speed: 4, y0: 10, y1: 100, markup: st.markup(), still: 60 };
}

function farRange(): Layer {
  // Far range: blue-100 and gray-150, with small snow tips.
  const P = 960;
  const r = rngFrom(23);
  const st = new Strip(P);
  const base = 214;
  st.tone('shade', fill('var(--train-far-shade)'));
  st.tone('lit', fill('var(--train-far-lit)'));
  st.tone('snow', fill(tok('gray-0')));
  const rg = range(r, P, 6, [92, 120], [158, 176]);
  silhouette(st, 'shade', rg, base, 18);
  litFaces(st, r, rg, base, 18, 'lit', { key: 'snow', below: 112 });
  return { id: 'ridges', period: P, speed: 8, y0: 102, y1: base, markup: st.markup(), still: 140 };
}

function nearRange(): Layer {
  // Near range: gray-200 and gray-250, one lit and one shadow face per peak.
  const P = 1200;
  const r = rngFrom(31);
  const st = new Strip(P);
  const base = 214;
  st.tone('shade', fill('var(--train-rock-shade)'));
  st.tone('lit', fill('var(--train-rock-lit)'));
  const rg = range(r, P, 7, [136, 164], [188, 202]);
  silhouette(st, 'shade', rg, base, 22);
  litFaces(st, r, rg, base, 22, 'lit');
  return { id: 'slopes-far', period: P, speed: 18, y0: 140, y1: base, markup: st.markup(), still: 300 };
}

// The river: a calm band, 48 px of the 312 (15 %).
const WATER_TOP = 198;
const WATER_BOTTOM = 246;

function water(): Layer {
  const P = 900;
  const r = rngFrom(41);
  const st = new Strip(P);
  st.def(
    `<linearGradient id="trw" x1="0" y1="0" x2="0" y2="1">${stop(0, tok('blue-500'), 0.45)}${stop(1, 'var(--color-bg-accent)', 0.55)}</linearGradient>` +
      `<linearGradient id="trs" x1="0" y1="0" x2="0" y2="1">${stop(0, tok('black-alpha-8'))}${stop(1, tok('black-alpha-2'), 0)}</linearGradient>`,
  );
  st.tone('base', fill(tok('blue-500')));
  st.tone('tint', 'fill:url(#trw)');
  st.tone('bankShade', 'fill:url(#trs)');
  st.tone('light', fill(tok('white-alpha-64')));
  const top = (x: number) => WATER_TOP + Math.sin((x / P) * Math.PI * 2 * 5 + 1) * 1.1;
  const pts: Pt[] = [[st.lo, WATER_BOTTOM + 4]];
  for (let x = st.lo; x <= st.hi; x += 6) pts.push([x, top(x)]);
  pts.push([st.hi, WATER_BOTTOM + 4]);
  st.raw('base', poly(pts));
  st.raw('tint', poly(pts));
  st.raw('bankShade', poly([[st.lo, WATER_TOP - 2], [st.hi, WATER_TOP - 2], [st.hi, WATER_TOP + 12], [st.lo, WATER_TOP + 12]]));
  for (let n = 0; n < 8; n++) {
    const y = between(r, WATER_TOP + 10, WATER_BOTTOM - 4);
    const rx = between(r, 20, 46);
    const x = r() * P;
    st.item('light', x - rx, x + rx, (dx) => ell(x + dx, y, rx, 1.8));
  }
  return { id: 'water', period: P, speed: 45, y0: WATER_TOP - 4, y1: WATER_BOTTOM + 4, markup: st.markup(), still: 60 };
}

function foam(): Layer {
  // A few thin light streaks of three lengths, flowing faster than the banks.
  const P = 780;
  const r = rngFrom(53);
  const st = new Strip(P);
  st.tone('soft', fill(tok('white-alpha-75')));
  st.tone('strong', fill(tok('gray-0')));
  const lens = (x: number, y: number, len: number, h: number) =>
    `M${f(x)} ${f(y)}Q${f(x + len / 2)} ${f(y - h)} ${f(x + len)} ${f(y)}Q${f(x + len / 2)} ${f(y + h * 0.5)} ${f(x)} ${f(y)}Z`;
  const LENGTHS = [22, 44, 76];
  for (let n = 0; n < 14; n++) {
    const y = WATER_TOP + 10 + (WATER_BOTTOM - WATER_TOP - 16) * r();
    const len = LENGTHS[n % 3]!;
    const h = between(r, 1.2, 1.9);
    const x = r() * P;
    st.item(len > 40 ? 'strong' : 'soft', x, x + len, (dx) => lens(x + dx, y, len, h));
  }
  return { id: 'foam', period: P, speed: 62, y0: WATER_TOP, y1: WATER_BOTTOM, markup: st.markup(), still: 180 };
}

function nearBank(): Layer {
  // One pale green bank strip: a soft wavy edge, a few round bumps and thin grass lines.
  const P = 720;
  const r = rngFrom(67);
  const st = new Strip(P);
  const BOTTOM = GLASS_H + PAD;
  const EDGE = WATER_BOTTOM + 6;
  st.def(`<linearGradient id="trg" x1="0" y1="0" x2="0" y2="1">${stop(0, tok('green-600'), 0.1)}${stop(1, tok('green-700'), 0.55)}</linearGradient>`);
  st.tone('grass', fill(tok('green-400')));
  st.tone('deep', 'fill:url(#trg)');
  st.tone('bump', fill(tok('green-600'), 0.45));
  st.tone('blade', fill(tok('green-700'), 0.5));
  const edge = (x: number) => EDGE + Math.sin((x / P) * Math.PI * 2 * 6) * 2 + Math.sin((x / P) * Math.PI * 2 * 15 + 1) * 1;
  const pts: Pt[] = [[st.lo, BOTTOM]];
  for (let x = st.lo; x <= st.hi; x += 6) pts.push([x, edge(x)]);
  pts.push([st.hi, BOTTOM]);
  st.raw('grass', poly(pts));
  st.raw('deep', poly(pts));
  for (let x = r() * 20; x < P; x += between(r, 40, 80)) {
    const rx = between(r, 12, 22);
    const ry = between(r, 4, 7);
    st.item('bump', x - rx, x + rx, (dx) => ell(x + dx, edge(x) + ry * 0.4, rx, ry));
  }
  for (let n = 0; n < 16; n++) {
    const y = between(r, EDGE + 4, 262);
    const w = between(r, 18, 46);
    const x = r() * P;
    st.item('blade', x, x + w, (dx) => rrect(x + dx, y, w, 1.5, 0.75));
  }
  return { id: 'bank', period: P, speed: 90, y0: EDGE - 6, y1: BOTTOM, markup: st.markup(), still: 150 };
}

function track(): Layer {
  // The adjacent track, close under the window: two steel rails and sleepers on ballast. The sleepers
  // race past (each one smeared sideways by a gradient, no filter); the rails are flat bars.
  const P = 800;
  const st = new Strip(P);
  const TOP = 266;
  const BOTTOM = GLASS_H + PAD;
  st.def(
    `<linearGradient id="trt" x1="0" y1="0" x2="1" y2="0">${stop(0, tok('gray-500'), 0)}${stop(0.3, tok('gray-500'), 0.55)}${stop(0.5, tok('gray-500'), 1)}${stop(0.7, tok('gray-500'), 0.55)}${stop(1, tok('gray-500'), 0)}</linearGradient>`,
  );
  st.tone('ballast', fill(tok('gray-250')));
  st.tone('edge', fill(tok('gray-400')));
  st.tone('sleeper', '', true);
  st.tone('rail', fill(tok('gray-700')));
  st.tone('railLit', fill(tok('gray-400')));
  st.raw('ballast', poly([[st.lo, TOP], [st.hi, TOP], [st.hi, BOTTOM], [st.lo, BOTTOM]]));
  st.raw('edge', poly([[st.lo, TOP], [st.hi, TOP], [st.hi, TOP + 3], [st.lo, TOP + 3]]));
  // 20 sleepers a loop, 40 px apart; they are a little longer than the gauge.
  for (let x = 12; x < P; x += 40) st.item('sleeper', x - 11, x + 11, (dx) => column(x - 11 + dx, TOP + 8, 22, 46, 'trt'));
  // Far rail (thinner) and near rail (thicker), with a lighter top edge.
  st.raw('rail', poly([[st.lo, 281], [st.hi, 281], [st.hi, 284.5], [st.lo, 284.5]]) + poly([[st.lo, 301], [st.hi, 301], [st.hi, 306], [st.lo, 306]]));
  st.raw('railLit', poly([[st.lo, 281], [st.hi, 281], [st.hi, 282], [st.lo, 282]]) + poly([[st.lo, 301], [st.hi, 301], [st.hi, 302.4], [st.lo, 302.4]]));
  return { id: 'track', period: P, speed: 240, y0: TOP, y1: BOTTOM, markup: st.markup(), still: 100 };
}

function foreground(): Layer {
  // A thin catenary wire and an occasional thin mast, passing fast and smeared sideways.
  const P = 2560;
  const r = rngFrom(79);
  const st = new Strip(P);
  const TOP = -PAD;
  const BOTTOM = GLASS_H + PAD;
  // Mast spacing is irregular: four spans of 480-800 px (1.5-2.5 s at 320 px/s) that sum to a loop.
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
    `<linearGradient id="trp" x1="0" y1="0" x2="1" y2="0">${stop(0, tok('gray-600'), 0)}${stop(0.3, tok('gray-600'), 0.45)}${stop(0.5, tok('gray-600'), 0.9)}${stop(0.7, tok('gray-600'), 0.45)}${stop(1, tok('gray-600'), 0)}</linearGradient>` +
      `<linearGradient id="trc" x1="0" y1="0" x2="1" y2="0">${stop(0, tok('black-alpha-2'), 0)}${stop(0.5, tok('black-alpha-5'))}${stop(1, tok('black-alpha-2'), 0)}</linearGradient>`,
  );
  st.tone('cast', '', true);
  st.tone('wire', stroke(tok('gray-500'), 1.1));
  st.tone('pole', '', true);
  // The mast's faint shadow crosses the glass: a brief dip of light.
  for (const x of poles) st.item('cast', x - 44, x + 44, (dx) => column(x - 44 + dx, TOP, 88, BOTTOM - TOP, 'trc'));
  poles.forEach((x, i) => {
    const nx = i + 1 < poles.length ? poles[i + 1]! : poles[0]! + P;
    const mid = (x + nx) / 2;
    st.item('wire', x - 24, nx, (dx) => `M${f(x - 20 + dx)} 40Q${f(mid - 20 + dx)} 68 ${f(nx - 20 + dx)} 40`);
  });
  for (const x of poles) {
    st.item('pole', x - 30, x + 12, (dx) => column(x - 7 + dx, TOP, 14, BOTTOM - TOP, 'trp') + column(x - 28 + dx, 36, 34, 4, 'trp'));
  }
  return { id: 'foreground', period: P, speed: 320, y0: TOP, y1: BOTTOM, markup: st.markup(), still: (poles[1] ?? 0) - 40 };
}

/** The whole scene, back to front. Deterministic: same markup on every call. */
export function buildScene(): Layer[] {
  return [clouds(), farRange(), nearRange(), water(), foam(), nearBank(), track(), foreground()];
}
