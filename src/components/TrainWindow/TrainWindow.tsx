import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { buildScene, GLASS_W, PAD } from './scene';
import s from './TrainWindow.module.css';

type Vars = CSSProperties & Record<`--${string}`, string | number>;

/**
 * A passenger-car window, drawn at 300 × 190 and shown at 2/3, with well-rounded corners: a thin flat frame, a rubber gasket
 * line round the glass, a mullion near the top that cuts off a small transom pane (with a tiny
 * latch), a slim ledge under it. Behind the glass, eight parallax strips of the Boom Gorge (scene.ts) slide at their own
 * speeds; nothing rocks or knocks. Everything moves on the compositor (CSS transform); nothing per
 * frame in JS. Paused when the tab or webview is hidden or the window is off-screen; with reduced
 * motion the scene is one still frame.
 */
export function TrainWindow() {
  const rootRef = useRef<HTMLDivElement>(null);
  const layers = useMemo(() => buildScene(), []);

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

  return (
    <div ref={rootRef} className={s.root} data-train data-part="window" data-paused="false" aria-hidden="true">
      <div className={s.frame}>
        <div className={s.gasket}>
          <div className={s.glass}>
            <div className={s.scene}>
              {layers.map((l) => {
                const w = l.period + GLASS_W + 2 * PAD;
                const h = l.y1 - l.y0;
                const style: Vars = {
                  top: l.y0 + PAD,
                  width: w,
                  height: h,
                  '--dist': l.period,
                  '--dur': `${(l.period / l.speed).toFixed(2)}s`,
                  '--still': `${l.still}px`,
                };
                return (
                  <svg
                    key={l.id}
                    className={s.layer}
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
            <div className={s.reflection} />
            <div className={s.innerShadow} />
          </div>
        </div>
        <div className={s.mullion}>
          <div className={s.latch} />
        </div>
      </div>
      <div className={s.sill} />
    </div>
  );
}
