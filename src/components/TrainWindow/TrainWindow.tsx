import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import type { Wall } from './params';
import { grainUrl } from './grain';
import { buildScene, GLASS_H, GLASS_W, PAD } from './scene';
import s from './TrainWindow.module.css';

type Props = { wall?: Wall };

type LayerVars = CSSProperties & Record<`--${string}`, string | number>;

/**
 * The view from a train window in the Boom Gorge: a wall with a rounded window, a sill and a yellow
 * accent line, and behind the glass nine parallax strips (scene.ts) that slide at their own speed.
 * The camera is inside the car: the wall and the frame stand still, the scene sways and takes the
 * rail joints. Everything moves on the compositor (CSS transform / opacity animations), nothing per
 * frame in JS. Paused when the tab or webview is hidden or the window is off-screen; with reduced
 * motion the scene is one still frame.
 */
export function TrainWindow({ wall = 'graphite' }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const layers = useMemo(() => buildScene(), []);
  const grain = useMemo(() => grainUrl(), []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let inView = true;
    const sync = () => {
      root.dataset.paused = document.hidden || !inView ? 'true' : 'false';
    };
    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    io.observe(root);
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  const rootStyle: LayerVars = { '--grain': grain ?? 'none' };

  return (
    <div ref={rootRef} className={s.wall} data-wall={wall} data-paused="false" style={rootStyle} aria-hidden="true">
      <div className={s.seam} data-side="left" />
      <div className={s.seam} data-side="right" />
      <div className={s.grain} />
      <div className={s.window} data-part="window">
        <div className={s.bevel} />
        <div className={s.glass}>
          <div className={s.sway}>
            <div className={s.jolt}>
              <div className={s.scene} style={{ '--pad': `${PAD}px`, '--gw': `${GLASS_W}px`, '--gh': `${GLASS_H}px` } as LayerVars}>
                {layers.map((l) => {
                  const w = l.period + GLASS_W + 2 * PAD;
                  const h = l.y1 - l.y0;
                  const style: LayerVars = {
                    top: l.y0 + PAD,
                    width: w,
                    height: h,
                    '--dist': l.period,
                    '--dur': `${(l.period / l.speed).toFixed(2)}s`,
                    '--still': `${l.still}px`,
                  };
                  if (l.pulse) {
                    style['--pulse'] = `${l.pulse.dur}s`;
                    style['--pulse-delay'] = `${l.pulse.delay}s`;
                  }
                  return (
                    <svg
                      key={l.id}
                      className={l.pulse ? `${s.layer} ${s.shimmer}` : s.layer}
                      data-layer={l.id}
                      style={style}
                      viewBox={`${-PAD} ${l.y0} ${w} ${h}`}
                      width={w}
                      height={h}
                      dangerouslySetInnerHTML={{ __html: l.markup }}
                    />
                  );
                })}
              </div>
            </div>
          </div>
          <div className={s.innerShadow} />
          <div className={s.reflection} />
          <div className={`${s.grain} ${s.glassGrain}`} />
        </div>
      </div>
      <div className={s.sill} />
      <div className={s.stripe} />
      <div className={s.dado} />
    </div>
  );
}
