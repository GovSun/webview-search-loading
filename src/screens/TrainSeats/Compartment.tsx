import { memo } from 'react';
import type { SeatState } from './Seat';
import { useCue, useTap, type Cue } from './tap';
import s from './Scheme.module.css';

/** uz_compartment inner art (viewBox 0 0 162 110), shown at 1:1 in the 242 × 130 box, centred (figma-svg.md). */
const TOP_SOFA = [
  'M54.4463 30.5693C54.9743 31.4268 55.9191 32 57 32H61.5V52H57C53.6863 52 51 49.3137 51 46V44.8252C52.1645 44.413 53 43.3057 53 42V34C53 33.3124 52.7661 32.6808 52.377 32.1748C52.9371 31.4986 53.6431 30.9477 54.4463 30.5693Z',
  'M107.553 30.5693C108.356 30.9476 109.062 31.4986 109.622 32.1748C109.233 32.6807 109 33.3126 109 34V42C109 43.3057 109.835 44.413 111 44.8252V46C111 49.3137 108.314 52 105 52H100.5V32H105C106.081 32 107.025 31.4265 107.553 30.5693Z',
];
const BOTTOM_SOFA = [
  'M61.5 96H57C55.9194 96 54.9744 96.5726 54.4463 97.4297C53.643 97.0512 52.9371 96.5006 52.377 95.8242C52.7658 95.3183 53 94.6873 53 94V86C53 84.6941 52.1647 83.5859 51 83.1738V82C51 78.6863 53.6863 76 57 76H61.5V96Z',
  'M105 76C108.314 76 111 78.6863 111 82V83.1738C109.835 83.5859 109 84.6941 109 86V94C109 94.6871 109.233 95.3184 109.622 95.8242C109.062 96.5006 108.356 97.0513 107.553 97.4297C107.025 96.5729 106.08 96 105 96H100.5V76H105Z',
];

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

/** One VIP-купе: 242 × 130, a single button. The same states, press and cues as a seat. */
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
        <svg className={s.coupeSvg} width="162" height="110" viewBox="0 0 162 110" aria-hidden="true" focusable="false">
          <g className={s.sofa}>
            {[...TOP_SOFA, ...BOTTOM_SOFA].map((d) => (
              <path key={d} d={d} />
            ))}
            <rect x="61" y="32" width="40" height="20" />
            <rect x="61" y="76" width="40" height="20" />
            <rect x="55" y="27" width="52" height="4" rx="2" />
            <rect x="48" y="32" width="4" height="12" rx="2" />
            <rect x="110" y="32" width="4" height="12" rx="2" />
            <rect x="55" y="97" width="52" height="4" rx="2" />
            <rect x="48" y="84" width="4" height="12" rx="2" />
            <rect x="110" y="84" width="4" height="12" rx="2" />
          </g>
          <rect className={s.coupeTable} x="47" y="56" width="68" height="16" rx="4" />
        </svg>
        <span className={s.coupeTableText}>стол</span>
      </span>
    </button>
  );
});
