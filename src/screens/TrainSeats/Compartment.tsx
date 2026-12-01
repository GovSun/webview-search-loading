import { memo } from 'react';
import type { SeatState } from './Seat';
import { useCue, useTap, type Cue } from './tap';
import s from './Scheme.module.css';

/**
 * uz_compartment «Диван» (exported 72 × 28, Figma 2026-11-30): the top sofa faces down to the table; the bottom one is the
 * same drawing turned over. Shapes are filled with the sofa colour of the state (Scheme.module.css).
 */
const SOFA_TOP = [
  'M8.01908 4.9209C8.58775 5.84429 9.6052 6.46161 10.7692 6.46161H15.6154V28.0001H10.7692C7.20062 28.0001 4.30769 25.1071 4.30769 21.5385V20.2734C5.56179 19.8295 6.46154 18.637 6.46154 17.2308V8.61546C6.46154 7.87494 6.2096 7.19476 5.79057 6.64986C6.3938 5.92162 7.15409 5.32836 8.01908 4.9209Z',
  'M64.2106 4.9209C65.0758 5.32828 65.8358 5.92162 66.4392 6.64986C66.0204 7.19467 65.7692 7.87517 65.7692 8.61546V17.2308C65.7692 18.637 66.669 19.8295 67.9231 20.2734V21.5385C67.9231 25.1071 65.0302 28.0001 61.4615 28.0001H56.6154V6.46161H61.4615C62.6254 6.46161 63.6419 5.84403 64.2106 4.9209Z',
];
const SOFA_BOTTOM = [
  'M15.6154 21.5385H10.7692C9.60552 21.5385 8.58784 22.1552 8.01908 23.0781C7.15401 22.6706 6.39379 22.0776 5.79057 21.3492C6.20929 20.8044 6.46154 20.1248 6.46154 19.3846V10.7692C6.46154 9.36293 5.56196 8.16948 4.30769 7.72566V6.46154C4.30769 2.89293 7.20062 1.56108e-07 10.7692 0H15.6154V21.5385Z',
  'M61.4615 0C65.0302 0 67.9231 2.89293 67.9231 6.46154V7.72566C66.6688 8.16948 65.7692 9.36293 65.7692 10.7692V19.3846C65.7692 20.1246 66.0207 20.8045 66.4392 21.3492C65.8358 22.0776 65.0759 22.6706 64.2106 23.0781C63.6418 22.1554 62.6251 21.5385 61.4615 21.5385H56.6154V0H61.4615Z',
];

/** One sofa, 72 × 28: two curved seat ends, the seat, the backrest and two armrests. */
function Sofa({ side, className }: { side: 'top' | 'bottom'; className: string }) {
  const top = side === 'top';
  return (
    <svg className={className} width="72" height="28" viewBox="0 0 72 28" aria-hidden="true" focusable="false">
      {(top ? SOFA_TOP : SOFA_BOTTOM).map((d) => (
        <path key={d} d={d} />
      ))}
      <rect x="15.0769" y={top ? 6.46191 : 0} width="42.0769" height="21.5385" />
      <rect x="8.61539" y={top ? 1.07715 : 22.6152} width="55" height="4.30769" rx="2.15385" />
      <rect x="1.07692" y={top ? 6.46191 : 8.61523} width="4.30769" height="12.9231" rx="2.15385" />
      <rect x="66.8462" y={top ? 6.46191 : 8.61523} width="4.30769" height="12.9231" rx="2.15385" />
    </svg>
  );
}

export type CompartmentProps = {
  n: number;
  x: number;
  y: number;
  state: SeatState;
  cue: Cue | null;
  price: string;
  locked: boolean;
  onTap: (n: number) => void;
};

/**
 * One VIP-купе: 262 × 140 (uz_compartment in car_scheme Size=300), a single button. Inside, centred: «Купе N» at the top,
 * a sofa, the table «стол», the other sofa. The same states, press and cues as a seat.
 */
export const Compartment = memo(function Compartment({ n, x, y, state, cue, price, locked, onTap }: CompartmentProps) {
  const art = useCue(cue, 0.35);
  const { pressed, handlers } = useTap(() => onTap(n), state !== 'occupied' && !locked);
  return (
    <button
      type="button"
      className={s.coupe}
      style={{ left: x, top: y }}
      data-state={state}
      data-pressed={pressed || undefined}
      data-coupe={n}
      aria-label={state === 'occupied' ? `Купе ${n}, занято` : `Купе ${n}, ${price}`}
      aria-pressed={state === 'selected'}
      aria-disabled={state === 'occupied' || undefined}
      {...handlers}
    >
      <span ref={art} className={s.coupeArt}>
        <span className={s.coupeTitle}>Купе {n}</span>
        <Sofa side="top" className={`${s.sofa} ${s.sofaTop}`} />
        <span className={s.coupeTable}>стол</span>
        <Sofa side="bottom" className={`${s.sofa} ${s.sofaBottom}`} />
      </span>
    </button>
  );
});
