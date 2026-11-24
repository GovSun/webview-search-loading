import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { grainUrl } from './grain';
import { buildScene, GLASS_W, PAD } from './scene';
import s from './TrainWindow.module.css';

type Vars = CSSProperties & Record<`--${string}`, string | number>;

const tone = (name: string) => ({ fill: `var(--color-base-${name})` });

/**
 * A passenger-car window, 300 × 190: a thin flat frame, a rubber gasket line round the glass, a
 * mullion near the top that cuts off a small transom pane (with a tiny latch), a slim ledge under
 * it, and one soft curtain tied at the left. Behind the glass, seven parallax strips of the Boom
 * Gorge (scene.ts) slide at their own speeds while the scene, not the window, rocks with the rail
 * joints. Everything moves on the compositor (CSS transform); nothing per frame in JS. Paused when
 * the tab or webview is hidden or the window is off-screen; with reduced motion the scene is one
 * still frame.
 */
export function TrainWindow() {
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

  const vars: Vars = { '--grain': grain ?? 'none' };

  return (
    <div ref={rootRef} className={s.root} data-train data-part="window" data-paused="false" style={vars} aria-hidden="true">
      <div className={s.frame}>
        <div className={s.gasket}>
          <div className={s.glass}>
            <div className={s.sway}>
              <div className={s.jolt}>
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
              </div>
            </div>
            <div className={s.reflection} />
            <div className={s.grain} />
            <div className={s.innerShadow} />
          </div>
        </div>
        <div className={s.mullion}>
          <div className={s.latch} />
        </div>
      </div>
      <div className={s.sill} />
      <svg className={s.curtain} viewBox="0 0 70 206" width={70} height={206}>
        <path style={tone('gray-0')} d="M0 6Q0 0 6 0H46C53 44 45 84 28 114C24 122 25 129 32 137C51 157 62 182 64 200Q64 206 58 206H0Z" />
        <path style={tone('gray-50')} d="M13 0H25C30 52 26 96 18 122C13 152 21 182 27 206H12C6 172 11 142 13 118C16 84 15 40 13 0Z" />
        <path style={tone('blue-50')} d="M33 0H41C45 44 40 84 29 112C37 128 44 150 50 206H42C38 168 33 140 27 124C36 98 38 48 33 0Z" />
        <path style={tone('gray-100')} d="M46 0C53 44 45 84 28 114C24 122 25 129 32 137C40 145 47 156 52 170C46 150 38 138 31 128C30 122 32 118 36 112C46 90 50 46 46 0Z" />
        <path style={tone('gray-200')} d="M14 111C24 106 34 108 42 116L39 125C31 118 22 118 16 122Z" />
      </svg>
    </div>
  );
}
