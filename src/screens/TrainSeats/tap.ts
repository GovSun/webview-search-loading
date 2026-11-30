import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';

/** A short effect the screen asks a seat for: the pop of a selection or the «nope» shake. `id` makes the same cue repeatable. */
export type Cue = { kind: 'pop' | 'nope'; id: number };

/** A finger that moves more than this is a pan (a scroll or a drag of the scheme), not a tap. */
const TAP_SLOP = 8;
/** A tap that lands this soon after the last scroll event only stops a momentum scroll; it is not a selection. */
const FLING_MS = 120;
/** A touch shows its pressed look after this delay (a short version of iOS delaysContentTouches), so a scroll that starts on a seat does not flash. */
const TOUCH_PRESS_DELAY = 30;
/** The click that follows a pointer-up is swallowed for this long. */
const CLICK_WINDOW = 500;

/** When the page scroller last scrolled because of the user (a finger on it, the momentum after a flick, a wheel). */
let lastUserScroll = -Infinity;

/** How long the momentum after a flick can last. */
const MOMENTUM_MS = 3000;

/**
 * Watches the scroller for scrolling the USER causes: scroll events while a touch is down, during the momentum after a touch
 * that scrolled, and after a wheel. A scroll the layout causes (the footer shrinks and the scroller clamps its scrollTop,
 * a programmatic scrollTo) is not counted, so the tap right after it still registers. Touch events, not pointer events:
 * a pointer is cancelled when the native scroll starts, a touch is not.
 */
export function trackUserScroll(el: HTMLElement): () => void {
  let down = false;
  let scrolledDuringTouch = false;
  let momentumUntil = 0;
  const onStart = () => {
    down = true;
    scrolledDuringTouch = false;
  };
  const onEnd = () => {
    down = false;
    if (scrolledDuringTouch) momentumUntil = performance.now() + MOMENTUM_MS;
  };
  const onWheel = () => {
    momentumUntil = performance.now() + 1500;
  };
  const onScroll = () => {
    const now = performance.now();
    if (down) {
      scrolledDuringTouch = true;
      lastUserScroll = now;
    } else if (now < momentumUntil) lastUserScroll = now;
  };
  const opts = { passive: true } as const;
  el.addEventListener('touchstart', onStart, opts);
  el.addEventListener('touchend', onEnd, opts);
  el.addEventListener('touchcancel', onEnd, opts);
  el.addEventListener('wheel', onWheel, opts);
  el.addEventListener('scroll', onScroll, opts);
  return () => {
    el.removeEventListener('touchstart', onStart);
    el.removeEventListener('touchend', onEnd);
    el.removeEventListener('touchcancel', onEnd);
    el.removeEventListener('wheel', onWheel);
    el.removeEventListener('scroll', onScroll);
  };
}

type Motion = { reduce: boolean; scale: number };
/** One style read of the root per cue: `--motion-reduce` (system setting or Storybook) and `--motion-scale` (slow motion). */
function readMotion(): Motion {
  const cs = getComputedStyle(document.documentElement);
  return { reduce: cs.getPropertyValue('--motion-reduce').trim() === '1', scale: parseFloat(cs.getPropertyValue('--motion-scale')) || 1 };
}
export const motionReduced = () => readMotion().reduce;

/**
 * Plays the cue on the element (WAAPI). If another cue is still running the new one starts from where the element is on
 * screen, so there is no snap. No movement with reduced motion. `amplitude` scales the pop (a big compartment pops less than a seat).
 */
export function playCue(el: HTMLElement | null, cue: Cue | null, amplitude = 1) {
  if (!el || !cue) return;
  const m = readMotion();
  if (m.reduce) return;
  const running = el.getAnimations();
  const from = running.length ? getComputedStyle(el).transform : 'none';
  running.forEach((a) => a.cancel());
  const start: Keyframe = { transform: from === 'none' ? 'translateX(0) scale(1)' : from };
  const ease = 'cubic-bezier(0.23, 1, 0.32, 1)';
  if (cue.kind === 'pop') {
    // 1 → 1.06 → 1, ≤ 220 ms
    el.animate([start, { transform: `scale(${1 + 0.06 * amplitude})`, offset: 0.4 }, { transform: 'scale(1)' }], { duration: 200 * m.scale, easing: ease });
  } else {
    // ±3 px, two cycles, 240 ms, no colour flash
    el.animate(
      [
        start,
        { transform: 'translateX(-3px)', offset: 0.2 },
        { transform: 'translateX(3px)', offset: 0.45 },
        { transform: 'translateX(-3px)', offset: 0.7 },
        { transform: 'translateX(3px)', offset: 0.88 },
        { transform: 'translateX(0)' },
      ],
      { duration: 240 * m.scale, easing: ease },
    );
  }
}

/** Plays a cue once per cue id: a seat that remounts (the scheme was replaced by a skeleton) must not replay an old one. */
export function useCue(cue: Cue | null, amplitude = 1) {
  const el = useRef<HTMLSpanElement>(null);
  const played = useRef(cue?.id ?? 0);
  useEffect(() => {
    if (!cue || cue.id === played.current) return;
    played.current = cue.id;
    playCue(el.current, cue, amplitude);
  }, [cue, amplitude]);
  return el;
}

/**
 * Tap handling for a seat or a compartment.
 *  - `pressed` goes up on pointer-down for a mouse or a pen, 50 ms later for a touch, and down on release, cancel or when
 *    the finger moves more than TAP_SLOP. It never goes up when `pressable` is false (an occupied seat, a booking in flight);
 *  - the tap fires on pointer-up only if the finger did not travel and the scroller was not moving: a pan over the scheme
 *    never toggles anything, and a tap that merely stops a momentum scroll (within 120 ms of the last scroll event, or any
 *    scroll during the touch) does not either;
 *  - a `click` that no pointer-up came before (keyboard, a screen reader) fires the tap as well, once.
 * Pointer events, not touch: the same code serves a finger, a mouse and a pen.
 */
export function useTap(onTap: () => void, pressable = true) {
  const start = useRef<{ id: number; x: number; y: number; t: number; fling: boolean } | null>(null);
  /** Clicks still to come from pointer-ups (one per pointer-up, within CLICK_WINDOW): they are not keyboard activations. */
  const pendingClicks = useRef(0);
  const swallowUntil = useRef(0);
  const delay = useRef(0);
  const [pressed, setPressed] = useState(false);
  const tap = useRef(onTap);
  tap.current = onTap;
  const can = useRef(pressable);
  can.current = pressable;

  const release = () => {
    window.clearTimeout(delay.current);
    setPressed(false);
  };
  useEffect(() => () => window.clearTimeout(delay.current), []);

  return {
    pressed: pressed && pressable,
    handlers: {
      onPointerDown(e: PointerEvent) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        const now = performance.now();
        const fling = now - lastUserScroll < FLING_MS;
        start.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: now, fling };
        if (fling || !can.current) return;
        if (e.pointerType === 'touch') {
          window.clearTimeout(delay.current);
          delay.current = window.setTimeout(() => setPressed(true), TOUCH_PRESS_DELAY);
        } else setPressed(true);
      },
      onPointerMove(e: PointerEvent) {
        const s = start.current;
        if (!s || s.id !== e.pointerId) return;
        if (Math.hypot(e.clientX - s.x, e.clientY - s.y) > TAP_SLOP) {
          start.current = null; // a pan: no tap, no press
          release();
        }
      },
      onPointerUp(e: PointerEvent) {
        const s = start.current;
        start.current = null;
        release();
        pendingClicks.current++; // the click that follows belongs to this pointer, not to the keyboard
        swallowUntil.current = performance.now() + CLICK_WINDOW;
        if (!s || s.id !== e.pointerId) return;
        if (s.fling || lastUserScroll > s.t) return; // it stopped a scroll (or the page scrolled under the finger): not a selection
        tap.current();
      },
      onPointerCancel() {
        start.current = null;
        release();
      },
      onPointerLeave() {
        start.current = null;
        release();
      },
      onClick(_e: MouseEvent) {
        if (pendingClicks.current > 0 && performance.now() < swallowUntil.current) {
          pendingClicks.current--; // a fast second tap may start before the first one's click has arrived: count them, do not reset
          return;
        }
        pendingClicks.current = 0;
        tap.current();
      },
    },
  };
}
