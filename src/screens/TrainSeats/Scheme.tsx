import { memo, useEffect, useRef } from 'react';
import { Skeleton, SkeletonGroup } from '@mtravel/ui';
import { SCHEMES, SCHEME_WIDTH, type CarType, type ServiceKind } from './cars';
import { Compartment } from './Compartment';
import { ServiceIcon } from './icons';
import { Seat, type SeatState } from './Seat';
import type { Cue } from './tap';
import s from './Scheme.module.css';

export type SchemeProps = {
  car: CarType;
  occupied: ReadonlySet<number>;
  selected: readonly number[];
  /** The seat (or compartment) number the cue is for, and the cue itself. */
  cue: (Cue & { n: number }) | null;
  loading?: boolean;
  /** Spoken price of one unit, «150 сом». */
  price: string;
  /** Booking in flight or done: seats do not dip and a tap only shakes. */
  locked?: boolean;
  onTap: (n: number) => void;
};

const SERVICE_NAME: Record<ServiceKind, string> = { conductor: 'Проводник', luggage: 'Багаж', buffet: 'Буфет' };

/** uz_table: 100 × 20. */
const Table = ({ x, y }: { x: number; y: number }) => (
  <span className={s.table} style={{ left: x, top: y }} aria-hidden="true">
    стол
  </span>
);

/**
 * The car scheme, 300 wide, everything positioned from `cars.ts` (Figma car_scheme, Size=300):
 * body 25 % accent with the couplings, the white cabin on top, then seats / compartments, tables, WC, services.
 * Re-renders only for the seats whose state or cue changed (Seat is memoised, the callbacks are stable).
 */
export const Scheme = memo(function Scheme({ car, occupied, selected, cue, loading = false, price, locked = false, onTap }: SchemeProps) {
  const g = SCHEMES[car];
  // the scheme fades in only when it replaces a skeleton (not on first paint, not on a seat tap)
  const wasLoading = useRef(loading);
  const arrived = wasLoading.current && !loading;
  useEffect(() => {
    wasLoading.current = loading;
  });
  if (loading) return <SchemeSkeleton car={car} />;
  const stateOf = (n: number): SeatState => (occupied.has(n) ? 'occupied' : selected.includes(n) ? 'selected' : 'free');
  return (
    <div className={arrived ? `${s.scheme} ${s.schemeIn}` : s.scheme} style={{ width: SCHEME_WIDTH, height: g.height }} data-car={car}>
      <span className={`${s.coupling} ${s.couplingTop}`} aria-hidden="true" />
      <span className={`${s.coupling} ${s.couplingBottom}`} aria-hidden="true" />
      <span className={s.body} aria-hidden="true" />
      <span className={s.cabin} aria-hidden="true" />
      {g.dividers.map((y) => (
        <span key={y} className={s.divider} style={{ top: y }} aria-hidden="true" />
      ))}
      {g.tables.map((y) => (
        <span key={y} className={s.tables} style={{ top: y }}>
          <Table x={24} y={0} />
          <Table x={176} y={0} />
        </span>
      ))}
      {g.wc.map((w) => (
        <span key={`${w.x}-${w.y}`} className={s.wc} data-side={w.side} style={{ left: w.x, top: w.y }} aria-label="Туалет" role="img">
          WC
        </span>
      ))}
      {g.services.map((v) => (
        <span key={v.kind} className={s.service} style={{ left: v.x, top: v.y }} role="img" aria-label={SERVICE_NAME[v.kind]}>
          <ServiceIcon kind={v.kind} />
        </span>
      ))}
      {g.seats.map((p) => (
        <Seat key={p.n} n={p.n} x={p.x} y={p.y} back={p.back} state={stateOf(p.n)} cue={cue && cue.n === p.n ? cue : null} price={price} locked={locked} onTap={onTap} />
      ))}
      {g.compartments.map((c) => (
        <Compartment key={c.n} n={c.n} x={c.x} y={c.y} state={stateOf(c.n)} cue={cue && cue.n === c.n ? cue : null} price={price} locked={locked} onTap={onTap} />
      ))}
    </div>
  );
});

/**
 * «Загрузка схемы» (Figma 503:9446): a white card as wide and as tall as the scheme will be (300 × h, radius/xl, padding 40 24),
 * the seat grid as DS Skeleton blocks 44 × 44 (4 per row, 12 inside a pair, pairs 52 apart, 8 between rows); VIP-купе gets six
 * compartment-sized blocks 262 × 140 (no Figma frame, the same rule). No layout shift when the scheme arrives.
 */
function SchemeSkeleton({ car }: { car: CarType }) {
  const g = SCHEMES[car];
  const coupe = car === 'vipcoupe';
  // as many 44 + 8 rows as fit between the 40 px paddings (Стандарт 940 → 16 rows, as in Figma)
  const rows = Math.floor((g.height - 80 + 8) / 52);
  return (
    <SkeletonGroup className={s.skeleton} style={{ width: SCHEME_WIDTH, height: g.height }} label="Загружаем схему вагона" data-car={car}>
      {coupe ? (
        <div className={s.skeletonCoupes}>
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} width={262} height={140} radius={12} />
          ))}
        </div>
      ) : (
        <div className={s.skeletonGrid}>
          {Array.from({ length: rows }, (_, r) => (
            <div key={r} className={s.skeletonRow}>
              {[0, 1].map((pair) => (
                <div key={pair} className={s.skeletonPair}>
                  <Skeleton width={44} height={44} radius={12} />
                  <Skeleton width={44} height={44} radius={12} />
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </SkeletonGroup>
  );
}
