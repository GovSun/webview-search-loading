import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import frame from '../../assets/train-window/frame.svg';
import rim from '../../assets/train-window/rim.svg';
import { Shade } from '../PlaneWindow/Shade';
import { BOX_U, FRAME_U, RIM_U, SHADE_TRAVEL, TRAIN_SHADE } from './geometry';
import { grainUrl } from './grain';
import { buildScene, GLASS_W, PAD } from './scene';
import s from './TrainWindow.module.css';

type Vars = CSSProperties & Record<`--${string}`, string | number>;

/**
 * The train window, a sibling of PlaneWindow: the same layers (glass, rim, shade, frame), the same
 * Figma-px sizing (--u) and materials, with a rounded-rectangle contour instead of the porthole's
 * oval. Behind the glass, seven parallax strips of the Boom Gorge (scene.ts) slide at their own
 * speeds while the scene, not the window, rocks with the rail joints. The shade is the porthole's:
 * closed on open, lifts after 0.3 s over 0.9 s and stays slightly lowered.
 * Everything moves on the compositor (CSS transform / opacity); nothing per frame in JS. Paused
 * when the tab or webview is hidden or the window is off-screen; with reduced motion the scene is
 * one still frame and the shade is already open.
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

  const vars: Vars = {
    '--grain': grain ?? 'none',
    '--shade-travel': `${SHADE_TRAVEL}px`,
    '--box-w': BOX_U.w,
    '--box-h': BOX_U.h,
  };

  return (
    <div ref={rootRef} className={s.window} data-train data-part="window" data-paused="false" style={vars} aria-hidden="true">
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
      </div>
      <img className={s.rim} src={rim} width={RIM_U.w} height={RIM_U.h} alt="" draggable={false} />
      <Shade geometry={TRAIN_SHADE} classes={{ root: s.shade, rise: s.shadeRise, hold: s.shadeHold }} />
      <img className={s.frame} src={frame} width={FRAME_U.w} height={FRAME_U.h} alt="" draggable={false} />
    </div>
  );
}
