import { useEffect, useRef } from 'react';

/**
 * «Частицы» (Figma 992:78537): tiny round dots on a 7 px lattice over the dimmed photo: white mixed with the
 * brand yellow and blue (`--scan-dot-*` on the canvas, DS tokens), all translucent. In Figma the whole layer
 * breathes 0.35 → 0.7 → 0.35 in 2 s; here every dot has its own phase, so they twinkle, go out and come back in
 * other cells, and a soft band of brighter dots drifts across like a reading pass.
 *
 * Canvas 2D, one small circle per lit dot (≈ 400 on a 300 × 226 photo), device-pixel sharp, paused when the tab or the
 * element is hidden. Reduced motion: one still frame, no loop.
 */
const PITCH = 7; // px between lattice nodes, as in the Figma vector
/** Default share of lattice nodes that hold a dot at any moment. */
export const DENSITY = 0.44;
const PERIOD: [number, number] = [1400, 2600]; // ms of one appear → glow → disappear life

type Dot = { x: number; y: number; r: number; born: number; life: number; on: boolean; seed: number; tone: 0 | 1 | 2 };

/** Half of the dots are white, the rest split between yellow and blue. */
const toneOf = (v: number): Dot['tone'] => (v < 0.5 ? 0 : v < 0.75 ? 1 : 2);
const TAU = Math.PI * 2;

function rnd(i: number) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function ScanParticles({
  className,
  paused = false,
  density = DENSITY,
  ...rest
}: {
  className?: string;
  paused?: boolean;
  /** Share of lattice nodes with a dot, 0…1. */
  density?: number;
  'data-on'?: boolean;
}) {
  const FILL = Math.min(1, Math.max(0.02, density));
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let dots: Dot[] = [];
    let w = 0;
    let h = 0;
    let raf = 0;
    let visible = true;
    let n = 0;

    const roll = (d: Dot, now: number, first: boolean) => {
      n += 1;
      d.seed = rnd(n);
      d.on = d.seed < FILL;
      d.life = PERIOD[0] + rnd(n + 0.5) * (PERIOD[1] - PERIOD[0]);
      // the first generation starts mid-life so the photo is not empty for the first second
      d.born = first ? now - rnd(n + 0.25) * d.life : now;
      d.r = 0.8 + rnd(n + 0.75) * 0.5;
      d.tone = toneOf(rnd(n + 0.33));
    };

    // colours come from CSS, so they stay DS tokens
    const css = getComputedStyle(canvas);
    const tones = ['--scan-dot-white', '--scan-dot-yellow', '--scan-dot-blue'].map((v, i) => css.getPropertyValue(v).trim() || ['#fff', '#ffdd2d', '#2787fb'][i]);
    // the coloured dots are a little more see-through than the white ones, and blue needs more to read on a dark photo
    const strength = [1, 0.85, 0.95];

    const build = () => {
      // Layout size, not getBoundingClientRect: the photo flies in under a transform, and the transformed box
      // would give the canvas the wrong proportions (stretched, oval dots) until the next resize.
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      w = canvas.offsetWidth;
      h = canvas.offsetHeight;
      if (!w || !h) return;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dots = [];
      const cols = Math.floor(w / PITCH);
      const rows = Math.floor(h / PITCH);
      const ox = (w - (cols - 1) * PITCH) / 2;
      const oy = (h - (rows - 1) * PITCH) / 2;
      const now = performance.now();
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) {
          const d: Dot = { x: ox + c * PITCH, y: oy + r * PITCH, r: 0.8, born: 0, life: 2000, on: false, seed: 0, tone: 0 };
          roll(d, now, true);
          dots.push(d);
        }
    };

    const draw = (now: number) => {
      ctx.clearRect(0, 0, w, h);
      let tone = -1;
      // a diagonal band, one pass in 2.4 s: dots inside it are brighter
      const span = w + h;
      const band = ((now % 2400) / 2400) * (span + 160) - 80;
      for (const d of dots) {
        let p = (now - d.born) / d.life;
        if (p >= 1) {
          roll(d, now, false);
          p = 0;
        }
        if (!d.on) continue;
        const env = Math.sin(Math.PI * p); // 0 → 1 → 0: appear, glow, disappear
        const dist = Math.abs(d.x + d.y - band);
        const lift = dist < 80 ? 1 - dist / 80 : 0;
        const a = env * (0.4 + 0.3 * (d.seed / FILL) + 0.3 * lift);
        if (a < 0.02) continue;
        if (d.tone !== tone) {
          tone = d.tone;
          ctx.fillStyle = tones[tone];
        }
        ctx.globalAlpha = Math.min(0.9, a) * strength[tone];
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      draw(now);
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      cancelAnimationFrame(raf);
      if (reduce) return draw(performance.now());
      // paused keeps the last frame: the layer is fading out at that moment
      if (visible && !paused && !document.hidden) raf = requestAnimationFrame(tick);
    };

    build();
    start();
    const ro = new ResizeObserver(() => {
      build();
      start();
    });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      start();
    });
    io.observe(canvas);
    document.addEventListener('visibilitychange', start);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', start);
    };
  }, [paused, FILL]);

  return <canvas ref={ref} className={className} aria-hidden="true" {...rest} />;
}
