import { memo } from 'react';
import type { Back } from './cars';
import { useCue, useTap, type Cue } from './tap';
import s from './Scheme.module.css';

export type SeatState = 'free' | 'occupied' | 'selected';

/**
 * uz_seat chair art on the 42 × 40 grid (docs/train-seats/figma-svg.md). Size=44 draws the same paths ×1.1: 46.2 × 44 at x −1.1
 * (Scheme.module.css places it); the legend draws it at 20 × 18.125.
 */
const CHAIR: Record<Back, string[]> = {
  bottom: [
    'M30 31C31.6569 31 33 32.3431 33 34C33 35.6569 31.6569 37 30 37H12C10.3431 37 9 35.6569 9 34C9 32.3431 10.3431 31 12 31H30Z',
    'M29 0C33.4183 0 37 3.58172 37 8V11.5361C35.8046 12.2278 35 13.5196 35 15V27C35 27.6385 35.15 28.2419 35.416 28.7773C34.7053 29.7303 33.7871 30.5183 32.7285 31.0771C32.0138 30.4096 31.0551 30 30 30H12C10.9446 30 9.9853 30.4094 9.27051 31.0771C8.2121 30.5182 7.29364 29.7303 6.58301 28.7773C6.84919 28.2418 7 27.6386 7 27V15C7 13.5196 6.19536 12.2278 5 11.5361V8C5 3.58172 8.58172 0 13 0H29Z',
    'M3 12C4.65685 12 6 13.3431 6 15V27C6 28.6569 4.65685 30 3 30C1.34315 30 4.832e-08 28.6569 0 27V15C1.9328e-07 13.3431 1.34315 12 3 12Z',
    'M39 12C40.6569 12 42 13.3431 42 15V27C42 28.6569 40.6569 30 39 30C37.3431 30 36 28.6569 36 27V15C36 13.3431 37.3431 12 39 12Z',
  ],
  top: [
    'M32.7285 8.92188C33.787 9.48061 34.7052 10.2688 35.416 11.2217C35.1497 11.7573 35 12.3612 35 13V25C35 26.4802 35.8049 27.7711 37 28.4629V32C37 36.4183 33.4183 40 29 40H13C8.58172 40 5 36.4183 5 32V28.4629C6.19513 27.7712 7 26.4802 7 25V13C7 12.361 6.84943 11.7574 6.58301 11.2217C7.29367 10.2689 8.21216 9.48068 9.27051 8.92188C9.98535 9.58994 10.9444 10 12 10H30C31.0554 10 32.0137 9.58965 32.7285 8.92188Z',
    'M3 10C4.65685 10 6 11.3431 6 13V25C6 26.6569 4.65685 28 3 28C1.34315 28 4.832e-08 26.6569 0 25V13C1.9328e-07 11.3431 1.34315 10 3 10Z',
    'M39 10C40.6569 10 42 11.3431 42 13V25C42 26.6569 40.6569 28 39 28C37.3431 28 36 26.6569 36 25V13C36 11.3431 37.3431 10 39 10Z',
    'M30 3C31.6569 3 33 4.34315 33 6C33 7.65685 31.6569 9 30 9H12C10.3431 9 9 7.65685 9 6C9 4.34315 10.3431 3 12 3H30Z',
  ],
};

/** The chair at any size (the legend draws it at 20 × 18.125). Fill is `currentColor`. */
export function Chair({ back = 'bottom', width = 42, height = 40, stroke, className }: { back?: Back; width?: number; height?: number; stroke?: string; className?: string }) {
  return (
    <svg className={className} width={width} height={height} viewBox="0 0 42 40" aria-hidden="true" focusable="false" fill="currentColor">
      {CHAIR[back].map((d) => (
        <path key={d} d={d} stroke={stroke} strokeWidth={stroke ? 1.5 : undefined} />
      ))}
    </svg>
  );
}

export type SeatProps = {
  n: number;
  x: number;
  y: number;
  back: Back;
  state: SeatState;
  /** Pop / nope request for this seat only. */
  cue: Cue | null;
  /** The price as a screen reader says it, «150 сом»: it goes into the label of a seat that can be chosen. */
  price: string;
  /** A booking is in flight (or done): the seat does not dip on press, a tap only shakes it. */
  locked: boolean;
  onTap: (n: number) => void;
};

/**
 * One seat: a 44 × 44 button (uz_seat Size=44). Press = scale 0.92 on pointer-down (CSS transition, interruptible); the pop of a selection and
 * the shake of a refusal are WAAPI on the chair itself, so they never fight the press transform of the button.
 */
export const Seat = memo(function Seat({ n, x, y, back, state, cue, price, locked, onTap }: SeatProps) {
  const art = useCue(cue);
  const { pressed, handlers } = useTap(() => onTap(n), state !== 'occupied' && !locked);
  return (
    <button
      type="button"
      className={s.seat}
      style={{ left: x, top: y }}
      data-state={state}
      data-back={back}
      data-pressed={pressed || undefined}
      data-seat={n}
      // the state is carried by aria-pressed («нажата»), so the label has no state word; occupied seats say it
      aria-label={state === 'occupied' ? `Место ${n}, занято` : `Место ${n}, ${price}`}
      aria-pressed={state === 'selected'}
      aria-disabled={state === 'occupied' || undefined}
      {...handlers}
    >
      <span ref={art} className={s.art}>
        <Chair back={back} width={46.2} height={44} className={s.chair} />
        <span className={s.num}>{n}</span>
      </span>
    </button>
  );
});
