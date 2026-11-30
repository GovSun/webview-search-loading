import { pluralize } from '@mtravel/ui';
import { SCHEMES, type CarType } from './cars';

/** Prototype assumption (SPEC «Logic»): how many seats / compartments one booking may hold. One place to change it. */
export const LIMIT: Record<'seats' | 'coupes', number> = { seats: 5, coupes: 2 };
/** Berths in one VIP-купе, for «до 6 человек». */
export const COUPE_CAPACITY = 6;

export type CarInfo = {
  type: CarType;
  /** «Вагон 3» */
  wagon: string;
  /** «Стандарт» */
  className: string;
  /** Price of one unit, som. */
  price: number;
  /** «за место» / «за купе» */
  unit: string;
  /** Seats (compartments for VIP-купе) in the car. */
  total: number;
  /** Occupied in Figma, in the render order of the scheme. */
  occupied: readonly number[];
  /** Selling unit: seats or whole compartments. */
  by: 'seat' | 'coupe';
};

const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const except = (total: number, free: number[]) => range(total).filter((n) => !free.includes(n));

export const CARS: Record<CarType, CarInfo> = {
  standard: { type: 'standard', wagon: 'Вагон 3', className: 'Стандарт', price: 150, unit: 'за место', total: 52, occupied: [9, 10, 15, 16, 47, 48], by: 'seat' },
  lux: { type: 'lux', wagon: 'Вагон 10', className: 'Люкс', price: 500, unit: 'за место', total: 51, occupied: [9, 10, 15, 16, 19, 20, 27, 28, 35, 36, 43, 44, 47, 48], by: 'seat' },
  vip: { type: 'vip', wagon: 'Вагон 12', className: 'VIP', price: 800, unit: 'за место', total: 48, occupied: except(48, [1, 2, 19, 20, 21, 22, 23, 24, 29, 30, 41, 42]), by: 'seat' },
  vipcoupe: { type: 'vipcoupe', wagon: 'Вагон 15', className: 'VIP-купе', price: 6000, unit: 'за купе', total: 6, occupied: except(6, [4, 5]), by: 'coupe' },
};

export const CAR_ORDER: CarType[] = ['standard', 'lux', 'vip', 'vipcoupe'];

/** Sanity: every seat number of the scheme belongs to the car's range. Used by the check script. */
export const schemeNumbers = (car: CarType) => (car === 'vipcoupe' ? SCHEMES.vipcoupe.compartments.map((c) => c.n) : SCHEMES[car].seats.map((s) => s.n));

/** «1 000 ⃀», «12 000 ⃀»: groups of three with a regular space, the som sign U+20C0. */
export const money = (n: number) => `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ⃀`;

/** Sum: price × units. */
export const total = (car: CarType, selected: readonly number[]) => CARS[car].price * selected.length;

const asc = (a: readonly number[]) => [...a].sort((x, y) => x - y);
const joinAnd = (a: readonly number[]) => (a.length <= 1 ? a.join('') : `${a.slice(0, -1).join(', ')} и ${a[a.length - 1]}`);

/** Under «46 из 52» (Figma): «мест свободно» — the label belongs to «из 52», so it does not change with the count. */
export const freeLabel = (car: CarType) => (car === 'vipcoupe' ? 'купе свободно' : 'мест свободно');

/** The caption under the sum (SPEC «Logic» → Footer). */
export function caption(car: CarType, selected: readonly number[]): string {
  const n = selected.length;
  if (n === 0) return car === 'vipcoupe' ? 'Выберите купе' : 'Выберите места на схеме';
  const sorted = asc(selected);
  if (car === 'vipcoupe') return `Купе ${joinAnd(sorted)} · до ${COUPE_CAPACITY * n} человек`;
  const count = `${n} ${pluralize(n, ['место', 'места', 'мест'])}`;
  // Figma shows no numbers for Стандарт; Люкс and VIP list them
  return car === 'standard' ? count : `${count}: ${sorted.join(', ')}`;
}

export const limitOf = (car: CarType) => (car === 'vipcoupe' ? LIMIT.coupes : LIMIT.seats);

export const limitMessage = (car: CarType) =>
  car === 'vipcoupe' ? `Можно выбрать не больше ${LIMIT.coupes} купе` : `Можно выбрать не больше ${LIMIT.seats} мест`;

/** A price the way a screen reader says it: «1 000 сом». */
export const spokenPrice = (n: number) => money(n).replace('⃀', 'сом');

/** Free seats (compartments) of a car, given the ones bought by someone else during bookings. */
export const freeIn = (car: CarType, taken: readonly number[]) => Math.max(0, CARS[car].total - CARS[car].occupied.length - taken.length);

/**
 * «Выбрать другой вагон»: the next car type that still has free seats, in the order Стандарт → Люкс → VIP → VIP-купе → Стандарт.
 * Never the same car; if no other car has seats, simply the next one.
 */
export function nextCar(car: CarType, taken: Record<CarType, readonly number[]>): CarType {
  const i = CAR_ORDER.indexOf(car);
  for (let k = 1; k < CAR_ORDER.length; k++) {
    const c = CAR_ORDER[(i + k) % CAR_ORDER.length]!;
    if (freeIn(c, taken[c]) > 0) return c;
  }
  return CAR_ORDER[(i + 1) % CAR_ORDER.length]!;
}
