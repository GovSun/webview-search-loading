import { memo } from 'react';
import { Skeleton, SkeletonGroup } from '@mtravel/ui';
import { SCHEMES, type CarType, type ServiceKind } from './cars';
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

/** uz_table: 92 × 18. */
const Table = ({ x, y }: { x: number; y: number }) => (
  <span className={s.table} style={{ left: x, top: y }} aria-hidden="true">
    стол
  </span>
);

/**
 * The car scheme, 280 wide, everything positioned from `cars.ts` (Figma car_scheme, Size=280):
 * body 25 % accent with the couplings, the white cabin on top, then seats / compartments, tables, WC, services.
 * Re-renders only for the seats whose state or cue changed (Seat is memoised, the callbacks are stable).
 */
export const Scheme = memo(function Scheme({ car, occupied, selected, cue, loading = false, price, locked = false, onTap }: SchemeProps) {
  const g = SCHEMES[car];
  if (loading) return <SchemeSkeleton car={car} />;
  const stateOf = (n: number): SeatState => (occupied.has(n) ? 'occupied' : selected.includes(n) ? 'selected' : 'free');
  return (
    <div className={s.scheme} style={{ height: g.height }} data-car={car}>
      <span className={`${s.coupling} ${s.couplingTop}`} aria-hidden="true" />
      <span className={`${s.coupling} ${s.couplingBottom}`} aria-hidden="true" />
      <span className={s.body} aria-hidden="true" />
      <span className={s.cabin} aria-hidden="true" />
      {g.dividers.map((y) => (
        <span key={y} className={s.divider} style={{ top: y }} aria-hidden="true" />
      ))}
      {g.tables.map((y) => (
        <span key={y} className={s.tables} style={{ top: y }}>
          <Table x={23} y={0} />
          <Table x={165} y={0} />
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
 * «Загрузка схемы» (Figma standard-loading): a white card 240 wide as tall as the scheme will be, the seat grid as DS Skeleton
 * blocks (4 per row, pairs 32 apart, 10 between rows); VIP-купе gets six wide blocks. No layout shift when the scheme arrives.
 */
function SchemeSkeleton({ car }: { car: CarType }) {
  const g = SCHEMES[car];
  const coupe = car === 'vipcoupe';
  const rows = Math.floor((g.height - 40 - 16 + 10) / 50);
  return (
    <SkeletonGroup className={s.skeleton} style={{ height: g.height }} label="Загружаем схему вагона" data-car={car}>
      {coupe ? (
        <div className={s.skeletonCoupes}>
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} width={208} height={130} radius={12} />
          ))}
        </div>
      ) : (
        <div className={s.skeletonGrid}>
          {Array.from({ length: rows }, (_, r) => (
            <div key={r} className={s.skeletonRow}>
              {[0, 1].map((pair) => (
                <div key={pair} className={s.skeletonPair}>
                  <Skeleton width={40} height={40} radius={12} />
                  <Skeleton width={40} height={40} radius={12} />
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </SkeletonGroup>
  );
}
