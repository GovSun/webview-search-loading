import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import s from './TrainSeatsScreen.module.css';

/** Duration and easing of the DS fade (`--motion-duration-fast`, `--motion-ease-standard`, × `--motion-scale`), one style read. */
const motion = () => {
  const cs = getComputedStyle(document.documentElement);
  const scale = parseFloat(cs.getPropertyValue('--motion-scale')) || 1;
  const ms = parseFloat(cs.getPropertyValue('--motion-duration-fast')) || 160;
  const easing = cs.getPropertyValue('--motion-ease-standard').trim() || 'cubic-bezier(0.25, 0.1, 0.25, 1)';
  return { duration: ms * scale, easing };
};

/** The text that left, fading out on top of the new one (opacity only). */
function Ghost({ text, onDone }: { text: string; onDone: () => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const a = ref.current?.animate([{ opacity: 1 }, { opacity: 0 }], { ...motion(), fill: 'forwards' });
    if (!a) return;
    a.onfinish = onDone;
    return () => a.cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <span ref={ref} className={s.ghost} aria-hidden="true">
      {text}
    </span>
  );
}

/**
 * A line of text that cross-fades when it changes: the old text fades out where it was, the new one fades in (160 ms, opacity
 * only, so it holds in reduced motion too). Both sit in the same place, so the line never moves.
 */
export function CrossFade({ text }: { text: string }) {
  const cur = useRef<HTMLSpanElement>(null);
  const prev = useRef(text);
  const seq = useRef(0);
  const [ghost, setGhost] = useState<{ id: number; text: string } | null>(null);
  useLayoutEffect(() => {
    if (prev.current === text) return;
    const old = prev.current;
    prev.current = text;
    const id = ++seq.current;
    setGhost({ id, text: old });
    cur.current?.animate([{ opacity: 0 }, { opacity: 1 }], motion());
  }, [text]);
  return (
    <span className={s.fade}>
      {ghost && <Ghost key={ghost.id} text={ghost.text} onDone={() => setGhost((g) => (g && g.id === ghost.id ? null : g))} />}
      <span ref={cur}>{text}</span>
    </span>
  );
}
